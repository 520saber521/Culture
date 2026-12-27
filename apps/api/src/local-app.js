import { z } from 'zod'
import { adminContent, requireEditor, requireReviewer, reviewActions, roleChange, statusFilter, transition, editorialBody, reportSchema, cleanContent } from './editorial.js'
import { validateMarks } from './passport.js'
import { randomBytes, randomUUID, createHmac, scryptSync, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { generateImage, imageRequest } from './image-generation.js'
import { imageReviewStats, imageUsageStats } from './image-review-stats.js'
import { generationResponse } from './generation-response.js'
import { atlasItemId, camelize, jsonObject, pageParams, snakeObject } from './lib.js'

const types = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const cities = ['南京','无锡','徐州','常州','苏州','南通','连云港','淮安','盐城','扬州','镇江','泰州','宿迁']
const page = (items, c) => {
  const { pageNum: current, pageSize: size } = pageParams(c)
  return { records: items.slice((current - 1) * size, current * size), total: items.length, current, size, pages: Math.ceil(items.length / size) }
}
const reply = (c, data = null, message = '操作成功') => c.json({ code: 200, message, data, timestamp: Date.now() })
const error = (status, message) => Object.assign(new Error(message), { status })
const publicUser = (user) => ({ id: user.id, username: user.username, nickname: user.nickname, avatar: user.avatar || null, email: user.email || null, phone: user.phone || null, bio: user.bio || null, role: user.role || 'user' })
const hashPassword = (password, salt) => scryptSync(password, salt, 64).toString('hex')
export function createLocalApp(root = fileURLToPath(new URL('../.local-data', import.meta.url))) {
  mkdirSync(join(root, 'images'), { recursive: true })
  const dbFile = join(root, 'data.json')
  const db = existsSync(dbFile) ? JSON.parse(readFileSync(dbFile, 'utf8')) : { secret: randomBytes(32).toString('hex'), users: [], sessions: [], works: [], comments: [], collections: [], likes: [] }
  for (const name of ['heritage', 'arts', 'celebrities', 'news', 'cityFeatures', 'categories', 'reports', 'searchHistory', 'operationLogs', 'metricEvents', 'generations']) db[name] ||= []
  db.cities ||= cities.map((name, index) => ({ id: index + 1, name: `${name}市`, code: String(index + 1).padStart(2, '0'), status: 1, deleted: false }))
  db.idCounters ||= {}
  const save = () => {
    const temp = `${dbFile}.${process.pid}.tmp`
    writeFileSync(temp, JSON.stringify(db, null, 2))
    renameSync(temp, dbFile)
  }
  if (!existsSync(dbFile)) save()
  const app = new Hono()
  app.use('*', cors({ origin: 'http://localhost:3000', allowHeaders: ['Content-Type', 'Authorization'], allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'] }))
  app.use('/api/admin/*', async (c, next) => { c.header('Cache-Control', 'private, no-store'); await next() })
  app.onError((e, c) => e instanceof z.ZodError ? c.json({ code: 400, message: '请求参数无效', data: null, timestamp: Date.now() }, 400) : c.json({ code: e.status || 500, message: e.status ? e.message : '本地服务出错', data: null, timestamp: Date.now() }, e.status || 500))
  const auth = (c) => {
    const token = (c.req.header('authorization') || '').replace(/^Bearer /, '')
    const session = db.sessions.find((item) => item.token === token)
    const user = session && db.users.find((item) => item.id === session.userId)
    if (!user) throw error(401, '请先登录')
    if (user.status === 0) throw error(403, '用户已被禁用')
    return { user, session }
  }
  const admin = (c) => {
    const { user } = auth(c)
    if (user.role !== 'admin') throw error(403, '仅管理员可维护内容')
    return user
  }
  const staff = (c) => {
    const { user } = auth(c)
    if (!['admin', 'editor', 'reviewer'].includes(user.role)) throw error(403, '没有内容管理权限')
    return user
  }
  const signedUrl = (c, path) => {
    const exp = Math.floor(Date.now() / 1000) + 3600
    const sig = createHmac('sha256', db.secret).update(`${path}:${exp}`).digest('hex')
    return `${new URL(c.req.url).origin}/api/local-images/${path}?exp=${exp}&sig=${sig}`
  }
  // Older local comments predate the moderation status field.
  const activeComment = item => (item.status ?? 1) === 1 && !item.deleted
  const present = (c, work) => {
    const user = db.users.find((item) => item.id === work.userId)
    return { ...work, aiGenerated: Boolean(work.prompt && String(work.prompt).trim()), imageUrl: signedUrl(c, work.imagePath), userNickname: user?.nickname || user?.username || '用户', userAvatar: user?.avatar || null, userId: work.userId, isPublic: work.isPublic, likeCount: db.likes.filter((item) => item.type === 'work' && item.targetId === work.id).length, collectCount: db.collections.filter((item) => item.type === 'work' && item.targetId === work.id).length, commentCount: db.comments.filter((item) => activeComment(item) && item.targetType === 'work' && item.targetId === work.id).length }
  }
  const ownedPath = (user, path) => typeof path === 'string' && new RegExp(`^${user.id}/[a-f0-9-]+\\.(jpg|png|webp)$`).test(path)
  const activeWork = (item) => item && item.status !== 2
  const publicWork = (id) => db.works.find((item) => item.id === Number(id) && item.isPublic && activeWork(item))
  const nextId = (items) => {
    const key = Object.keys(db).find((name) => db[name] === items)
    if (!key) throw new Error('未知数据集合')
    const id = Math.max(db.idCounters[key] || 0, ...items.map((item) => item.id || 0)) + 1
    db.idCounters[key] = id
    return id
  }
  const contentTypes = Object.fromEntries(Object.entries(adminContent).map(([key, config]) => [key, {
    ...config, key,
  }]))
  const configFor = name => Object.hasOwn(contentTypes, name) ? contentTypes[name] : name === 'city-features' ? contentTypes.cityFeatures : null
  const published = item => item.status === 1 && !item.deleted
  const publicContent = ({ reviewMessage, submittedBy, updatedBy, ...item }, sanitizeHtmlBody = false) => (
    sanitizeHtmlBody && item.content != null ? { ...item, content: cleanContent(item.content) } : item
  )
  const visible = (items, sanitizeHtmlBody = false) => items.filter(published).map(item => publicContent(item, sanitizeHtmlBody))
  const publicTarget = (type, id) => {
    if (type === 'work') return publicWork(id)
    const source = { heritage: db.heritage, art: db.arts, celebrity: db.celebrities, news: db.news }[type]
    return source && visible(source, type === 'news').find((item) => item.id === Number(id))
  }
  const publicComment = id => db.comments.find(item => item.id === id && activeComment(item) && publicTarget(item.targetType, item.targetId))
  const filterContent = (items, c, sanitizeHtmlBody = false) => {
    const keyword = String(c.req.query('keyword') || '').trim().toLowerCase().slice(0, 100)
    return visible(items, sanitizeHtmlBody).filter((item) => {
      for (const field of ['category','city','dynasty','featureType','type']) if (c.req.query(field) && String(item[field] || '') !== c.req.query(field)) return false
      for (const field of ['categoryId','cityId']) if (c.req.query(field) && String(item[field] || '') !== c.req.query(field)) return false
      for (const field of ['isHot','isTop']) if (c.req.query(field) != null && Boolean(item[field]) !== (c.req.query(field) === 'true')) return false
      return !keyword || [item.name, item.title, item.description, item.summary].some((value) => String(value || '').toLowerCase().includes(keyword))
    }).slice().reverse()
  }
  const audit = (user, action, type, id) => db.operationLogs.push({ id: nextId(db.operationLogs), operatorId: user.id, action, targetType: type, targetId: id, createTime: new Date().toISOString() })
  const contentDetail = (c, config) => {
    const item = db[config.key].find((entry) => published(entry) && entry.id === Number(c.req.param('id')))
    if (!item) throw error(404, '内容不存在')
    item.viewCount = (item.viewCount || 0) + 1
    save()
    return reply(c, publicContent(item, config.key === 'news'))
  }

  app.get('/api/health', (c) => reply(c, { status: 'ok', mode: 'local' }))
  app.get('/api/health/ready', (c) => reply(c, { status: 'ready', mode: 'local' }))
  app.post('/api/passport/sync', async c => {
    const { user } = auth(c)
    const body = await jsonObject(c)
    if (body.username && body.username !== user.username) throw error(409, '请刷新账号信息')
    const marks = validateMarks(body)
    db.passports ||= {}
    const merged = db.passports[user.id] ||= {}
    for (const [key, at] of Object.entries(marks)) merged[key] = Math.min(at, merged[key] ?? at)
    if (Object.keys(marks).length) save()
    c.header('Cache-Control', 'private, no-store')
    return reply(c, { marks: merged })
  })

  app.get('/api/ai/image/quota', (c) => {
    auth(c)
    return reply(c, { limit: null, used: 0, remaining: null, unlimited: true })
  })
  app.post('/api/ai/image/generate', async (c) => {
    auth(c)
    const request = imageRequest(c, await jsonObject(c))
    return generationResponse(c, async (onStage) => {
      const { format, encoded, alternate, plan, usage, aiGenerated } = await generateImage(request, onStage)
      const now = new Date().toISOString()
      db.metricEvents.push({ type: 'image_generation', usage, createTime: now })
      if (plan?.review) {
        db.metricEvents.push({ type: 'image_review', review: plan.review, elementIds: plan.elementIds ?? [], createTime: now })
      }
      save()
      return {
        url: `data:${format};base64,${encoded}`,
        aiGenerated: Boolean(aiGenerated),
        usage,
        ...(alternate ? { alternateUrl: `data:${alternate.format};base64,${alternate.encoded}` } : {}),
        ...(plan ? { plan } : {}),
      }
    })
  })
  app.get('/api/ai/design/history', (c) => {
    auth(c)
    return reply(c, { ...page([], c), local: true })
  })
  app.post('/api/auth/register', async (c) => {
    const body = await jsonObject(c)
    const username = String(body.username || '').trim()
    if (username.length < 3 || username.length > 50 || typeof body.password !== 'string' || body.password.length < 6 || body.password !== body.confirmPassword) throw error(400, '用户名或密码不符合要求')
    if (db.users.some((item) => item.username.toLowerCase() === username.toLowerCase())) throw error(409, '用户名已存在')
    const salt = randomBytes(16).toString('hex')
    db.users.push({ id: nextId(db.users), username, nickname: body.nickname || username, role: 'user', salt, passwordHash: hashPassword(body.password, salt) })
    save()
    return reply(c, null, '注册成功')
  })
  app.post('/api/auth/login', async (c) => {
    const body = await jsonObject(c)
    const user = db.users.find((item) => item.username.toLowerCase() === String(body.username || '').trim().toLowerCase())
    const supplied = user ? hashPassword(String(body.password || ''), user.salt) : ''
    if (!user || !timingSafeEqual(Buffer.from(user.passwordHash), Buffer.from(supplied))) throw error(401, '用户名或密码错误')
    if (user.status === 0) throw error(403, '用户已被禁用')
    const session = { userId: user.id, token: randomBytes(32).toString('hex'), refreshToken: randomBytes(32).toString('hex') }
    db.sessions.push(session)
    save()
    return reply(c, { token: session.token, refreshToken: session.refreshToken, userInfo: publicUser(user) }, '登录成功')
  })
  app.post('/api/auth/refresh', async (c) => {
    const body = await jsonObject(c)
    const session = db.sessions.find((item) => item.refreshToken === body.refreshToken)
    if (!session) throw error(401, '登录状态已失效')
    session.token = randomBytes(32).toString('hex')
    session.refreshToken = randomBytes(32).toString('hex')
    save()
    return reply(c, { token: session.token, refreshToken: session.refreshToken })
  })
  app.post('/api/auth/logout', (c) => {
    const { session } = auth(c)
    db.sessions.splice(db.sessions.indexOf(session), 1)
    save()
    return reply(c, null, '已退出')
  })
  app.get('/api/auth/info', (c) => reply(c, publicUser(auth(c).user)))
  app.put('/api/auth/info', async (c) => {
    const { user } = auth(c)
    const body = await jsonObject(c)
    for (const field of ['nickname','avatar','email','phone','bio']) if (field in body) user[field] = body[field]
    save()
    return reply(c, publicUser(user), '更新成功')
  })
  app.put('/api/auth/password', async (c) => {
    const { user } = auth(c)
    const body = await jsonObject(c)
    if (hashPassword(String(body.oldPassword || ''), user.salt) !== user.passwordHash || typeof body.newPassword !== 'string' || body.newPassword.length < 6) throw error(400, '原密码错误或新密码过短')
    user.salt = randomBytes(16).toString('hex')
    user.passwordHash = hashPassword(body.newPassword, user.salt)
    db.sessions = db.sessions.filter((item) => item.userId !== user.id)
    save()
    return reply(c, null, '密码已修改，请重新登录')
  })
  app.post('/api/works/upload', async (c) => {
    const { user } = auth(c)
    const file = (await c.req.formData()).get('file')
    if (!file || !types[file.type] || file.size < 1 || file.size > 5 * 1024 * 1024) throw error(400, '仅支持 5 MB 内的 JPG、PNG、WebP 图片')
    const bytes = new Uint8Array(await file.arrayBuffer())
    const valid = file.type === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : file.type === 'image/png' ? [137,80,78,71,13,10,26,10].every((n,i) => bytes[i] === n) : String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP'
    if (!valid) throw error(400, '图片内容与格式不匹配')
    const path = `${user.id}/${randomUUID()}.${types[file.type]}`
    const destination = join(root, 'images', path)
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, bytes)
    return reply(c, { path }, '上传成功')
  })
  app.get('/api/local-images/:owner/:name', (c) => {
    const path = `${c.req.param('owner')}/${c.req.param('name')}`
    const exp = Number(c.req.query('exp'))
    const sig = c.req.query('sig') || ''
    const expected = createHmac('sha256', db.secret).update(`${path}:${exp}`).digest('hex')
    if (!/^\d+\/[a-f0-9-]+\.(jpg|png|webp)$/.test(path) || exp < Date.now() / 1000 || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) throw error(403, '图片链接无效')
    const file = join(root, 'images', path)
    if (!existsSync(file)) throw error(404, '图片不存在')
    const mime = path.endsWith('.png') ? 'image/png' : path.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
    return c.body(readFileSync(file), 200, { 'Content-Type': mime, 'Cache-Control': 'private, max-age=300' })
  })
  app.delete('/api/works/upload', (c) => {
    const { user } = auth(c)
    const path = c.req.query('path')
    if (!ownedPath(user, path) || db.works.some((item) => item.imagePath === path)) throw error(400, '图片不可清理')
    const file = join(root, 'images', path)
    if (existsSync(file)) unlinkSync(file)
    return reply(c)
  })
  app.post('/api/works', async (c) => {
    const { user } = auth(c)
    const body = await jsonObject(c)
    const path = body.imagePath
    if (!ownedPath(user, path) || !existsSync(join(root, 'images', path)) || db.works.some((item) => item.imagePath === path)) throw error(400, '请使用本人新上传的图片')
    const title = String(body.title || '').trim()
    if (!title || title.length > 200) throw error(400, '作品名称应为 1-200 字')
    const work = { id: nextId(db.works), userId: user.id, title, atlasItemId: atlasItemId(body.atlasItemId), prompt: String(body.prompt || '').slice(0, 2000), culturalElement: String(body.culturalElement || '').slice(0, 100), description: String(body.description || '').slice(0, 1000), imagePath: path, category: body.category || '', tags: Array.isArray(body.tags) ? body.tags.slice(0, 5) : [], isPublic: body.isPublic !== false, allowDownload: body.allowDownload === true, status: 1, createTime: new Date().toISOString(), viewCount: 0 }
    db.works.push(work)
    db.metricEvents.push({ type: 'work_save', succeeded: true, createTime: new Date().toISOString() })
    save()
    return reply(c, work.id, '创建成功')
  })
  app.post('/api/works/from-generation', async (c) => {
    const { user } = auth(c)
    const body = await jsonObject(c)
    const sourceId = atlasItemId(body.atlasItemId)
    const generationId = Number(body.generationId)
    if (!Number.isSafeInteger(generationId) || generationId < 1) throw error(400, '无效的创作记录 ID')
    const title = String(body.title || '').trim()
    if (!title || title.length > 200) throw error(400, '作品名称应为 1-200 字')
    if (String(body.description || '').length > 1000) throw error(400, '说明不能超过 1000 字')
    if (body.tags !== undefined && (!Array.isArray(body.tags) || body.tags.length > 5 || body.tags.some((tag) => typeof tag !== 'string' || tag.length > 30))) {
      throw error(400, '标签最多 5 个，每个不超过 30 字')
    }
    const gen = db.generations.find((item) => item.id === generationId && item.userId === user.id && item.status === 'succeeded')
    if (!gen || !gen.imagePath || !existsSync(join(root, 'images', gen.imagePath))) throw error(404, '创作记录不存在或图片不可用')
    const ext = gen.imagePath.split('.').pop() || 'png'
    const path = `${user.id}/${randomUUID()}.${ext}`
    const destination = join(root, 'images', path)
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, readFileSync(join(root, 'images', gen.imagePath)))
    const work = {
      id: nextId(db.works),
      userId: user.id,
      title,
      description: String(body.description || '').slice(0, 1000),
      atlasItemId: sourceId,
      prompt: body.prompt || gen.prompt || '',
      culturalElement: String(body.culturalElement || '').slice(0, 100),
      imagePath: path,
      category: body.category || 'art',
      tags: Array.isArray(body.tags) ? body.tags.slice(0, 5) : [],
      isPublic: body.isPublic !== false,
      allowDownload: body.allowDownload === true,
      status: 1,
      createTime: new Date().toISOString(),
      viewCount: 0,
    }
    db.works.push(work)
    db.metricEvents.push({ type: 'work_save', succeeded: true, createTime: new Date().toISOString() })
    save()
    return reply(c, { id: work.id, path }, '发布成功')
  })
  app.put('/api/works', async (c) => {
    const { user } = auth(c)
    const body = await jsonObject(c)
    const work = db.works.find((item) => item.id === Number(body.id))
    if (!work) throw error(404, '作品不存在')
    if (work.userId !== user.id) throw error(403, '无权限修改此作品')
    if ('title' in body && (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200)) throw error(400, '作品名称应为 1-200 字')
    if ('description' in body && (typeof body.description !== 'string' || body.description.length > 1000)) throw error(400, '说明不能超过 1000 字')
    if ('tags' in body && (!Array.isArray(body.tags) || body.tags.length > 5 || body.tags.some((tag) => typeof tag !== 'string' || tag.length > 30))) throw error(400, '标签最多 5 个，每个不超过 30 字')
    if (['isPublic','allowDownload'].some((field) => field in body && typeof body[field] !== 'boolean')) throw error(400, '公开和下载设置无效')
    for (const field of ['title','description','prompt','style','culturalElement','isPublic','category','tags','allowDownload']) if (field in body) work[field] = field === 'title' ? body[field].trim() : body[field]
    work.updateTime = new Date().toISOString()
    save()
    return reply(c, null, '更新成功')
  })
  const workList = (c, mine = false) => {
    const user = mine ? auth(c).user : null
    const keyword = String(c.req.query('keyword') || '').trim().toLowerCase()
    const culturalElement = String(c.req.query('culturalElement') || '').trim().toLowerCase()
    return page(db.works.filter((item) => activeWork(item) && (mine ? item.userId === user.id : item.isPublic)).filter((item) => !keyword || [item.title, item.description].some((value) => String(value || '').toLowerCase().includes(keyword))).filter((item) => !culturalElement || String(item.culturalElement || '').toLowerCase().includes(culturalElement)).slice().reverse().map((item) => present(c, item)), c)
  }
  app.get('/api/works/list', (c) => reply(c, workList(c)))
  app.get('/api/works/my', (c) => reply(c, workList(c, true)))
  app.get('/api/works/detail/:id', (c) => {
    const work = db.works.find((item) => item.id === Number(c.req.param('id')))
    if (!activeWork(work) || (!work.isPublic && work.userId !== auth(c).user.id)) throw error(404, '作品不存在')
    work.viewCount++
    save()
    return reply(c, present(c, work))
  })
  function removeComments(matches) {
    const removed = new Set(db.comments.filter(matches).map(item => item.id))
    db.comments = db.comments.filter(item => !removed.has(item.id))
    db.likes = db.likes.filter(item => item.type !== 'comment' || !removed.has(item.targetId))
  }
  app.delete('/api/works/:id', (c) => {
    const { user } = auth(c)
    const index = db.works.findIndex((item) => item.id === Number(c.req.param('id')) && item.userId === user.id)
    if (index < 0) throw error(404, '作品不存在')
    const [work] = db.works.splice(index, 1)
    const unrelated = item => item.type !== 'work' || item.targetId !== work.id
    db.likes = db.likes.filter(unrelated)
    db.collections = db.collections.filter(unrelated)
    removeComments(item => item.targetType === 'work' && item.targetId === work.id)
    const file = join(root, 'images', work.imagePath)
    if (existsSync(file)) unlinkSync(file)
    save()
    return reply(c, null, '删除成功')
  })
  app.post('/api/works/like/:id', (c) => {
    const { user } = auth(c)
    const work = publicWork(c.req.param('id'))
    if (!work) throw error(404, '作品不存在')
    const index = db.likes.findIndex((item) => item.userId === user.id && item.type === 'work' && item.targetId === work.id)
    if (index >= 0) db.likes.splice(index, 1)
    else db.likes.push({ userId: user.id, type: 'work', targetId: work.id })
    save()
    return reply(c, { liked: index < 0 })
  })
  app.post('/api/collections/toggle', async (c) => {
    const { user } = auth(c)
    const body = await jsonObject(c)
    const source = { work: db.works, heritage: db.heritage, art: db.arts, celebrity: db.celebrities, news: db.news }[body.targetType]
    const target = source?.find((item) => item.id === Number(body.targetId) && (body.targetType === 'work' ? item.isPublic && activeWork(item) : item.status === 1 && !item.deleted))
    if (!target) throw error(404, '收藏目标不存在')
    const index = db.collections.findIndex((item) => item.userId === user.id && item.type === body.targetType && item.targetId === Number(body.targetId))
    if (index >= 0) db.collections.splice(index, 1)
    else db.collections.push({ userId: user.id, type: body.targetType, targetId: Number(body.targetId) })
    save()
    return reply(c, index < 0)
  })
  for (const type of ['work', 'heritage', 'art', 'celebrity', 'news']) app.get(`/api/collections/${type}`, (c) => {
    const { user } = auth(c)
    const source = { work: db.works, heritage: db.heritage, art: db.arts, celebrity: db.celebrities, news: db.news }[type]
    const records = db.collections.filter((item) => item.userId === user.id && item.type === type).map((item) => source.find((entry) => entry.id === item.targetId)).filter((item) => item && (type === 'work' ? item.isPublic && activeWork(item) : item.status === 1 && !item.deleted)).map((item) => type === 'work' ? present(c, item) : publicContent(item, type === 'news'))
    return reply(c, page(records, c))
  })
  app.get('/api/comments/list', (c) => {
    const targetId = Number(c.req.query('targetId'))
    const targetType = c.req.query('targetType')
    if (!publicTarget(targetType, targetId)) throw error(404, '评论目标不存在')
    return reply(c, page(db.comments.filter((item) => activeComment(item) && item.targetType === targetType && item.targetId === targetId).slice().reverse(), c))
  })
  app.post('/api/comments', async (c) => {
    const { user } = auth(c)
    const body = await jsonObject(c)
    if (!publicTarget(body.targetType, body.targetId) || !String(body.content || '').trim()) throw error(400, '评论参数错误')
    const comment = { id: nextId(db.comments), status: 1, targetType: body.targetType, targetId: Number(body.targetId), userId: user.id, userNickname: user.nickname, userAvatar: user.avatar || null, content: String(body.content).trim().slice(0, 1000), likeCount: 0, createTime: new Date().toISOString() }
    db.comments.push(comment)
    save()
    return reply(c, comment.id, '评论成功')
  })
  app.post('/api/comments/like/:id', (c) => {
    const { user } = auth(c)
    const item = publicComment(Number(c.req.param('id')))
    if (!item) throw error(404, '评论不存在')
    const index = db.likes.findIndex((entry) => entry.userId === user.id && entry.type === 'comment' && entry.targetId === item.id)
    if (index >= 0) db.likes.splice(index, 1)
    else db.likes.push({ userId: user.id, type: 'comment', targetId: item.id })
    item.likeCount = db.likes.filter((entry) => entry.type === 'comment' && entry.targetId === item.id).length
    save()
    return reply(c, { liked: index < 0 })
  })
  app.delete('/api/comments/:id', (c) => {
    const { user } = auth(c)
    const index = db.comments.findIndex((item) => item.id === Number(c.req.param('id')))
    if (index < 0) throw error(404, '评论不存在')
    if (db.comments[index].userId !== user.id && user.role !== 'admin') throw error(403, '无权限删除此评论')
    const commentId = db.comments[index].id
    removeComments(item => item.id === commentId)
    save()
    return reply(c, null, '删除成功')
  })
  app.get('/api/cities/list', (c) => reply(c, visible(db.cities)))
  app.get('/api/categories/list', (c) => reply(c, visible(db.categories).filter((item) => !c.req.query('type') || item.type === c.req.query('type'))))
  app.get('/api/categories/all', (c) => reply(c, visible(db.categories)))
  app.get('/api/city-features/list', (c) => reply(c, page(filterContent(db.cityFeatures, c), c)))
  for (const [route, type] of Object.entries({ heritage: 'heritage', arts: 'arts', 'traditional-arts': 'arts', celebrities: 'celebrities', news: 'news' })) {
    const config = contentTypes[type]
    app.get(`/api/${route}/list`, (c) => reply(c, page(filterContent(db[type], c, type === 'news'), c)))
    app.get(`/api/${route}/detail/:id`, (c) => contentDetail(c, config))
  }
  for (const [route, type] of Object.entries({ heritage: 'heritage', art: 'arts', celebrity: 'celebrities', news: 'news' })) {
    app.get(`/api/${route}`, (c) => reply(c, page(filterContent(db[type], c, type === 'news'), c)))
    app.get(`/api/${route}/:id`, (c) => contentDetail(c, contentTypes[type]))
  }
  app.post('/api/heritage/like/:id', (c) => {
    const { user } = auth(c)
    const item = db.heritage.find((entry) => published(entry) && entry.id === Number(c.req.param('id')))
    if (!item) throw error(404, '非遗信息不存在')
    const index = db.likes.findIndex((entry) => entry.userId === user.id && entry.type === 'heritage' && entry.targetId === item.id)
    if (index >= 0) db.likes.splice(index, 1)
    else db.likes.push({ userId: user.id, type: 'heritage', targetId: item.id })
    item.likeCount = db.likes.filter((entry) => entry.type === 'heritage' && entry.targetId === item.id).length
    save()
    return reply(c, { liked: index < 0 })
  })
  app.get('/api/admin/content/:type', (c) => {
    staff(c)
    const config = configFor(c.req.param('type'))
    if (!config) throw error(404, '内容类型不存在')
    const status = statusFilter(c)
    const rows = db[config.key].filter(item => !item.deleted && (status === null || item.status === status))
    rows.sort((a,b) => (b.updateTime || '').localeCompare(a.updateTime || '') || b.id - a.id)
    return reply(c, page(rows, c))
  })
  app.get('/api/admin/content/:type/:id', (c) => {
    staff(c)
    const config = configFor(c.req.param('type'))
    const item = config && db[config.key].find((entry) => entry.id === Number(c.req.param('id')) && !entry.deleted)
    if (!item) throw error(404, '内容不存在')
    return reply(c, item)
  })
  app.post('/api/admin/content/:type', async (c) => {
    const user = staff(c)
    requireEditor(user)
    const config = configFor(c.req.param('type'))
    if (!config) throw error(404, '内容类型不存在')
    const body = editorialBody(config, await jsonObject(c), true)
    const now = new Date().toISOString()
    const item = { ...body, id: nextId(db[config.key]), status: 0, updatedBy: user.id, deleted: false, createTime: now, updateTime: now }
    db[config.key].push(item)
    audit(user, 'create', config.key, item.id)
    save()
    return reply(c, item.id, '草稿已创建')
  })
  app.put('/api/admin/content/:type/:id', async (c) => {
    const user = staff(c)
    requireEditor(user)
    const config = configFor(c.req.param('type'))
    const item = config && db[config.key].find((entry) => entry.id === Number(c.req.param('id')) && !entry.deleted)
    if (!item) throw error(404, '内容不存在')
    const body = editorialBody(config, await jsonObject(c))
    if (![0, 2, 4].includes(item.status)) throw error(409, '请先撤回已发布或待审核的内容')
    Object.assign(item, body, { status: 0, updatedBy: user.id, updateTime: new Date().toISOString() })
    audit(user, 'update', config.key, item.id)
    save()
    return reply(c, item.id, '保存成功')
  })
  app.post('/api/admin/content/:type/:id/status', async (c) => {
    const user = staff(c)
    const config = configFor(c.req.param('type'))
    const item = config && db[config.key].find((entry) => entry.id === Number(c.req.param('id')) && !entry.deleted)
    if (!item) throw error(404, '内容不存在')
    const body = await jsonObject(c)
    const row = snakeObject(item, ['status', 'updated_by', 'submitted_by', 'source_url', 'license_note'])
    const values = transition(user, config, row, body)
    Object.assign(item, camelize(values), { updateTime: new Date().toISOString() })
    const { status } = values
    audit(user, reviewActions[status], config.key, item.id)
    save()
    return reply(c, { id: item.id, status }, '状态已更新')
  })
  app.delete('/api/admin/content/:type/:id', (c) => {
    const user = admin(c)
    const config = configFor(c.req.param('type'))
    const item = config && db[config.key].find((entry) => entry.id === Number(c.req.param('id')) && !entry.deleted)
    if (!item) throw error(404, '内容不存在')
    item.deleted = true
    audit(user, 'delete', config.key, item.id)
    save()
    return reply(c, null, '内容已删除')
  })
  app.get('/api/search', (c) => {
    const keyword = String(c.req.query('keyword') || '').trim().toLowerCase().slice(0, 100)
    const type = c.req.query('searchType') || 'all'
    if (!['all','heritage','art','celebrity','news','work'].includes(type)) throw error(400, '搜索类型无效')
    const { user } = (() => { try { return auth(c) } catch { return { user: null } } })()
    const firstPage = pageParams(c).pageNum === 1
    if (keyword && firstPage) db.searchHistory.push({ id: nextId(db.searchHistory), userId: user?.id || null, keyword, createTime: new Date().toISOString() })
    const sources = { heritage: db.heritage, art: db.arts, celebrity: db.celebrities, news: db.news, work: db.works.filter((item) => item.isPublic && activeWork(item)) }
    const results = keyword ? Object.entries(sources).filter(([name]) => type === 'all' || name === type).flatMap(([name, items]) => visible(items.map((item) => ({ ...item, status: item.status ?? 1 }))).filter((item) => [item.name, item.title, item.description, item.summary].some((value) => String(value || '').toLowerCase().includes(keyword))).map((item) => ({ id: item.id, type: name, title: item.name || item.title, description: item.description || item.summary || '', coverImage: name === 'work' ? signedUrl(c, item.imagePath) : (item.coverImage || item.avatar || ''), category: item.category || '', city: item.city || '', viewCount: item.viewCount || 0, likeCount: item.likeCount || 0, createTime: item.createTime }))) : []
    if (keyword && firstPage) db.metricEvents.push({ type: 'search', succeeded: results.length > 0, createTime: new Date().toISOString() })
    save()
    return reply(c, page(results.sort((a, b) => b.viewCount - a.viewCount), c))
  })
  app.get('/api/search/hot-keywords', (c) => {
    const limit = Math.min(50, Math.max(1, Number(c.req.query('limit')) || 10))
    const counts = new Map()
    for (const item of db.searchHistory) counts.set(item.keyword, (counts.get(item.keyword) || 0) + 1)
    return reply(c, [...counts].filter(([, count]) => count >= 3).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([keyword]) => keyword))
  })
  app.get('/api/search/history', (c) => {
    const { user } = auth(c)
    const limit = Math.min(50, Math.max(1, Number(c.req.query('limit')) || 10))
    return reply(c, [...new Set(db.searchHistory.filter((item) => item.userId === user.id).slice().reverse().map((item) => item.keyword))].slice(0, limit))
  })
  app.delete('/api/search/history', (c) => {
    const { user } = auth(c)
    db.searchHistory = db.searchHistory.filter((item) => item.userId !== user.id)
    save()
    return reply(c, null, '清空成功')
  })
  app.post('/api/reports', async (c) => {
    const { user } = auth(c)
    const body = reportSchema.parse(await jsonObject(c))
    const exists = body.targetType === 'work' ? publicWork(body.targetId) : publicComment(body.targetId)
    if (!exists) throw error(404, '举报目标不存在')
    if (db.reports.some((item) => item.reporterId === user.id && item.targetType === body.targetType && item.targetId === body.targetId && item.status === 'pending')) throw error(409, '你已举报过该内容，请等待处理')
    db.reports.push({ id: nextId(db.reports), reporterId: user.id, targetType: body.targetType, targetId: body.targetId, reason: body.reason, status: 'pending', createTime: new Date().toISOString() })
    save()
    return reply(c, null, '举报已提交')
  })
  app.get('/api/admin/users', c => {
    admin(c)
    const name = c.req.query('username')?.trim()
    const users = db.users.filter(u => !u.deleted && u.role !== 'exhibition' && (!name || name === u.username))
      .map(({ id, username, nickname, role = 'user', status = 1 }) => ({ id, username, nickname, role, status }))
    return reply(c, page(users.reverse(), c))
  })
  app.put('/api/admin/users/:id/role', async c => {
    const body = await jsonObject(c)
    const actor = admin(c)
    const id = Number(c.req.param('id'))
    const { role, expectedRole } = roleChange(actor, id, body)
    const target = db.users.find(u => u.id === id && !u.deleted && (u.status ?? 1) === 1 && (u.role || 'user') === expectedRole)
    if (!target) throw error(409, '账号状态已变化或无法调整，请刷新')
    target.role = role
    audit(actor, 'role_' + expectedRole + '_' + role, 'profile', id)
    save()
    return reply(c, { id, role }, '角色已更新')
  })
  const reportTarget = report => report.targetType === 'work' ? publicWork(report.targetId)
    : publicComment(report.targetId)
  app.get('/api/admin/reports/:id/target', c => {
    requireReviewer(staff(c))
    const report = db.reports.find(item => item.id === Number(c.req.param('id')) && item.status === 'pending')
    if (!report) throw error(404, '待处理举报不存在')
    const target = reportTarget(report)
    if (!target) return reply(c)
    return reply(c, report.targetType === 'work'
      ? { id: target.id, title: target.title, description: target.description, imageUrl: signedUrl(c, target.imagePath) }
      : { content: target.content })
  })
  app.get('/api/admin/reports', (c) => { requireReviewer(staff(c)); return reply(c, page(db.reports.filter((item) => item.status === 'pending').slice().reverse(), c)) })
  app.post('/api/admin/reports/:id/review', async (c) => {
    const { action } = await jsonObject(c)
    const user = staff(c)
    requireReviewer(user)
    const report = db.reports.find((item) => item.id === Number(c.req.param('id')) && item.status === 'pending')
    if (!report) throw error(404, '待处理举报不存在')
    if (!['dismiss','hide'].includes(action)) throw error(400, '处理方式无效')
    if (action === 'hide') {
      const target = reportTarget(report)
      if (!target) throw error(409, '原内容已变化，请刷新')
      target.status = 2
    }
    report.status = action === 'hide' ? 'hidden' : 'dismissed'
    report.reviewedBy = user.id
    report.reviewedAt = new Date().toISOString()
    audit(user, action, report.targetType, report.targetId)
    save()
    return reply(c, null, '举报已处理')
  })
  app.get('/api/admin/operation-logs', (c) => { admin(c); return reply(c, page(db.operationLogs.slice().reverse(), c)) })
  app.get('/api/admin/metrics', (c) => {
    admin(c)
    const count = items => items.filter(item => !item.deleted).length
    const since = Date.now() - 7 * 86400000
    const recent = db.metricEvents.filter((item) => Date.parse(item.createTime) >= since)
    return reply(c, { counts: { profiles: db.users.length, heritage: count(db.heritage), traditional_arts: count(db.arts), celebrities: count(db.celebrities), news: count(db.news), city_features: count(db.cityFeatures), user_works: db.works.length, comments: db.comments.length }, last7Days: { searchRequests: recent.filter((item) => item.type === 'search').length, searchWithResults: recent.filter((item) => item.type === 'search' && item.succeeded).length, workSaveAttempts: recent.filter((item) => item.type === 'work_save').length, workSaveSucceeded: recent.filter((item) => item.type === 'work_save' && item.succeeded).length, ...imageReviewStats(recent.filter((item) => item.type === 'image_review')), ...imageUsageStats(recent.filter((item) => item.type === 'image_generation')) } })
  })
  app.notFound((c) => c.json({ code: 404, message: '接口不存在', data: null, timestamp: Date.now() }, 404))
  return app
}
