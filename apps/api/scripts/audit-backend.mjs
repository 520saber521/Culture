import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:net'
import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { setTimeout as delay } from 'node:timers/promises'
import { serve } from '@hono/node-server'
import { createClient } from '@supabase/supabase-js'
import formal from '../src/app.js'
import { createLocalApp } from '../src/local-app.js'

const mode = process.argv[2] ?? 'local'
assert.ok(['local', 'formal', 'inventory'].includes(mode), 'Expected local, formal or inventory')
const root = mkdtempSync(join(tmpdir(), 'cultural-audit-'))
const dbFile = join(root, 'data.json')
const local = mode === 'local'
const inventory = app => [...new Set(app.routes.filter(r => !r.path.includes('*')).map(r => `${r.method} ${r.path}`))].sort()
const readDb = () => JSON.parse(readFileSync(dbFile, 'utf8'))

if (mode === 'inventory') {
  console.log(JSON.stringify({ local: inventory(createLocalApp(root)), formal: inventory(formal) }, null, 2))
  rmSync(root, { recursive: true, force: true })
  process.exit(0)
}

const endpoint = process.env.AUDIT_SUPABASE_URL
const publicKey = process.env.AUDIT_SUPABASE_ANON_KEY
const serviceKey = process.env.AUDIT_SUPABASE_SERVICE_ROLE_KEY
if (!local) {
  assert.ok(endpoint && publicKey && serviceKey && process.env.AUDIT_DISPOSABLE_DB === '1', 'Provide a disposable local Supabase instance and its keys in the AUDIT_* variables')
  const url = new URL(endpoint)
  assert.ok(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && !url.username && !url.password && url.pathname === '/', 'The audit writes to loopback Supabase only')
}
const admin = local ? null : createClient(endpoint, serviceKey, { auth: { persistSession: false } })
const appEnv = {
  SUPABASE_URL: endpoint || '', SUPABASE_PUBLISHABLE_KEY: publicKey || '', SUPABASE_SECRET_KEY: serviceKey || '',
  UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', VOLCENGINE_API_KEY: '',
  CORS_ORIGINS: 'http://localhost:3000',
}
let app = local ? createLocalApp(root) : formal
const routes = inventory(app)
const cases = []
const requests = []
const suffix = randomBytes(5).toString('hex')
const password = randomBytes(18).toString('base64url')
const actors = Object.fromEntries(['a', 'b', 'admin', 'editor', 'reviewer'].map(role => [role, { username: `audit_${suffix}_${role}` }]))
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==', 'base64')

function start(fetch) {
  return new Promise(resolve => {
    const server = serve({ fetch, port: 0, hostname: '127.0.0.1' }, ({ port }) => resolve({ server, origin: `http://127.0.0.1:${port}` }))
  })
}
const { server, origin } = await start(req => app.fetch(req, appEnv))

async function run(id, name, check, setup = true) {
  if (setup !== true) { cases.push({ id, name, outcome: 'blocked', reason: setup }); return }
  const first = requests.length
  try {
    const evidence = await check()
    cases.push({ id, name, outcome: 'passed', evidence, requests: [first, requests.length] })
  } catch (error) {
    cases.push({ id, name, outcome: 'failed', error: error.message, at: error.stack?.split('\n').find(line => line.includes('audit-backend.mjs')), requests: [first, requests.length] })
  }
}

