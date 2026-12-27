import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createLocalApp } from '../src/local-app.js'

test('local registration, login and gallery survive a restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cultural-api-'))
  try {
    let app = createLocalApp(dir)
    const json = async (path, method, body, token) => {
      const res = await app.request(path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
      return { status: res.status, body: await res.json() }
    }
    const registered = await json('/api/auth/register', 'POST', { username: 'visitor', password: 'secret123', confirmPassword: 'secret123' })
    assert.equal(registered.status, 200)
    const logged = await json('/api/auth/login', 'POST', { username: 'visitor', password: 'secret123' })
    assert.equal(logged.status, 200)
    const token = logged.body.data.token
    const denied = await json('/api/admin/content/news', 'GET', null, token)
    assert.equal(denied.status, 403)
    const png = new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])
    const form = new FormData()
    form.append('file', new Blob([png], { type: 'image/png' }), 'work.png')
    const uploaded = await app.request('/api/works/upload', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form })
    assert.equal(uploaded.status, 200)
    const path = (await uploaded.json()).data.path
    const created = await json('/api/works', 'POST', { title: '园林', imagePath: path, isPublic: true }, token)
    assert.equal(created.status, 200)
    app = createLocalApp(dir)
    const works = await json('/api/works/list', 'GET')
    assert.equal(works.body.data.total, 1)
    assert.equal(works.body.data.records[0].title, '园林')
    const image = await app.request(works.body.data.records[0].imageUrl)
    assert.equal(image.status, 200)
    assert.equal(image.headers.get('content-type'), 'image/png')

    const file = join(dir, 'data.json')
    const db = JSON.parse(readFileSync(file, 'utf8'))
    db.users[0].role = 'admin'
    writeFileSync(file, JSON.stringify(db))
    app = createLocalApp(dir)
    const adminLogin = await json('/api/auth/login', 'POST', { username: 'visitor', password: 'secret123' })
    assert.equal(adminLogin.body.data.userInfo.role, 'admin')
    const createdNews = await json('/api/admin/content/news', 'POST', { title: '文化动态草稿' }, adminLogin.body.data.token)
    assert.equal(createdNews.status, 200)
    const edited = await json('/api/works', 'PUT', { id: created.body.data, title: '园林新作', isPublic: true }, adminLogin.body.data.token)
    assert.equal(edited.status, 200)
    assert.equal((await json('/api/works/list?keyword=新作', 'GET')).body.data.total, 1)
    const report = await json('/api/reports', 'POST', { targetType: 'work', targetId: created.body.data, reason: '测试举报原因' }, adminLogin.body.data.token)
    assert.equal(report.status, 200)
    const pending = await json('/api/admin/reports', 'GET', null, adminLogin.body.data.token)
    assert.equal(pending.body.data.total, 1)
    assert.equal((await json(`/api/admin/reports/${pending.body.data.records[0].id}/review`, 'POST', { action: 'hide' }, adminLogin.body.data.token)).status, 200)
    assert.equal((await json('/api/works/list', 'GET')).body.data.total, 0)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('local content, search and reports follow publication and ownership rules', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cultural-api-'))
  try {
    const app = createLocalApp(dir)
    for (const username of ['editor', 'reader', 'reviewer']) {
      const res = await app.request('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secret123', confirmPassword: 'secret123' }) })
      assert.equal(res.status, 200)
    }
    const file = join(dir, 'data.json')
    const db = JSON.parse(readFileSync(file, 'utf8'))
    db.users[0].role = 'admin'
    db.users[2].role = 'reviewer'
    writeFileSync(file, JSON.stringify(db))
    const active = createLocalApp(dir)
    const req = async (path, method = 'GET', body, token) => {
      const res = await active.request(path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
      return { status: res.status, body: await res.json() }
    }
    const editor = (await req('/api/auth/login', 'POST', { username: 'editor', password: 'secret123' })).body.data.token
    const reviewer = (await req('/api/auth/login', 'POST', { username: 'reviewer', password: 'secret123' })).body.data.token
    const reader = (await req('/api/auth/login', 'POST', { username: 'reader', password: 'secret123' })).body.data.token
    assert.equal((await req('/api/admin/content/heritage', 'POST', { name: '苏州刺绣' }, reader)).status, 403)
    const draft = await req('/api/admin/content/heritage', 'POST', { name: '苏州刺绣', description: '江苏传统工艺' }, editor)
    assert.equal(draft.status, 200)
    const id = draft.body.data
    assert.equal((await req('/api/heritage/list')).body.data.total, 0)
    assert.equal((await req(`/api/admin/content/heritage/${id}/status`, 'POST', { status: 3 }, editor)).status, 400)
    assert.equal((await req(`/api/admin/content/heritage/${id}`, 'PUT', { sourceUrl: 'https://example.com/source', licenseNote: '已获授权' }, editor)).status, 200)
    const statusPath = `/api/admin/content/heritage/${id}/status`
    assert.equal((await req(statusPath, 'POST', { status: 1 }, editor)).status, 409)
    assert.equal((await req(statusPath, 'POST', { status: 3 }, editor)).status, 200)
    assert.equal((await req(statusPath, 'POST', { status: 1 }, editor)).status, 403)
    assert.equal((await req(statusPath, 'POST', { status: 1 }, reviewer)).status, 200)
    assert.equal((await req(`/api/admin/content/heritage/${id}`, 'PUT', { licenseNote: '' }, editor)).status, 409)
    assert.equal((await req('/api/heritage/list?keyword=刺绣')).body.data.total, 1)
    assert.equal((await req(`/api/heritage/detail/${id}`)).body.data.name, '苏州刺绣')
    const comment = await req('/api/comments', 'POST', { targetType: 'heritage', targetId: id, content: '很有代表性的工艺' }, reader)
    assert.equal(comment.status, 200)
    assert.equal((await req(`/api/comments/list?targetType=heritage&targetId=${id}`)).body.data.total, 1)
    assert.equal((await req(`/api/comments/like/${comment.body.data}`, 'POST', {}, reader)).body.data.liked, true)
    assert.equal((await req(`/api/comments/like/${comment.body.data}`, 'POST', {}, reader)).body.data.liked, false)
    assert.equal((await req(`/api/heritage/like/${id}`, 'POST', {}, reader)).body.data.liked, true)
    assert.equal((await req('/api/search?keyword=刺绣', 'GET', null, reader)).body.data.records[0].type, 'heritage')
    assert.deepEqual((await req('/api/search/history', 'GET', null, reader)).body.data, ['刺绣'])
    assert.equal((await req('/api/admin/metrics', 'GET', null, reader)).status, 403)
    assert.equal((await req('/api/admin/metrics', 'GET', null, editor)).body.data.last7Days.searchRequests, 1)
    assert.equal((await req(`/api/admin/content/heritage/${id}/status`, 'POST', { status: 2 }, editor)).status, 200)
    assert.equal((await req('/api/heritage/list')).body.data.total, 0)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('publishing a work from an AI generation enforces ownership and copies into gallery', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cultural-gen-work-'))
  try {
    const app = createLocalApp(dir)
    const req = async (path, method = 'GET', body, token) => {
      const headers = { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      const response = await app.request(`http://localhost${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
      return { status: response.status, body: await response.json() }
    }
    await req('/api/auth/register', 'POST', { username: 'creator1', password: 'password123', confirmPassword: 'password123' })
    await req('/api/auth/register', 'POST', { username: 'creator2', password: 'password123', confirmPassword: 'password123' })
    const t1 = (await req('/api/auth/login', 'POST', { username: 'creator1', password: 'password123' })).body.data.token
    const t2 = (await req('/api/auth/login', 'POST', { username: 'creator2', password: 'password123' })).body.data.token

    // Seed a local generation record for creator1
    const dbFile = join(dir, 'data.json')
    const data = JSON.parse(readFileSync(dbFile, 'utf8'))
    const imgPath = '1/00000000-0000-4000-8000-000000000001.png'
    mkdirSync(join(dir, 'images', '1'), { recursive: true })
    writeFileSync(join(dir, 'images', imgPath), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]))
    data.generations.push({ id: 1, userId: 1, prompt: '苏州园林青绿插画', imagePath: imgPath, status: 'succeeded', createTime: new Date().toISOString() })
    writeFileSync(dbFile, JSON.stringify(data, null, 2))
    const reloaded = createLocalApp(dir)
    const req2 = async (path, method = 'GET', body, token) => {
      const headers = { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      const response = await reloaded.request(`http://localhost${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
      return { status: response.status, body: await response.json() }
    }

    assert.equal((await req2('/api/works/from-generation', 'POST', { generationId: 1, title: '未登录' })).status, 401)
    assert.equal((await req2('/api/works/from-generation', 'POST', { generationId: 1, title: '越权测试' }, t2)).status, 404)

    assert.equal((await req2('/api/works/from-generation', 'POST', { generationId: 1, title: '测试', atlasItemId: 'https://example.com' }, t1)).status, 400)
    const published = await req2('/api/works/from-generation', 'POST', {
      atlasItemId: 'suzhou-humble-garden',
      generationId: 1,
      title: '拙政园春晓',
      description: '以苏州园林为灵感的 AI 文创',
      category: 'art',
      culturalElement: '苏州',
      tags: ['苏州', '园林'],
      isPublic: true,
    }, t1)
    assert.equal(published.status, 200)
    assert.ok(published.body.data.id >= 1)

    const gallery = await req2('/api/works/list')
    assert.equal(gallery.body.data.total, 1)
    assert.equal(gallery.body.data.records[0].title, '拙政园春晓')
    assert.equal(gallery.body.data.records[0].culturalElement, '苏州')
    const work = gallery.body.data.records[0]
    assert.equal(work.atlasItemId, 'suzhou-humble-garden')
    assert.equal(work.aiGenerated, true)
    const target = { targetType: 'work', targetId: work.id }
    const post = async (path, body = {}) => {
      const res = await req2(path, 'POST', body, t2)
      assert.equal(res.status, 200)
      return res.body.data
    }
    await post('/api/collections/toggle', target)
    await post('/api/works/like/' + work.id)
    const comment = await post('/api/comments', { ...target, content: '园林' })
    await post('/api/comments/like/' + comment)
    assert.equal((await req2('/api/comments/' + comment, 'DELETE', null, t2)).status, 200)
    await post('/api/comments/like/' + await post('/api/comments', { ...target, content: '苏州' }))
    assert.equal((await req2('/api/works/' + work.id, 'DELETE', null, t1)).status, 200)
    assert.equal((await req2('/api/collections/work', 'GET', null, t2)).body.data.total, 0)
    const saved = JSON.parse(readFileSync(join(dir, 'data.json'), 'utf8'))
    for (const key of ['likes', 'collections', 'comments']) assert.deepEqual(saved[key], [])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('local news endpoints sanitize stored HTML on read (R3)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cultural-news-xss-'))
  try {
    createLocalApp(dir)
    const dbFile = join(dir, 'data.json')
    const data = JSON.parse(readFileSync(dbFile, 'utf8'))
    data.news.push({
      id: 9,
      title: '测试安全新闻',
      summary: '摘要',
      content: '<h2>小节</h2><script>alert(1)</script><p onclick="evil()">安全正文</p><img src=x onerror=alert(1)>',
      status: 1,
      deleted: false,
      viewCount: 0,
      createTime: new Date().toISOString(),
    })
    writeFileSync(dbFile, JSON.stringify(data, null, 2))
    const app = createLocalApp(dir)
    const listRes = await app.request('/api/news/list')
    const listBody = await listRes.json()
    assert.equal(listRes.status, 200)
    assert.equal(listBody.data.records[0].content, '<h2>小节</h2><p>安全正文</p>')

    const detailRes = await app.request('/api/news/detail/9')
    const detailBody = await detailRes.json()
    assert.equal(detailRes.status, 200)
    assert.equal(detailBody.data.content, '<h2>小节</h2><p>安全正文</p>')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