async function request(method, path, { actor, body, status = 200, raw, headers = {}, route } = {}) {
  if (actor?.token) headers.Authorization = `Bearer ${actor.token}`
  const payload = raw ?? (body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body))
  if (payload !== undefined && !(payload instanceof FormData)) headers['Content-Type'] ??= 'application/json'
  const before = performance.now()
  const response = await fetch(new URL(path, origin), { method, headers, body: payload, signal: AbortSignal.timeout(15000) })
  const url = new URL(path, origin)
  const contentType = response.headers.get('content-type') || ''
  const value = contentType.includes('application/json') ? await response.json() : Buffer.from(await response.arrayBuffer())
  const found = route || routes.find(item => item === `${method} ${url.pathname}`) || routes.find(item => {
    const [verb, template] = item.split(' ')
    return verb === method && new RegExp(`^${template.replace(/:[^/]+/g, '[^/]+')}$`).test(url.pathname)
  })
  requests.push({ method, path: url.pathname, route: found, status: response.status, expected: status, code: value.code, message: response.ok ? undefined : value.message, ms: Math.round((performance.now() - before) * 100) / 100 })
  assert.ok([status].flat().includes(response.status), `${method} ${url.pathname}: expected ${status}, received ${response.status}`)
  if (contentType.includes('application/json')) {
    assert.equal(value.code, response.ok ? 200 : response.status)
    assert.equal(typeof value.message, 'string')
    assert.equal(typeof value.timestamp, 'number')
    if (!response.ok) assert.equal(value.data, null)
    return value.data
  }
  if (response.status === 200) assert.match(contentType, /^image\//)
  return { bytes: value, headers: response.headers }
}
const get = (path, options) => request('GET', path, options)
const post = (path, body, actor, status) => request('POST', path, { body, actor, status })
const put = (path, body, actor, status) => request('PUT', path, { body, actor, status })
const del = (path, actor, status) => request('DELETE', path, { actor, status })
const register = (actor, status) => post('/api/auth/register', { username: actor.username, password, confirmPassword: password }, null, status)
const login = async (actor, secret = password, status = 200) => {
  const result = await post('/api/auth/login', { username: actor.username, password: secret }, null, status)
  if (status === 200) { assert.ok(result.token && result.refreshToken); Object.assign(actor, result, { id: result.userInfo.id }) }
}
function file(bytes = png, type = 'image/png') {
  const form = new FormData()
  form.append('file', new Blob([bytes], { type }), 'audit.png')
  return form
}
async function row(table, id) {
  if (local) return readDb()[table].find(item => item.id === id)
  const result = await admin.from(table).select('*').eq('id', id).maybeSingle()
  if (result.error) throw new Error(result.error.message)
  return result.data
}
const { a, b, editor = actors.admin, reviewer = actors.admin } = actors
const manager = actors.admin
let workId, imagePath, imageUrl, commentId, reportId
const catalog = [
  ['heritage', 'name', 'heritage', 'heritage', 'heritage'],
  ['arts', 'name', local ? 'traditional-arts' : 'arts', 'art', 'art'],
  ['celebrities', 'name', 'celebrities', 'celebrity'],
  ['news', 'title', 'news', 'news', 'news'],
  ['cityFeatures', 'name', 'city-features', null, null, { city: '苏州', featureType: 'attraction' }],
  ['cities', 'name', 'cities', null, null, { code: suffix }],
  ['categories', 'name', 'categories', null, null, { code: suffix, type: 'audit' }],
]
const records = {}
const actorReady = (...items) => items.every(item => item.token) || '测试账号未能登录'
const workReady = () => Boolean(workId) || '作品创建前置条件未达成'
let authWindow = Math.floor(Date.now() / 60000)
async function nextAuthWindow() {
  const remaining = (authWindow + 1) * 60000 - Date.now()
  if (!local && remaining > 0) await delay(remaining + 50)
  authWindow = Math.floor(Date.now() / 60000)
}

try {
  await run('SYS-01', 'HTTP 存活、就绪、城市种子', async () => {
    if (!local) assert.equal((await get('/')).runtime, 'serverless')
    assert.equal((await get('/api/health')).status, 'ok')
    assert.equal((await get('/api/health/ready')).status, 'ready')
    const cities = await get('/api/cities/list')
    assert.ok(cities.length >= 13)
    return { cities: cities.length }
  })
  await run('SYS-02', 'CORS 白名单、404 与方法契约', async () => {
    for (const origin of ['http://localhost:3000', 'https://unlisted.example']) {
      const { headers } = await request('OPTIONS', '/api/health', { status: 204, headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' } })
      assert.equal(headers.get('access-control-allow-origin') === origin, origin.startsWith('http:'))
      assert.equal(headers.get('access-control-allow-credentials'), null)
    }
    await get('/api/audit-unknown', { status: 404 })
    await post('/api/health', undefined, null, 404)
  })
  await run('SYS-03', '正式 API 配置缺失与数据库连接失败返回就绪失败', async () => {
    const portProbe = createServer()
    await new Promise(resolve => portProbe.listen(0, '127.0.0.1', resolve))
    const port = portProbe.address().port
    await new Promise(resolve => portProbe.close(resolve))
    for (const env of [{ SUPABASE_URL: '', SUPABASE_SECRET_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '' }, { SUPABASE_URL: `http://127.0.0.1:${port}`, SUPABASE_SECRET_KEY: 'audit-isolated-test' }]) {
      const res = await formal.request('/api/health/ready', {}, env)
      assert.equal(res.status, 503)
      assert.equal((await res.json()).code, 503)
    }
  })
  await run('AUTH-01', '注册、大小写重复注册与持久化密码摘要', async () => {
    for (const actor of Object.values(actors)) await register(actor)
    await register({ username: a.username.toUpperCase() }, local ? 409 : 400)
    if (local) {
      const saved = readDb().users.find(user => user.username === a.username)
      assert.match(saved.passwordHash, /^[a-f0-9]{128}$/)
      assert.match(saved.salt, /^[a-f0-9]{32}$/)
      assert.ok(!readFileSync(dbFile, 'utf8').includes(password))
    } else {
      const profiles = await admin.from('profiles').select('id').like('username', `audit_${suffix}_%`)
      assert.equal(profiles.data?.length, Object.keys(actors).length)
    }
  })
  await run('AUTH-02', '受信任的角色初始化、正确及错误密码、未登录拒绝', async () => {
    if (local) {
      const db = readDb()
      for (const role of ['admin', 'editor', 'reviewer']) db.users.find(user => user.username === actors[role].username).role = role
      writeFileSync(dbFile, JSON.stringify(db))
      app = createLocalApp(root)
    } else {
      for (const role of ['admin', 'editor', 'reviewer']) {
        const result = await admin.from('profiles').update({ role }).eq('username', actors[role].username).select('id').single()
        if (result.error) throw new Error(result.error.message)
      }
      await nextAuthWindow()
    }
    for (const actor of Object.values(actors)) await login(actor)
    await login(a, 'incorrect-password', 401)
    assert.equal((await get('/api/auth/info', { actor: a })).id, a.id)
    await get('/api/auth/info', { status: 401 })
    await get('/api/auth/info', { actor: { token: 'invalid' }, status: 401 })
    await get('/api/admin/metrics', { actor: a, status: 403 })
  })
  await run('AUTH-TOOLS', '个人工具数据隔离和匿名写入拒绝', async () => {
    await get('/api/ai/image/quota', { actor: a })
    await get('/api/ai/design/history', { actor: a })
    await get('/api/collections/celebrity', { actor: a })
    await post('/api/ai/image/generate', {}, null, 401)
    await post('/api/works/from-generation', {}, null, 401)
    await post('/api/passport/sync', { marks: { 'visit:suzhou': 1 } }, a)
    assert.deepEqual((await post('/api/passport/sync', { marks: {} }, b)).marks, {})
  }, actorReady(a, b))
  await run('AUTH-03', '资料写入、字段白名单与存储一致性', async () => {
    await put('/api/auth/info', { nickname: '苏作研究者', role: 'admin' }, a)
    const profile = await get('/api/auth/info', { actor: a })
    assert.equal(profile.nickname, '苏作研究者')
    assert.equal(profile.role, 'user')
    assert.equal((await row(local ? 'users' : 'profiles', a.id)).nickname, profile.nickname)
    assert.ok(!('passwordHash' in profile) && !('password' in profile))
  }, actorReady(a))
  await run('AUTH-04', '刷新令牌并用新会话访问资料', async () => {
    const original = { token: b.token, refreshToken: b.refreshToken }
    const result = await post('/api/auth/refresh', { refreshToken: b.refreshToken })
    assert.ok(result.token && result.refreshToken)
    assert.notEqual(result.refreshToken, original.refreshToken)
    Object.assign(b, result)
    assert.equal((await get('/api/auth/info', { actor: b })).id, b.id)
    if (local) {
      await get('/api/auth/info', { actor: original, status: 401 })
      await post('/api/auth/refresh', { refreshToken: original.refreshToken }, null, 401)
    }
  }, actorReady(b))
  await run('INPUT-01', '认证接口拒绝畸形 JSON', async () => {
    await request('POST', '/api/auth/register', { raw: '{', status: 400 })
  })
  await run('INPUT-02', '认证接口拒绝 null JSON', async () => {
    await post('/api/auth/register', null, null, 400)
  })
  await run('INPUT-03', '认证接口拒绝数字密码', async () => {
    await post('/api/auth/register', { username: `audit_${suffix}_invalid`, password: 12345678, confirmPassword: 12345678 }, null, 400)
  })
  await run('INPUT-04', '分页参数不返回小数或无穷大', async () => {
    const page = await get('/api/works/list?pageNum=Infinity&pageSize=1.5')
    assert.ok(Number.isSafeInteger(page.current) && Number.isSafeInteger(page.size), `current=${page.current}, size=${page.size}`)
  })

  for (const [type, title, route, alias, collection, fields] of catalog) {
    const adminPath = `/api/admin/content/${type}`
    await run(`CAT-${type}-01`, `${type} 草稿创建、读取、更新、发布及持久化`, async () => {
      const name = `江苏文化 ${suffix} ${type}`
      const metadata = !['cities', 'categories'].includes(type)
      const id = await post(adminPath, { [title]: name, ...fields, ...(type === 'news' ? { content: '<p>江苏文化</p><div>正文</div>' } : {}) }, editor)
      const path = `${adminPath}/${id}`
      assert.equal((await get(path, { actor: editor })).status, 0)
      assert.ok((await get(`${adminPath}?pageSize=100`, { actor: editor })).records.some(item => item.id === id))
      await get(adminPath, { actor: a, status: 403 })
      if (alias) await get(`/api/${route}/detail/${id}`, { status: 404 })
      if (metadata) await post(`${path}/status`, { status: 3 }, editor, 400)
      await put(path, metadata ? { sourceUrl: 'https://www.ihchina.cn/', licenseNote: '隔离测试记录' } : { description: '隔离测试记录' }, editor)
      if (!local && type === 'news') await put(`/api/admin/news/${id}`, { title: name, content: '<p>江苏文化</p><div>正文</div>' }, manager)
      await post(`${path}/status`, { status: 3 }, editor)
      await post(`${path}/status`, { status: 1 }, editor, 403)
      if (type === 'news') {
        await post(`${path}/status`, { status: 4, note: '核对资料' }, reviewer)
        assert.equal((await get(path, { actor: editor })).status, 4)
        await post(`${path}/status`, { status: 3 }, editor)
      }
      assert.equal((await post(`${path}/status`, { status: 1 }, reviewer)).status, 1)
      const table = local ? type : ({ arts: 'traditional_arts', cityFeatures: 'city_features' }[type] || type)
      assert.equal((await row(table, id)).status, 1)
      records[type] = { id, name, path, table }
      return { id, table, status: 1 }
    }, actorReady(editor, reviewer, a))
    const record = records[type]
    await run(`CAT-${type}-02`, `${type} 公开列表、筛选、详情、别名`, async () => {
      const filter = alias || type === 'cityFeatures' ? `?keyword=${suffix}&pageSize=1` : type === 'categories' ? '?type=audit' : ''
      const list = await get(`/api/${route}/list${filter}`)
      assert.ok((list.records || list).some(item => item.id === record.id))
      if (alias) {
        const detail = await get(`/api/${route}/detail/${record.id}`)
        assert.equal(detail[title], record.name)
        assert.equal((await get(`/api/${alias}/${record.id}`))[title], record.name)
        assert.ok((await get(`/api/${alias}?keyword=${suffix}`)).records.some(item => item.id === record.id))
        await get(`/api/${alias}/999999999`, { status: 404 })
      }
      if (type === 'categories') assert.ok((await get('/api/categories/all')).some(item => item.id === record.id))
    }, Boolean(record) || '内容未发布')
    if (collection) await run(`CAT-${type}-03`, `${type} 收藏写入与账号隔离`, async () => {
      const link = { targetType: collection, targetId: record.id }
      assert.equal(await post('/api/collections/toggle', link, a), true)
      assert.ok((await get(`/api/collections/${collection}`, { actor: a })).records.some(item => item.id === record.id))
      assert.equal((await get(`/api/collections/${collection}`, { actor: b })).total, 0)
      assert.equal(await post('/api/collections/toggle', link, a), false)
      if (type === 'heritage') assert.equal((await post(`/api/heritage/like/${record.id}`, {}, a)).liked, true)
    }, Boolean(record) && actorReady(a, b) === true || '内容未发布或账号未登录')
  }

  await run('CONTRACT-01', '传统艺术两个客户端路径均存在', async () => {
    const results = await Promise.allSettled(['/api/arts/list', '/api/traditional-arts/list'].map(path => get(path)))
    assert.ok(results.every(result => result.status === 'fulfilled'), results.filter(result => result.status === 'rejected').map(result => result.reason.message).join(' | '))
    assert.equal(results[0].value.total, results[1].value.total)
    const art = records.arts
    if (art) for (const path of ['/api/arts/detail/', '/api/traditional-arts/detail/']) {
      assert.equal((await get(`${path}${art.id}`)).name, art.name)
    }
  })
  await run('WORK-01', '图片边界、真实上传及作品关联', async () => {
    await post('/api/works/upload', file(), null, 401)
    await post('/api/works/upload', file(Buffer.from('invalid')), a, 400)
    await post('/api/works/upload', file(png, 'text/plain'), a, 400)
    await post('/api/works/upload', file(Buffer.alloc(5 * 1024 * 1024 + 1)), a, 400)
    imagePath = (await post('/api/works/upload', file(), a)).path
    assert.match(imagePath, new RegExp(`^${a.id}/.+\\.png$`))
    await post('/api/works', { title: '无权创建', imagePath }, b, 400)
    await post('/api/works', { title: ' ', imagePath }, a, 400)
    workId = await post('/api/works', { title: `园林 ${suffix}`, imagePath, isPublic: true, allowDownload: false }, a)
    assert.equal((await row(local ? 'works' : 'user_works', workId))[local ? 'imagePath' : 'image_url'], imagePath)
    if (local) assert.deepEqual(readFileSync(join(root, 'images', imagePath)), png)
    return { workId, owner: a.id }
  }, actorReady(a, b))
  await run('WORK-02', '重复关联图片应返回 4xx 且只保留一件作品', async () => {
    await post('/api/works', { title: '重复测试', imagePath }, a, [400, 409])
    assert.equal((await get('/api/works/my', { actor: a })).total, 1)
  }, workReady())
  await run('WORK-03', '图库和个人列表、签名图片及横向权限', async () => {
    const listed = await get(`/api/works/list?keyword=${suffix}&pageSize=1`)
    assert.equal(listed.records[0].id, workId)
    assert.equal((await get('/api/works/my', { actor: b })).total, 0)
    assert.equal((await get('/api/works/my', { actor: a })).records[0].id, workId)
    const detail = await get(`/api/works/detail/${workId}`)
    imageUrl = detail.imageUrl
    if (local) assert.deepEqual((await get(imageUrl)).bytes, png)
    else {
      const original = await fetch(imageUrl, { signal: AbortSignal.timeout(10000) })
      assert.equal(original.status, 200)
      assert.deepEqual(Buffer.from(await original.arrayBuffer()), png)
    }
    const unsigned = new URL(imageUrl)
    unsigned.search = ''
    const denied = await fetch(unsigned, { signal: AbortSignal.timeout(10000) })
    assert.ok(!denied.ok)
    if (local) await get(`${unsigned.pathname}`, { status: 403 })
    await put('/api/works', { id: workId, title: '禁止修改' }, b, 403)
    await del(`/api/works/${workId}`, b, local ? 404 : 403)
    await del(`/api/works/upload?path=${encodeURIComponent(imagePath)}`, b, 400)
    await del(`/api/works/upload?path=${encodeURIComponent(imagePath)}`, a, local ? 400 : 409)
    await put('/api/works', { id: workId, isPublic: false }, a)
    assert.equal((await get(`/api/works/detail/${workId}`, { actor: a })).id, workId)
    await get(`/api/works/detail/${workId}`, { actor: b, status: 404 })
    assert.equal((await get(`/api/works/list?keyword=${suffix}`)).total, 0)
    await put('/api/works', { id: workId, isPublic: true }, a)
  }, workReady())
  await run('WORK-04', '删除未关联上传且允许安全重试', async () => {
    const uploaded = (await post('/api/works/upload', file(), a)).path
    for (let i = 0; i < 2; i++) await del(`/api/works/upload?path=${encodeURIComponent(uploaded)}`, a)
    if (local) assert.equal(existsSync(join(root, 'images', uploaded)), false)
    else assert.ok((await admin.storage.from('user-works').info(uploaded)).error)
  }, actorReady(a))
  if (!local) await run('CREATOR-01', '作者公开资料和关注幂等、归属及取消关注', async () => {
    const path = `/api/creators/${a.id}`
    const page = await get(path)
    assert.ok(page.works.records.some(item => item.id === workId))
    assert.ok(!('email' in page) && !('phone' in page))
    await put(`${path}/follow`, {}, a, 400)
    await put(`${path}/follow`, {}, null, 401)
    for (let i = 0; i < 2; i++) assert.equal((await put(`${path}/follow`, {}, b)).isFollowing, true)
    assert.equal((await get(path, { actor: b })).isFollowing, true)
    assert.equal((await get('/api/creators/following', { actor: b })).records.filter(item => item.creatorId === a.id).length, 1)
    assert.equal((await get('/api/creators/following', { actor: a })).total, 0)
    assert.equal((await del(`${path}/follow`, b)).isFollowing, false)
    assert.equal((await get(path, { actor: b })).followerCount, 0)
  }, workReady())
  if (!local) {
    await run('AI-01', '未配置上游时 503、历史读取及不存在记录删除', async () => {
      await post('/api/ai/image/generate', { prompt: '苏州园林' }, null, 401)
      await post('/api/ai/image/generate', { prompt: '苏州园林' }, a, 503)
      assert.equal((await get('/api/ai/design/history', { actor: a })).total, 0)
      await del('/api/ai/design/history/999999999', a, 404)
    }, actorReady(a))
    await run('AI-02', '第三方真实生成、图片与历史的全链路', null, '隔离环境没有独立火山引擎测试凭据')
  }
  await run('SOC-01', '点赞、收藏、评论与禁止他人删除', async () => {
    assert.equal((await post(`/api/works/like/${workId}`, {}, b)).liked, true)
    assert.equal(await post('/api/collections/toggle', { targetType: 'work', targetId: workId }, b), true)
    assert.equal((await get('/api/collections/work', { actor: b })).records[0].id, workId)
    await post('/api/comments', { targetType: 'work', targetId: workId, content: ' ' }, b, 400)
    commentId = await post('/api/comments', { targetType: 'work', targetId: workId, content: '苏州园林题材' }, b)
    assert.equal((await get(`/api/comments/list?targetType=work&targetId=${workId}`)).records[0].content, '苏州园林题材')
    assert.equal((await row('comments', commentId)).content, '苏州园林题材')
    assert.equal((await post(`/api/comments/like/${commentId}`, {}, a)).liked, true)
    await del(`/api/comments/${commentId}`, a, 403)
  }, workReady())
  await run('SOC-02', '并发偶数次点赞切换后状态守恒', async () => {
    const before = (await get(`/api/works/detail/${workId}`)).likeCount
    await Promise.all(Array.from({ length: 4 }, () => post(`/api/works/like/${workId}`, {}, a)))
    assert.equal((await get(`/api/works/detail/${workId}`)).likeCount, before)
    if (local) assert.equal(readDb().likes.filter(item => item.type === 'work' && item.targetId === workId && item.userId === a.id).length, 0)
  }, workReady())
  await run('SEARCH-01', '公开搜索、热门、个人历史及清空隔离', async () => {
    for (const actor of [a, b, b]) {
      const result = await get(`/api/search?keyword=${suffix}&searchType=work`, { actor })
      assert.ok(result.records.some(item => item.id === workId && item.type === 'work'))
    }
    assert.ok((await get('/api/search/hot-keywords')).includes(suffix))
    assert.ok((await get('/api/search/history', { actor: a })).includes(suffix))
    await del('/api/search/history', a)
    assert.deepEqual(await get('/api/search/history', { actor: a }), [])
    assert.ok((await get('/api/search/history', { actor: b })).includes(suffix))
    if (local) assert.equal(readDb().searchHistory.filter(item => item.userId === a.id).length, 0)
  }, workReady())
  await run('REPORT-01', '举报去重、管理员审核及目标下架', async () => {
    const body = { targetType: 'work', targetId: workId, reason: '核对作品来源和授权' }
    await post('/api/reports', body, b)
    await post('/api/reports', body, b, 409)
    await get('/api/admin/reports', { actor: b, status: 403 })
    reportId = (await get('/api/admin/reports', { actor: reviewer })).records.find(item => item.targetId === workId && item.targetType === 'work').id
    assert.equal((await get(`/api/admin/reports/${reportId}/target`, { actor: reviewer })).id, workId)
    await post(`/api/admin/reports/${reportId}/review`, { action: 'hide' }, reviewer)
    await get(`/api/works/detail/${workId}`, { status: 404 })
    assert.equal((await row(local ? 'reports' : 'content_reports', reportId)).status, 'hidden')
    assert.equal((await row(local ? 'works' : 'user_works', workId)).status, 2)
  }, workReady())
  await run('ADMIN-02', '后台角色授权和回收', async () => {
    const list = await get('/api/admin/users?username=' + b.username, { actor: manager })
    assert.equal(list.total, 1)
    assert.equal(list.records[0].id, b.id)
    await put(`/api/admin/users/${b.id}/role`, { expectedRole: 'user', role: 'editor' }, manager)
    await get('/api/admin/content/news', { actor: b })
    await put(`/api/admin/users/${b.id}/role`, { expectedRole: 'editor', role: 'user' }, manager)
    await get('/api/admin/content/news', { actor: b, status: 403 })
  }, actorReady(manager, b))
  await run('ADMIN-01', '后台统计、操作日志与普通账号拒绝', async () => {
    const metrics = await get('/api/admin/metrics', { actor: manager })
    assert.ok(metrics.counts.profiles >= Object.keys(actors).length)
    assert.ok((await get('/api/admin/operation-logs?pageSize=100', { actor: manager })).total > 0)
    await get('/api/admin/operation-logs', { actor: b, status: 403 })
  }, actorReady(manager, b))
  await run('SOC-03', '评论作者可删除，删除后不再读取', async () => {
    await del(`/api/comments/${commentId}`, b)
    await del(`/api/comments/${commentId}`, b, 404)
    const comment = await row('comments', commentId)
    assert.ok(local ? comment === undefined : comment.deleted)
  }, Boolean(commentId) || '评论未创建')
  await run('WORK-05', '作品删除、签名图片失效与持久化核对', async () => {
    await del(`/api/works/${workId}`, a)
    await del(`/api/works/${workId}`, a, 404)
    const removed = await row(local ? 'works' : 'user_works', workId)
    assert.ok(local ? removed === undefined : removed.deleted)
    if (imageUrl) assert.ok(!(await fetch(imageUrl, { signal: AbortSignal.timeout(10000) })).ok)
  }, workReady())
  await run('DATA-01', '作品与评论删除后无活跃孤立收藏和点赞', async () => {
    if (local) {
      const db = readDb()
      const workRelations = db.collections.concat(db.likes).filter(item => item.type === 'work' && item.targetId === workId)
      const commentRelations = db.likes.filter(item => item.type === 'comment' && item.targetId === commentId)
      assert.equal(workRelations.length + commentRelations.length, 0, `作品关联 ${workRelations.length}，评论点赞 ${commentRelations.length}`)
    } else {
      const listed = await get('/api/collections/work', { actor: b })
      assert.equal(listed.total, listed.records.length, `total=${listed.total}, records=${listed.records.length}`)
    }
  }, workReady())
  for (const [type, record] of Object.entries(records)) {
    await run(`CAT-${type}-04`, `${type} 下架、软删除和数据库验证`, async () => {
      await post(`${record.path}/status`, { status: 2 }, reviewer)
      await del(record.path, manager)
      await get(record.path, { actor: manager, status: 404 })
      assert.equal((await row(record.table, record.id)).deleted, true)
    })
  }
  if (!local) await nextAuthWindow()
  if (!local) await run('AUTH-07', '恢复码错误密码拒绝、存储摘要、消费与重放拒绝', async () => {
    await post('/api/auth/recovery/code', { password: 'incorrect-password' }, a, 403)
    const { code } = await post('/api/auth/recovery/code', { password }, a)
    const stored = await admin.from('account_recovery_codes').select('code_hash').eq('user_id', a.id).single()
    assert.match(code, /^[a-f0-9]{64}$/)
    assert.match(stored.data?.code_hash, /^[a-f0-9]{64}$/)
    assert.notEqual(stored.data.code_hash, code)
    const newPassword = randomBytes(18).toString('base64url')
    await post('/api/auth/recovery/reset', { username: b.username, code, password: newPassword }, null, 400)
    await post('/api/auth/recovery/reset', { username: a.username, code, password: newPassword })
    await post('/api/auth/recovery/reset', { username: a.username, code, password: newPassword }, null, 400)
    assert.equal((await admin.from('account_recovery_codes').select('user_id').eq('user_id', a.id).maybeSingle()).data, null)
    await login(a, newPassword)
  }, actorReady(a, b))
  await run('AUTH-05', '修改密码及旧密码拒绝', async () => {
    const updated = randomBytes(18).toString('base64url')
    await put('/api/auth/password', { oldPassword: 'incorrect-password', newPassword: updated }, b, 400)
    await put('/api/auth/password', { oldPassword: password, newPassword: updated }, b)
    if (local) await get('/api/auth/info', { actor: b, status: 401 })
    await login(b, password, 401)
    await login(b, updated)
  }, actorReady(b))
  await run('AUTH-06', '登出后刷新令牌失效', async () => {
    await post('/api/auth/logout', undefined, b)
    if (local) await get('/api/auth/info', { actor: b, status: 401 })
    await post('/api/auth/refresh', { refreshToken: b.refreshToken }, null, 401)
  }, actorReady(b))
  if (local) await run('DATA-02', '重新加载持久层后城市、账号与已删除作品状态一致', async () => {
    app = createLocalApp(root)
    assert.ok((await get('/api/cities/list')).length >= 13)
    if (a.token) assert.equal((await get('/api/auth/info', { actor: a })).id, a.id)
    if (workId) await get(`/api/works/detail/${workId}`, { status: 404 })
  })

  const measured = []
  const cpu = process.cpuUsage()
  const rssStart = process.memoryUsage().rss
  const startTime = performance.now()
  await run('PERF-01', '120 次城市目录和作品列表 HTTP 请求，并发 8', async () => {
    const first = requests.length
    for (let batch = 0; batch < 15; batch++) {
      const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => get(i % 2 ? '/api/cities/list' : '/api/works/list?pageSize=10')))
      measured.push(...results)
    }
    const durationMs = performance.now() - startTime
    const stats = Object.fromEntries(['/api/cities/list', '/api/works/list'].map(path => {
      const times = requests.slice(first).filter(item => item.path === path).map(item => item.ms).sort((left, right) => left - right)
      const percentile = p => times[Math.ceil(times.length * p) - 1]
      return [path, { requests: times.length, p50: percentile(0.5), p95: percentile(0.95), max: times.at(-1) }]
    }))
    const failed = measured.filter(item => item.status === 'rejected').length
    const rssEnd = process.memoryUsage().rss
    const cpuUsed = process.cpuUsage(cpu)
    const evidence = { stats, failed, durationMs: Math.round(durationMs), requestsPerSecond: Math.round(120000 / durationMs), rssStart, rssEnd, cpuUsed }
    if (failed) throw new Error(JSON.stringify(evidence))
    return evidence
  })
} finally {
  await new Promise(resolve => server.close(resolve))
  rmSync(root, { recursive: true, force: true })
  const coveredRoutes = new Set(requests.map(req => req.route))
  const missingRoutes = routes.filter(route => !coveredRoutes.has(route))
  const totals = Object.fromEntries(['passed', 'failed', 'blocked', 'skipped'].map(outcome => [outcome, cases.filter(item => item.outcome === outcome).length]))
  console.log(JSON.stringify({ mode, totals, routes, missingRoutes, cases, requests }, null, 2))
  if (totals.failed || totals.blocked || missingRoutes.length) process.exitCode = 1
}
