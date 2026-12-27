import { adminContent, requireEditor, requireReviewer, reviewActions, roleChange, statusFilter, transition, editorialBody, reportSchema, cleanContent } from './editorial.js'
import { validateMarks } from './passport.js'
import { Hono } from 'hono'
import { z } from 'zod'
export { cleanContent } from './editorial.js'
import { workUploadMaxAge } from '../supabase/functions/_shared/cleanup-work-images.js'
import { generateImage, imageExtensions, imageRequest, validImageSignature } from './image-generation.js'
import { imageReviewStats, imageUsageStats } from './image-review-stats.js'
import { generationResponse } from './generation-response.js'
import {
  AppError, assertDb, atlasItemId, cached, camelize, env, fail, getAdmin, getSupabase,
  jsonObject, ok, pageParams, pageResult, requireUser, safeSearch, snakeObject, usernameEmail, getRedis, rateLimit, releaseRateLimit,
} from './lib.js'

const app = new Hono()
const targetTables = {
  heritage: 'heritage', art: 'traditional_arts', celebrity: 'celebrities', news: 'news', work: 'user_works',
}
const workBucket = 'user-works'
const generationBucket = 'ai-generations'
export function workImagePath(value) {
  const raw = String(value || '')
  if (/^\d+\/[\w-]+\.(jpg|png|webp)$/.test(raw)) return raw
  const marker = `/storage/v1/object/public/${workBucket}/`
  try {
    const url = new URL(raw)
    const position = url.pathname.indexOf(marker)
    if (position !== -1) return decodeURIComponent(url.pathname.slice(position + marker.length))
  } catch { /* An external legacy image has no storage path. */ }
  return null
}

async function signStoragePaths(storage, paths, expiresIn = 3600) {
  const unique = [...new Set(paths.filter(Boolean))]
  const urls = new Map()
  if (!unique.length) return urls
  if (unique.length > 1 && typeof storage.createSignedUrls === 'function') {
    try {
      const batch = await storage.createSignedUrls(unique, expiresIn)
      if (!batch.error && Array.isArray(batch.data)) {
        for (const item of batch.data) {
          if (item?.path && item?.signedUrl && !item.error) urls.set(item.path, item.signedUrl)
        }
      }
    } catch { /* Fall back to individual signing below. */ }
  }
  const missing = unique.filter((path) => !urls.has(path))
  if (missing.length) {
    await Promise.all(missing.map(async (path) => {
      const signed = await storage.createSignedUrl(path, expiresIn)
      if (signed.error) console.warn('Storage image signing failed:', signed.error.statusCode || signed.error.name || 'error')
      else if (signed.data?.signedUrl) urls.set(path, signed.data.signedUrl)
    }))
  }
  return urls
}

async function presentWorks(c, works) {
  if (!works.length) return []
  const items = works.map((work) => {
    const data = camelize(work)
    data.aiGenerated = Boolean(data.prompt && String(data.prompt).trim())
    return { work, data, path: workImagePath(work.image_url) }
  })
  const paths = items.map(({ path }) => path).filter(Boolean)
  const urls = paths.length ? await signStoragePaths(getAdmin(c).storage.from(workBucket), paths, 3600) : new Map()
  return items.map(({ work, data, path }) => {
    if (path) data.imageUrl = urls.get(path) || null
    else if (work.is_public !== 1) data.imageUrl = null
    return data
  })
}

async function presentWork(c, work) {
  const [presented] = await presentWorks(c, [work])
  return presented
}

function authFailure(error, fallback) {
  console.warn('Auth operation failed:', error?.code || error?.status || 'unknown')
  const msg = String(error?.message || '').toLowerCase()
  if (msg.includes('already') || msg.includes('registered') || error?.code === 'email_exists') {
    return new AppError(409, '用户名已存在')
  }
  if (msg.includes('password') || error?.code === 'weak_password') {
    return new AppError(400, '密码不符合安全要求，请至少设置 6 位有效密码')
  }
  return new AppError(400, fallback)
}

async function optionalUser(c) {
  if (!c.req.header('authorization')) return null
  try { return (await requireUser(c)).profile }
  catch (error) { if (error.status === 401) return null; throw error }
}

async function requirePublicTarget(c, type, rawId) {
  const id = Number(rawId)
  if (!targetTables[type] || !Number.isSafeInteger(id) || id < 1) throw new AppError(400, '目标参数无效')
  let query = getAdmin(c).from(targetTables[type]).select('id').eq('id', id).eq('status', 1).eq('deleted', false)
  if (type === 'work') query = query.eq('is_public', 1)
  const found = assertDb(await query.maybeSingle())
  if (!found) throw new AppError(404, '目标不存在或未公开')
  return id
}

app.use('*', async (c, next) => {
  const requestOrigin = c.req.header('origin') || ''
  const configured = String(env(c, 'CORS_ORIGINS', 'http://localhost:3000')).split(',').map((item) => item.trim())
  const origin = configured.includes('*') ? '*' : configured.includes(requestOrigin) ? requestOrigin : configured[0]
  c.header('Access-Control-Allow-Origin', origin)
  c.header('Vary', 'Origin')
  c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  if (c.req.method === 'OPTIONS') return c.body(null, 204)
  await next()
})

app.onError((error, c) => {
  if (error instanceof AppError) return fail(c, error.status, error.message, error.code)
  if (error instanceof z.ZodError) return fail(c, 400, error.issues[0]?.message || '请求参数错误', 400)
  console.error(error)
  return fail(c, 500, '服务器内部错误', 500)
})

app.use('/api/*', async (c, next) => {
  const path = c.req.path
  const method = c.req.method
  if (path.startsWith('/api/admin/')) c.header('Cache-Control', 'private, no-store')
  let rule = null
  if (method === 'POST' && /^\/api\/auth\/(login|register|refresh)$/.test(path)) rule = ['auth', 10, 60]
  else if (method === 'POST' && path.startsWith('/api/auth/recovery/')) rule = ['recovery', 8, 900]
  else if (method === 'POST' && path === '/api/ai/image/generate') rule = ['ai-ip', 60, 3600]
  else if (method === 'POST' && /\/(like|comments|collections\/toggle|reports)(\/|$)/.test(path)) rule = ['interaction', 30, 60]
  else if (method === 'GET' && path === '/api/search') rule = ['search', 60, 60]
  if (rule) {
    const ip = c.req.header('cf-connecting-ip') || c.req.header('x-real-ip') || 'anonymous'
    const identity = rule[0] === 'recovery' || rule[0] === 'ai-ip' ? ip : c.req.header('authorization') || ip
    await rateLimit(c, rule[0], identity, rule[1], rule[2])
  }
  await next()
})

app.get('/', (c) => ok(c, { name: 'cultural-backend-node', runtime: 'serverless' }))
app.get('/api/health', (c) => ok(c, {
  status: 'ok',
  supabase: Boolean(env(c, 'SUPABASE_URL') && (env(c, 'SUPABASE_SECRET_KEY') || env(c, 'SUPABASE_SERVICE_ROLE_KEY'))),
  redis: Boolean(env(c, 'UPSTASH_REDIS_REST_URL') && env(c, 'UPSTASH_REDIS_REST_TOKEN')),
}))
app.get('/api/health/ready', async (c) => {
  const result = await getAdmin(c).from('cities').select('id', { head: true, count: 'exact' }).limit(1)
  if (result.error) throw new AppError(503, '数据库暂时不可用')
  return ok(c, { status: 'ready' })
})

app.post('/api/passport/sync', async c => {
  const { profile, admin } = await requireUser(c)
  await rateLimit(c, 'passport', String(profile.id), 90, 60)
  const body = await jsonObject(c)
  if (body.username && body.username !== profile.username) throw new AppError(409, '请刷新账号信息')
  const marks = validateMarks(body)
  const merged = assertDb(await admin.rpc('merge_passport', { p_user_id: profile.id, p_marks: marks }))
  c.header('Cache-Control', 'private, no-store')
  return ok(c, { marks: merged })
})

function shanghaiDayStartIso(now = Date.now()) {
  const offset = 8 * 60 * 60 * 1000
  const local = new Date(now + offset)
  const startUtc = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - offset
  return new Date(startUtc).toISOString()
}

function aiDailyLimit(c) {
  return Math.min(100, Math.max(1, Number(env(c, 'AI_DAILY_LIMIT', 5)) || 5))
}

app.get('/api/ai/image/quota', async (c) => {
  const { profile, admin } = await requireUser(c)
  const limit = aiDailyLimit(c)
  const result = await admin.from('ai_generations')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', profile.id)
    .in('status', ['pending', 'succeeded'])
    .gte('created_at', shanghaiDayStartIso())
  assertDb(result)
  const used = result.count ?? 0
  c.header('Cache-Control', 'private, no-store')
  return ok(c, { limit, used, remaining: Math.max(0, limit - used), unlimited: false })
})

app.post('/api/ai/image/generate', async (c) => {
  const { profile, admin } = await requireUser(c)
  const body = await jsonObject(c)
  const sourceId = atlasItemId(body.elementId || body.atlasItemId)
  const request = imageRequest(c, body)
  // Cap total hourly attempts (including clarifications) against abuse, while keeping the 5/hour render bucket fair.
  await rateLimit(c, 'ai-attempt', String(profile.id), 20, 3600)
  // Count per account so refreshing the access token does not open a new bucket.
  await rateLimit(c, 'ai', String(profile.id), 5, 3600)
  const dailyLimit = aiDailyLimit(c)
  const reservation = await admin.rpc('reserve_ai_generation', { p_user_id: profile.id, p_daily_limit: dailyLimit })
  if (reservation.error) {
    await releaseRateLimit(c, 'ai', String(profile.id), 3600)
    if (reservation.error.message.includes('daily image generation limit reached')) throw new AppError(429, '今日生图额度已用完')
    throw new AppError(500, '生图额度暂时无法确认')
  }
  const generationId = reservation.data
  return generationResponse(c, async (onStage) => {
    const uploadedPaths = []
    try {
      assertDb(await admin.from('ai_generations').update({ prompt: request.prompt, atlas_item_id: sourceId }).eq('id', generationId).eq('user_id', profile.id))
      const { bytes, format, alternate, plan, usage, aiGenerated } = await generateImage(request, onStage)
      const path = `${profile.id}/${generationId}.${imageExtensions[format]}`
      const storage = admin.storage.from(generationBucket)
      const uploaded = await storage.upload(path, bytes, { contentType: format, upsert: false })
      if (uploaded.error) throw new AppError(502, '生成图片保存失败')
      uploadedPaths.push(path)
      // The first render the reviewer rejected stays available for comparison.
      let alternatePath = null
      if (alternate) {
        const candidate = `${profile.id}/${generationId}-original.${imageExtensions[alternate.format]}`
        const stored = await storage.upload(candidate, alternate.bytes, { contentType: alternate.format, upsert: false })
        if (!stored.error) {
          uploadedPaths.push(candidate)
          alternatePath = candidate
        }
      }
      const signed = await storage.createSignedUrl(path, 3600)
      if (signed.error) throw new AppError(502, '生成图片读取失败')
      const alternateSigned = alternatePath ? await storage.createSignedUrl(alternatePath, 3600) : null
      const storedPlan = { ...(plan || {}), usage, ...(alternatePath ? { alternatePath } : {}) }
      assertDb(await admin.from('ai_generations').update({ status: 'succeeded', image_path: path, plan: storedPlan, updated_at: new Date().toISOString() }).eq('id', generationId))
      return {
        id: generationId,
        url: signed.data.signedUrl,
        aiGenerated: Boolean(aiGenerated),
        usage,
        ...(alternateSigned?.data?.signedUrl ? { alternateUrl: alternateSigned.data.signedUrl } : {}),
        ...(plan ? { plan } : {}),
      }
    } catch (error) {
      if (uploadedPaths.length) await admin.storage.from(generationBucket).remove(uploadedPaths)
      const needsClarification = error instanceof AppError && error.status === 422
      if (needsClarification) await releaseRateLimit(c, 'ai', String(profile.id), 3600)
      await admin.from('ai_generations').update({
        status: 'failed',
        error_message: needsClarification ? null : '生成或保存失败',
        ...(needsClarification ? { prompt: null } : {}),
        updated_at: new Date().toISOString(),
      }).eq('id', generationId).eq('user_id', profile.id)
      throw error
    }
  })
})

app.get('/api/ai/design/history', async (c) => {
  const { profile, admin } = await requireUser(c)
  const { pageNum, pageSize, from, to } = pageParams(c)
  const history = await admin.from('ai_generations').select('id,prompt,status,image_path,plan,created_at,atlas_item_id', { count: 'exact' })
    .eq('user_id', profile.id).not('prompt', 'is', null).order('id', { ascending: false }).range(from, to)
  assertDb(history)
  const storage = admin.storage.from(generationBucket)
  const allPaths = history.data.flatMap(({ image_path: path, plan }) => [path, plan?.alternatePath].filter(Boolean))
  const signedUrls = allPaths.length ? await signStoragePaths(storage, allPaths, 3600) : new Map()
  const records = history.data.map(({ image_path: path, plan, ...item }) => {
    const { alternatePath, usage, ...visiblePlan } = plan || {}
    const hasVisiblePlan = Object.keys(visiblePlan).length > 0
    return {
      ...item,
      aiGenerated: true,
      usage: usage || null,
      plan: hasVisiblePlan ? visiblePlan : null,
      url: path ? (signedUrls.get(path) || null) : null,
      ...(alternatePath && signedUrls.get(alternatePath) ? { alternateUrl: signedUrls.get(alternatePath) } : {}),
    }
  })
  c.header('Cache-Control', 'private, no-store')
  return ok(c, pageResult(records, history.count, pageNum, pageSize))
})

app.get('/api/ai/design/history/:id/image', async (c) => {
  const { profile, admin } = await requireUser(c)
  const id = adminId(c)
  const row = assertDb(await admin.from('ai_generations').select('image_path,plan').eq('id', id)
    .eq('user_id', profile.id).eq('status', 'succeeded').not('prompt', 'is', null).maybeSingle())
  const path = c.req.query('variant') === 'original' ? row?.plan?.alternatePath : row?.image_path
  if (!path) throw new AppError(404, '创作图片不存在')
  const signed = await admin.storage.from(generationBucket).createSignedUrl(path, 3600)
  if (signed.error) throw new AppError(502, '暂时无法读取创作图片')
  c.header('Cache-Control', 'private, no-store')
  return ok(c, { url: signed.data.signedUrl })
})

app.delete('/api/ai/design/history/:id', async (c) => {
  const { profile, admin } = await requireUser(c)
  const id = adminId(c)
  const row = assertDb(await admin.from('ai_generations').select('image_path,plan,status').eq('id', id).eq('user_id', profile.id)
    .not('prompt', 'is', null).maybeSingle())
  if (!row) throw new AppError(404, '创作记录不存在')
  if (row.status === 'pending') throw new AppError(409, '创作进行中，请稍后再试')
  const paths = [row.image_path, row.plan?.alternatePath].filter(Boolean)
  if (paths.length) {
    const removed = await admin.storage.from(generationBucket).remove(paths)
    if (removed.error) throw new AppError(502, '创作图片删除失败')
  }
  // Keep the quota reservation while discarding all user-visible data.
  assertDb(await admin.from('ai_generations').update({ prompt: null, image_path: null, plan: null }).eq('id', id).eq('user_id', profile.id))
  return ok(c, null, '创作记录已删除')
})

app.post('/api/works/upload', async (c) => {
  const { profile, admin } = await requireUser(c)
  const form = await c.req.formData()
  const file = form.get('file')
  if (!file || typeof file.arrayBuffer !== 'function') throw new AppError(400, '请选择图片')
  const extension = imageExtensions[file.type]
  if (!extension) throw new AppError(400, '仅支持 JPG、PNG、WebP 图片')
  if (file.size < 1 || file.size > 5 * 1024 * 1024) throw new AppError(400, '图片大小需在 5 MB 以内')
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (!validImageSignature(signature, file.type)) throw new AppError(400, '图片内容与文件格式不匹配')
  const path = `${profile.id}/${crypto.randomUUID()}.${extension}`
  const result = await admin.storage.from(workBucket).upload(path, file, { contentType: file.type, upsert: false })
  if (result.error) throw new AppError(502, '图片上传失败')
  return ok(c, { path }, '上传成功')
})

app.delete('/api/works/upload', async (c) => {
  const { profile, admin } = await requireUser(c)
  const path = workImagePath(c.req.query('path'))
  if (!path || !path.startsWith(`${profile.id}/`)) throw new AppError(400, '图片路径无效')
  const linked = assertDb(await admin.from('user_works').select('id').eq('image_url', path).eq('deleted', false).limit(1))
  if (linked.length) throw new AppError(409, '图片已关联作品')
  const result = await admin.storage.from(workBucket).remove([path])
  if (result.error) throw new AppError(502, '图片清理失败')
  return ok(c, null, '图片已清理')
})

app.put('/api/admin/news/:id', async (c) => {
  const { profile, admin } = await requireUser(c)
  if (profile.role !== 'admin') throw new AppError(403, '仅管理员可编辑文化动态')
  const id = Number(c.req.param('id'))
  if (!Number.isSafeInteger(id) || id < 1) throw new AppError(400, '无效的新闻 ID')
  const body = z.object({
    title: z.string().trim().min(1).max(200),
    summary: z.string().trim().max(500).default(''),
    content: z.string().max(100000),
  }).parse(await jsonObject(c))
  body.content = cleanContent(body.content)
  const result = await admin.from('news').update({ ...body, status: 0, updated_by: profile.id }).eq('id', id).eq('deleted', false).in('status', [0, 2, 4]).select('id').maybeSingle()
  assertDb(result)
  if (!result.data) throw new AppError(409, '新闻不存在或当前状态不可编辑')
  await audit(admin, profile.id, 'update', 'news', id)
  await invalidateContent(c, 'news', id)
  return ok(c, result.data.id, '保存成功')
})

async function adminContext(c) {
  const user = await requireUser(c)
  if (!['admin', 'editor', 'reviewer'].includes(user.profile.role)) throw new AppError(403, '没有内容管理权限')
  const type = c.req.param('type')
  const config = Object.hasOwn(adminContent, type) ? adminContent[type] : null
  if (!config) throw new AppError(404, '内容类型不存在')
  return { ...user, config }
}

async function readEditorialRecord(admin, table, id) {
  const record = assertDb(await admin.from(table).select('*').eq('id', id).eq('deleted', false).maybeSingle())
  if (!record) throw new AppError(404, '内容不存在')
  return record
}
async function updateEditorialRecord(admin, table, record, values) {
  const updated = assertDb(await admin.from(table).update(values).eq('id', record.id).eq('deleted', false)
    .eq('updated_at', record.updated_at).eq('status', record.status).select('id').maybeSingle())
  if (!updated) throw new AppError(409, '内容已变化，请刷新后重试')
}

function adminId(c) {
  const id = Number(c.req.param('id'))
  if (!Number.isSafeInteger(id) || id < 1) throw new AppError(400, '内容 ID 无效')
  return id
}

async function audit(admin, operatorId, action, type, id) {
  const result = await admin.from('operation_logs').insert({ operator_id: operatorId, action, target_type: type, target_id: id })
  if (result.error) console.warn('Operation log failed:', result.error.message)
}

async function recordMetric(admin, eventType, succeeded) {
  try {
    const result = await admin.from('metric_events').insert({ event_type: eventType, succeeded })
    if (result.error) console.warn('Metric write failed:', result.error.message)
  } catch (error) { console.warn('Metric write failed:', error.message) }
}

async function invalidateContent(c, table, id) {
  const redis = getRedis(c)
  if (!redis) return
  try {
    await redis.del(`detail:${table}:${id}`)
    if (table === 'cities' || table === 'categories') await redis.del(`list:${table}`)
  } catch (error) { console.warn('Content cache invalidation failed:', error.message) }
}

app.get('/api/admin/content/:type', async (c) => {
  const { admin, config } = await adminContext(c)
  const { pageNum, pageSize, from, to } = pageParams(c)
  const status = statusFilter(c)
  let query = admin.from(config.table).select('*', { count: 'exact' }).eq('deleted', false)
  if (status !== null) query = query.eq('status', status)
  const result = await query.order('updated_at', { ascending: false }).order('id', { ascending: false }).range(from, to)
  assertDb(result)
  return ok(c, pageResult(result.data, result.count || 0, pageNum, pageSize))
})

app.get('/api/admin/content/:type/:id', async (c) => {
  const { admin, config } = await adminContext(c)
  const record = assertDb(await admin.from(config.table).select('*').eq('id', adminId(c)).eq('deleted', false).maybeSingle())
  if (!record) throw new AppError(404, '内容不存在')
  return ok(c, camelize(record))
})

app.post('/api/admin/content/:type', async (c) => {
  const { profile, admin, config } = await adminContext(c)
  requireEditor(profile)
  const body = editorialBody(config, await jsonObject(c), true)
  const values = { ...snakeObject(body, Object.keys(config.fields).map((key) => key.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`))), status: 0, updated_by: profile.id }
  const record = assertDb(await admin.from(config.table).insert(values).select('id').single())
  await audit(admin, profile.id, 'create', c.req.param('type'), record.id)
  await invalidateContent(c, config.table, record.id)
  return ok(c, record.id, '草稿已创建')
})

app.put('/api/admin/content/:type/:id', async (c) => {
  const { profile, admin, config } = await adminContext(c)
  requireEditor(profile)
  const id = adminId(c)
  const body = editorialBody(config, await jsonObject(c))
  const current = await readEditorialRecord(admin, config.table, id)
  if (![0, 2, 4].includes(current.status)) throw new AppError(409, '请先撤回已发布或待审核的内容')
  const values = snakeObject(body, Object.keys(config.fields).map((key) => key.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`)))
  await updateEditorialRecord(admin, config.table, current, { ...values, status: 0, updated_by: profile.id })
  await audit(admin, profile.id, 'update', c.req.param('type'), id)
  await invalidateContent(c, config.table, id)
  return ok(c, id, '保存成功')
})

app.post('/api/admin/content/:type/:id/status', async (c) => {
  const { profile, admin, config } = await adminContext(c)
  const id = adminId(c)
  const body = await jsonObject(c)
  const record = await readEditorialRecord(admin, config.table, id)
  const values = transition(profile, config, record, body)
  const { status } = values
  await updateEditorialRecord(admin, config.table, record, values)
  await audit(admin, profile.id, reviewActions[status], c.req.param('type'), id)
  await invalidateContent(c, config.table, id)
  return ok(c, { id, status }, '状态已更新')
})

app.delete('/api/admin/content/:type/:id', async (c) => {
  const { profile, admin, config } = await adminContext(c)
  if (profile.role !== 'admin') throw new AppError(403, '只有管理员可以删除内容')
  const id = adminId(c)
  const record = assertDb(await admin.from(config.table).update({ deleted: true }).eq('id', id).eq('deleted', false).select('id').maybeSingle())
  if (!record) throw new AppError(404, '内容不存在')
  await audit(admin, profile.id, 'delete', c.req.param('type'), id)
  await invalidateContent(c, config.table, id)
  return ok(c, null, '内容已删除')
})

app.get('/api/admin/users', async c => {
  const { profile, admin } = await requireUser(c)
  if (profile.role !== 'admin') throw new AppError(403, '仅管理员可查看账号')
  const { pageNum, pageSize, from, to } = pageParams(c)
  const name = c.req.query('username')?.trim()
  let query = admin.from('profiles').select('id,username,nickname,role,status', { count: 'exact' })
    .eq('deleted', false).neq('role', 'exhibition')
  if (name) query = query.eq('username', name)
  const result = await query.order('id', { ascending: false }).range(from, to)
  assertDb(result)
  return ok(c, pageResult(result.data, result.count || 0, pageNum, pageSize))
})

app.put('/api/admin/users/:id/role', async c => {
  const { profile, admin } = await requireUser(c)
  const id = adminId(c)
  const { role, expectedRole } = roleChange(profile, id, await jsonObject(c))
  const changed = assertDb(await admin.rpc('change_staff_role', {
    p_actor: profile.id, p_target: id, p_expected: expectedRole, p_role: role,
  }))
  if (!changed) throw new AppError(409, '账号状态已变化或无法调整，请刷新')
  return ok(c, { id, role }, '角色已更新')
})

app.get('/api/admin/operation-logs', async (c) => {
  const { profile, admin } = await requireUser(c)
  if (profile.role !== 'admin') throw new AppError(403, '仅管理员可查看操作记录')
  const { pageNum, pageSize, from, to } = pageParams(c)
  const result = await admin.from('operation_logs').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(from, to)
  assertDb(result)
  return ok(c, pageResult(result.data, result.count || 0, pageNum, pageSize))
})

app.get('/api/admin/metrics', async (c) => {
  const { profile, admin } = await requireUser(c)
  if (profile.role !== 'admin') throw new AppError(403, '仅管理员可查看统计')
  const tables = ['profiles', 'heritage', 'traditional_arts', 'celebrities', 'news', 'city_features', 'user_works', 'comments']
  const counts = await Promise.all(tables.map(async (table) => {
    const result = await admin.from(table).select('id', { count: 'exact', head: true }).eq('deleted', false)
    assertDb(result, '统计暂时不可用')
    return [table, result.count || 0]
  }))
  const metrics = assertDb(await admin.rpc('get_operational_metrics'))
  const since = new Date(Date.now() - 7 * 86400000).toISOString()
  const generations = assertDb(await admin.from('ai_generations').select('plan')
    .eq('status', 'succeeded').gte('created_at', since).not('plan', 'is', null).limit(5000), '统计暂时不可用')
  const reviews = imageReviewStats((generations || []).map(({ plan }) => ({ review: plan?.review, elementIds: plan?.elementIds })))
  const aiUsage = imageUsageStats((generations || []).map(({ plan }) => ({ usage: plan?.usage })))
  return ok(c, { counts: Object.fromEntries(counts), last7Days: { ...metrics, ...reviews, ...aiUsage } })
})

app.get('/api/admin/reports', async (c) => {
  const { profile, admin } = await requireUser(c)
  requireReviewer(profile)
  const { pageNum, pageSize, from, to } = pageParams(c)
  const result = await admin.from('content_reports').select('*', { count: 'exact' }).eq('status', 'pending').order('created_at', { ascending: false }).range(from, to)
  assertDb(result)
  return ok(c, pageResult(result.data, result.count || 0, pageNum, pageSize))
})

app.get('/api/admin/reports/:id/target', async c => {
  const { profile, admin } = await requireUser(c)
  requireReviewer(profile)
  const report = assertDb(await admin.from('content_reports').select('target_id,target_type')
    .eq('id', adminId(c)).eq('status', 'pending').maybeSingle())
  if (!report) throw new AppError(404, '待处理举报不存在')
  if (report.target_type === 'work') {
    const work = assertDb(await admin.from('user_works').select('id,title,description,image_url,is_public')
      .eq('id', report.target_id).eq('status', 1).eq('deleted', false).eq('is_public', 1).maybeSingle())
    return ok(c, work ? await presentWork(c, work) : null)
  }
  const comment = assertDb(await admin.from('comments').select('content,target_type,target_id')
    .eq('id', report.target_id).eq('status', 1).eq('deleted', false).maybeSingle())
  if (!comment) return ok(c, null)
  try { await requirePublicTarget(c, comment.target_type, comment.target_id) }
  catch (error) { if (error.status === 404) return ok(c, null); throw error }
  return ok(c, { content: comment.content })
})

app.post('/api/admin/reports/:id/review', async (c) => {
  const { profile, admin } = await requireUser(c)
  requireReviewer(profile)
  const id = adminId(c)
  const { action } = z.object({ action: z.enum(['dismiss', 'hide']) }).parse(await jsonObject(c))
  const reviewed = assertDb(await admin.rpc('review_content_report', {
    p_actor: profile.id, p_report: id, p_action: action,
  }))
  if (!reviewed) throw new AppError(409, '举报或原内容已变化，请刷新')
  return ok(c, null, '举报已处理')
})

const loginSchema = z.object({
  username: z.string().trim().min(3, '用户名至少 3 个字符').max(50),
  password: z.string().min(6, '密码至少 6 个字符').max(72),
})
const registerSchema = loginSchema.extend({
  confirmPassword: z.string().min(6),
  email: z.email('邮箱格式不正确').optional().or(z.literal('')),
  nickname: z.string().trim().min(2).max(50).optional(),
})

app.post('/api/auth/register', async (c) => {
  const body = registerSchema.parse(await jsonObject(c))
  if (body.username.toLowerCase() === 'cultural_exhibition') throw new AppError(409, '该用户名已保留')
  if (body.password !== body.confirmPassword) throw new AppError(400, '两次输入的密码不一致')
  const admin = getAdmin(c)
  const duplicate = await admin.from('profiles').select('id').eq('username', body.username).eq('deleted', false).maybeSingle()
  if (duplicate.data) throw new AppError(400, '用户名已存在')

  const authResult = await admin.auth.admin.createUser({
    email: await usernameEmail(body.username),
    password: body.password,
    email_confirm: true,
    user_metadata: { username: body.username },
  })
  if (authResult.error) throw authFailure(authResult.error, '注册失败，请检查账号信息后重试')

  const profile = await admin.from('profiles').insert({
    auth_user_id: authResult.data.user.id,
    username: body.username,
    nickname: body.nickname || body.username,
    email: body.email || null,
  })
  if (profile.error) {
    await admin.auth.admin.deleteUser(authResult.data.user.id)
    if (profile.error.code === '23505') throw new AppError(409, '用户名或邮箱已使用')
    throw new AppError(500, '创建用户资料失败')
  }
  return ok(c, null, '注册成功')
})

app.post('/api/auth/login', async (c) => {
  const body = loginSchema.parse(await jsonObject(c))
  const client = getSupabase(c)
  const result = await client.auth.signInWithPassword({ email: await usernameEmail(body.username), password: body.password })
  if (result.error || !result.data.session) throw new AppError(401, '用户名或密码错误')
  const admin = getAdmin(c)
  const profile = assertDb(await admin.from('profiles').select('*').eq('auth_user_id', result.data.user.id).eq('deleted', false).single())
  if (profile.status !== 1) throw new AppError(403, '用户已被禁用')
  if (profile.role === 'exhibition') throw new AppError(403, '展陈账号不开放登录')
  await admin.from('profiles').update({ last_login_time: new Date().toISOString() }).eq('id', profile.id)
  return ok(c, {
    token: result.data.session.access_token,
    refreshToken: result.data.session.refresh_token,
    expiresIn: result.data.session.expires_in,
    userInfo: camelize(profile),
  }, '登录成功')
})

app.post('/api/auth/logout', async (c) => {
  const { token } = await requireUser(c)
  const result = await getAdmin(c).auth.admin.signOut(token, 'global')
  if (result.error) throw authFailure(result.error, '退出登录失败，请稍后重试')
  return ok(c, null, '退出成功')
})

app.post('/api/auth/refresh', async (c) => {
  const body = await jsonObject(c)
  if (!body.refreshToken) throw new AppError(400, '缺少刷新令牌')
  const result = await getSupabase(c).auth.refreshSession({ refresh_token: body.refreshToken })
  if (result.error || !result.data.session) throw new AppError(401, '登录状态已失效')
  return ok(c, {
    token: result.data.session.access_token,
    refreshToken: result.data.session.refresh_token,
    expiresIn: result.data.session.expires_in,
  }, '令牌刷新成功')
})

app.get('/api/auth/info', async (c) => {
  const { profile } = await requireUser(c)
  return ok(c, camelize(profile))
})

app.put('/api/auth/info', async (c) => {
  const { profile, admin } = await requireUser(c)
  const body = await jsonObject(c)
  const values = snakeObject(body, ['nickname', 'email', 'phone', 'avatar', 'gender', 'bio'])
  const result = await admin.from('profiles').update(values).eq('id', profile.id).select('*').single()
  if (result.error?.code === '23505') throw new AppError(409, '邮箱或手机号已被其他账号使用')
  const updated = assertDb(result, '资料更新失败')
  return ok(c, camelize(updated), '更新成功')
})

app.put('/api/auth/password', async (c) => {
  const { profile, authUser, admin } = await requireUser(c)
  const { oldPassword, newPassword } = z.object({ oldPassword: z.string(), newPassword: z.string().min(6).max(72) }).parse(await jsonObject(c))
  if (newPassword.length < 6) throw new AppError(400, '新密码至少 6 个字符')
  const check = await getSupabase(c).auth.signInWithPassword({ email: await usernameEmail(profile.username), password: oldPassword })
  if (check.error) throw new AppError(400, '原密码错误')
  const result = await admin.auth.admin.updateUserById(authUser.id, { password: newPassword })
  if (result.error) throw authFailure(result.error, '密码修改失败，请确认新密码符合要求')
  return ok(c, null, '密码修改成功，请重新登录')
})

async function recoveryHash(code) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

app.post('/api/auth/recovery/code', async (c) => {
  const { profile, admin } = await requireUser(c)
  const { password } = z.object({ password: z.string().min(1).max(72) }).parse(await jsonObject(c))
  const check = await getSupabase(c).auth.signInWithPassword({ email: await usernameEmail(profile.username), password })
  if (check.error || !check.data.session) throw new AppError(403, '当前密码不正确')
  await admin.auth.admin.signOut(check.data.session.access_token, 'local')
  const code = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
  assertDb(await admin.from('account_recovery_codes').upsert({ user_id: profile.id, code_hash: await recoveryHash(code), created_at: new Date().toISOString() }))
  c.header('Cache-Control', 'no-store')
  return ok(c, { code }, '请保存此恢复码')
})

app.post('/api/auth/recovery/reset', async (c) => {
  const { username, code, password } = z.object({
    username: z.string().trim().min(3).max(50),
    code: z.string().trim().regex(/^[0-9a-f]{64}$/i, '请输入完整恢复码'),
    password: z.string().min(8).max(72),
  }).parse(await jsonObject(c))
  await rateLimit(c, 'recovery-account', username.toLowerCase(), 6, 900)
  const admin = getAdmin(c)
  const codeHash = await recoveryHash(code.toLowerCase())
  const entry = assertDb(await admin.from('account_recovery_codes').select('user_id').eq('code_hash', codeHash).maybeSingle())
  const invalid = () => new AppError(400, '用户名或恢复码无效')
  if (!entry) throw invalid()
  const profile = assertDb(await admin.from('profiles').select('username,auth_user_id').eq('id', entry.user_id)
    .eq('deleted', false).eq('status', 1).maybeSingle())
  if (!profile || profile.username.toLowerCase() !== username.toLowerCase()) throw invalid()
  const consumed = assertDb(await admin.from('account_recovery_codes').delete().eq('user_id', entry.user_id)
    .eq('code_hash', codeHash).select('user_id').maybeSingle())
  if (!consumed) throw invalid()
  const result = await admin.auth.admin.updateUserById(profile.auth_user_id, { password })
  if (result.error) {
    if (![400, 422].includes(result.error.status)) {
      throw new AppError(503, '暂时无法确认密码是否重置，请先尝试用新密码登录')
    }
    const restore = await admin.from('account_recovery_codes').upsert({ user_id: entry.user_id, code_hash: codeHash }, { ignoreDuplicates: true })
    if (restore.error) console.warn('Recovery code restore failed')
    throw new AppError(400, '密码重置失败，请换一个新密码后重试')
  }
  await audit(admin, entry.user_id, 'recover_password', 'profile', entry.user_id)
  return ok(c, null, '密码已重置，请重新登录并生成新的恢复码')
})

async function listSimple(c, table, order = 'sort_order') {
  return cached(c, `list:${table}`, 300, async () => {
    const result = await getAdmin(c).from(table).select('*').eq('status', 1).eq('deleted', false).order(order)
    return camelize(assertDb(result).map(publicContent))
  })
}

app.get('/api/cities/list', async (c) => ok(c, await listSimple(c, 'cities')))
app.get('/api/categories/all', async (c) => ok(c, await listSimple(c, 'categories', 'type')))
app.get('/api/categories/list', async (c) => {
  const type = c.req.query('type')
  let query = getAdmin(c).from('categories').select('*').eq('status', 1).eq('deleted', false)
  if (type) query = query.eq('type', type)
  return ok(c, camelize(assertDb(await query.order('sort_order')).map(publicContent)))
})

app.get('/api/city-features/list', async (c) => {
  const { pageNum, pageSize, from, to } = pageParams(c)
  let query = getAdmin(c).from('city_features').select('*', { count: 'exact' }).eq('status', 1).eq('deleted', false)
  if (c.req.query('city')) query = query.eq('city', c.req.query('city'))
  if (c.req.query('featureType')) query = query.eq('feature_type', c.req.query('featureType'))
  const result = await query.order('created_at', { ascending: false }).range(from, to)
  assertDb(result)
  return ok(c, pageResult(result.data.map(publicContent), result.count || 0, pageNum, pageSize))
})

const contentConfig = {
  heritage: { table: 'heritage', title: 'name', filters: ['category', 'city'], search: ['name', 'description'], notFound: '非遗信息不存在' },
  arts: { table: 'traditional_arts', title: 'name', filters: ['category', 'city'], search: ['name', 'description'], notFound: '传统艺术信息不存在' },
  celebrities: { table: 'celebrities', title: 'name', filters: ['city', 'dynasty'], search: ['name', 'title', 'description'], notFound: '名人信息不存在' },
  news: { table: 'news', title: 'title', filters: ['category'], search: ['title', 'summary'], notFound: '新闻不存在' },
}

function publicContent({ review_message, submitted_by, updated_by, ...record }) {
  return record
}

async function contentList(c, config) {
  const { pageNum, pageSize, from, to } = pageParams(c)
  let query = getAdmin(c).from(config.table).select('*', { count: 'exact' }).eq('status', 1).eq('deleted', false)
  for (const filter of config.filters) if (c.req.query(filter)) query = query.eq(filter, c.req.query(filter))
  if (c.req.query('categoryId')) query = query.eq('category_id', c.req.query('categoryId'))
  if (c.req.query('cityId')) query = query.eq('city_id', c.req.query('cityId'))
  if (c.req.query('isHot') !== undefined && ['heritage', 'news'].includes(config.table)) query = query.eq('is_hot', c.req.query('isHot') === 'true' ? 1 : 0)
  if (c.req.query('isTop') !== undefined && config.table === 'news') query = query.eq('is_top', c.req.query('isTop') === 'true' ? 1 : 0)
  const keyword = safeSearch(c.req.query('keyword'))
  if (keyword) query = query.or(config.search.map((field) => `${field}.ilike.%${keyword}%`).join(','))
  const result = await query.order(config.table === 'news' ? 'publish_time' : 'created_at', { ascending: false }).range(from, to)
  assertDb(result)
  return pageResult(result.data.map(publicContent), result.count || 0, pageNum, pageSize)
}

async function contentDetail(c, config) {
  const id = Number(c.req.param('id'))
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'ID 格式错误')
  const data = await cached(c, `detail:${config.table}:${id}`, 300, async () => {
    const result = await getAdmin(c).from(config.table).select('*').eq('id', id).eq('status', 1).eq('deleted', false).maybeSingle()
    assertDb(result)
    return result.data ? camelize(publicContent(result.data)) : null
  })
  if (!data) throw new AppError(404, config.notFound)
  if (config.table === 'news') data.content = cleanContent(data.content)
  await getAdmin(c).rpc('increment_counter', { table_name: config.table, row_id: id, column_name: 'view_count' })
  return data
}

for (const [route, config] of Object.entries(contentConfig)) {
  app.get(`/api/${route}/list`, async (c) => ok(c, await contentList(c, config)))
  app.get(`/api/${route}/detail/:id`, async (c) => ok(c, await contentDetail(c, config)))
}
app.get('/api/traditional-arts/list', async (c) => ok(c, await contentList(c, contentConfig.arts)))
app.get('/api/traditional-arts/detail/:id', async (c) => ok(c, await contentDetail(c, contentConfig.arts)))

// Compatibility aliases used by the older Vue API wrappers.
app.get('/api/heritage', async (c) => ok(c, await contentList(c, contentConfig.heritage)))
app.get('/api/heritage/:id', async (c) => ok(c, await contentDetail(c, contentConfig.heritage)))
app.get('/api/art', async (c) => ok(c, await contentList(c, contentConfig.arts)))
app.get('/api/art/:id', async (c) => ok(c, await contentDetail(c, contentConfig.arts)))
app.get('/api/celebrity', async (c) => ok(c, await contentList(c, contentConfig.celebrities)))
app.get('/api/celebrity/:id', async (c) => ok(c, await contentDetail(c, contentConfig.celebrities)))
app.get('/api/news', async (c) => ok(c, await contentList(c, contentConfig.news)))
app.get('/api/news/:id', async (c) => ok(c, await contentDetail(c, contentConfig.news)))

async function toggleLike(c, type) {
  const { profile, admin } = await requireUser(c)
  const id = Number(c.req.param('id'))
  if (!Number.isSafeInteger(id) || id < 1) throw new AppError(400, '点赞目标无效')
  if (type === 'comment') {
    const comment = assertDb(await admin.from('comments').select('target_type,target_id').eq('id', id).eq('deleted', false).maybeSingle())
    if (!comment) throw new AppError(404, '评论不存在')
    await requirePublicTarget(c, comment.target_type, comment.target_id)
  }
  const result = await admin.rpc('toggle_like', { p_user_id: profile.id, p_type: type, p_target_id: id })
  if (result.error) throw new AppError(400, '点赞失败，请确认内容仍可访问')
  return ok(c, { liked: result.data }, result.data ? '点赞成功' : '已取消点赞')
}

app.post('/api/heritage/like/:id', async (c) => {
  return toggleLike(c, 'heritage')
})

async function workQuery(c, mine = false) {
  const { pageNum, pageSize, from, to } = pageParams(c)
  let user = null
  if (mine) user = await requireUser(c)
  let query = getAdmin(c).from('user_works').select('*, profiles!user_id(username,nickname,avatar)', { count: 'exact' }).eq('status', 1).eq('deleted', false)
  if (mine) query = query.eq('user_id', user.profile.id)
  else query = query.eq('is_public', 1)
  const keyword = safeSearch(c.req.query('keyword'))
  if (keyword) query = query.or(`title.ilike.%${keyword}%,description.ilike.%${keyword}%`)
  if (c.req.query('culturalElement')) query = query.ilike('cultural_element', `%${safeSearch(c.req.query('culturalElement'))}%`)
  const result = await query.order('created_at', { ascending: false }).range(from, to)
  assertDb(result)
  const presented = await presentWorks(c, result.data)
  const records = presented.map((item, index) => {
    const work = result.data[index]
    return {
      ...item,
      userNickname: work.profiles?.nickname || work.profiles?.username,
      userAvatar: work.profiles?.avatar,
      profiles: undefined,
      isPublic: work.is_public === 1,
      isFeatured: work.is_featured === 1,
    }
  })
  return pageResult(records, result.count || 0, pageNum, pageSize)
}

app.get('/api/works/list', async (c) => ok(c, await workQuery(c)))
app.get('/api/works/my', async (c) => ok(c, await workQuery(c, true)))

async function publicCreator(admin, id) {
  const creator = assertDb(await admin.from('profiles').select('id,nickname,avatar,bio')
    .eq('id', id).eq('status', 1).eq('deleted', false).maybeSingle())
  if (!creator) throw new AppError(404, '创作者不存在')
  return creator
}

app.get('/api/creators/following', async (c) => {
  const { profile, admin } = await requireUser(c)
  const { pageNum, pageSize, from, to } = pageParams(c)
  const result = await admin.from('creator_follows').select('creator_id', { count: 'exact' })
    .eq('follower_id', profile.id).order('creator_id').range(from, to)
  assertDb(result)
  return ok(c, pageResult(result.data, result.count, pageNum, pageSize))
})

app.get('/api/creators/:id', async (c) => {
  const id = adminId(c)
  const admin = getAdmin(c)
  const creator = await publicCreator(admin, id)
  const viewer = await optionalUser(c)
  const { pageNum, pageSize, from, to } = pageParams(c)
  const [works, followers, follow] = await Promise.all([
    admin.from('user_works').select('*', { count: 'exact' }).eq('user_id', id)
      .eq('is_public', 1).eq('status', 1).eq('deleted', false).order('id', { ascending: false }).range(from, to),
    admin.from('creator_follows').select('follower_id', { count: 'exact', head: true }).eq('creator_id', id),
    viewer ? admin.from('creator_follows').select('creator_id').eq('follower_id', viewer.id).eq('creator_id', id).maybeSingle() : { data: null },
  ])
  assertDb(works)
  assertDb(followers)
  assertDb(follow)
  const records = await presentWorks(c, works.data)
  return ok(c, { ...creator, followerCount: followers.count, isFollowing: Boolean(follow.data), isSelf: viewer?.id === id,
    works: pageResult(records, works.count, pageNum, pageSize) })
})

for (const method of ['PUT', 'DELETE']) {
  app.on(method, '/api/creators/:id/follow', async (c) => {
    const { profile, admin } = await requireUser(c)
    const id = adminId(c)
    if (id === profile.id) throw new AppError(400, '不能关注自己')
    await rateLimit(c, 'creator-follow', String(profile.id), 40, 60)
    if (method === 'PUT') {
      await publicCreator(admin, id)
      assertDb(await admin.from('creator_follows').upsert({ follower_id: profile.id, creator_id: id }, { ignoreDuplicates: true }))
    } else {
      assertDb(await admin.from('creator_follows').delete().eq('follower_id', profile.id).eq('creator_id', id))
    }
    return ok(c, { isFollowing: method === 'PUT' })
  })
}

app.get('/api/works/detail/:id', async (c) => {
  const id = Number(c.req.param('id'))
  if (!Number.isSafeInteger(id) || id < 1) throw new AppError(400, '作品 ID 无效')
  const result = await getAdmin(c).from('user_works').select('*, profiles!user_id(username,nickname,avatar)').eq('id', id).eq('status', 1).eq('deleted', false).maybeSingle()
  assertDb(result)
  if (!result.data) throw new AppError(404, '作品不存在')
  const viewer = await optionalUser(c)
  if (result.data.is_public !== 1 && result.data.user_id !== viewer?.id && viewer?.role !== 'admin') throw new AppError(404, '作品不存在')
  await getAdmin(c).rpc('increment_counter', { table_name: 'user_works', row_id: id, column_name: 'view_count' })
  const data = await presentWork(c, result.data)
  data.userNickname = data.profiles?.nickname || data.profiles?.username
  data.userAvatar = data.profiles?.avatar
  delete data.profiles
  return ok(c, data)
})

const workFields = ['title', 'description', 'prompt', 'style', 'cultural_element', 'is_public', 'category', 'tags', 'allow_download']
app.post('/api/works', async (c) => {
  const { profile, admin } = await requireUser(c)
  const body = await jsonObject(c)
  const title = String(body.title || '').trim()
  if (!title || title.length > 200) throw new AppError(400, '标题长度应为 1-200 个字符')
  if (String(body.description || '').length > 1000) throw new AppError(400, '说明不能超过 1000 个字符')
  if (body.tags !== undefined && (!Array.isArray(body.tags) || body.tags.length > 5 || body.tags.some((tag) => typeof tag !== 'string' || tag.length > 30))) throw new AppError(400, '标签最多 5 个，每个不超过 30 字')
  const path = workImagePath(body.imagePath)
  if (!path || !path.startsWith(`${profile.id}/`)) throw new AppError(400, '请使用本人上传的图片')
  const image = await admin.storage.from(workBucket).info(path)
  if (image.error) throw new AppError(400, '图片不存在或不可用')
  const uploadedAt = Date.parse(image.data.createdAt)
  if (!Number.isFinite(uploadedAt) || Date.now() - uploadedAt >= workUploadMaxAge) throw new AppError(400, '上传图片已过期，请重新上传')
  const values = { ...snakeObject(body, workFields), atlas_item_id: atlasItemId(body.atlasItemId), title, image_url: path, user_id: profile.id, status: 1 }
  if ('is_public' in values) values.is_public = values.is_public ? 1 : 0
  const inserted = await admin.from('user_works').insert(values).select('id').single()
  await recordMetric(admin, 'work_save', !inserted.error)
  if (inserted.error?.code === '23505' && inserted.error.message.includes('idx_work_image_once')) {
    throw new AppError(409, '图片已关联作品')
  }
  const data = assertDb(inserted)
  return ok(c, data.id, '创建成功')
})

app.post('/api/works/from-generation', async (c) => {
  const { profile, admin } = await requireUser(c)
  const body = await jsonObject(c)
  const sourceId = atlasItemId(body.atlasItemId)
  const generationId = Number(body.generationId)
  if (!Number.isSafeInteger(generationId) || generationId < 1) throw new AppError(400, '无效的创作记录 ID')
  const title = String(body.title || '').trim()
  if (!title || title.length > 200) throw new AppError(400, '标题长度应为 1-200 个字符')
  if (String(body.description || '').length > 1000) throw new AppError(400, '说明不能超过 1000 个字符')
  if (body.tags !== undefined && (!Array.isArray(body.tags) || body.tags.length > 5 || body.tags.some((tag) => typeof tag !== 'string' || tag.length > 30))) {
    throw new AppError(400, '标签最多 5 个，每个不超过 30 字')
  }
  const gen = assertDb(await admin.from('ai_generations').select('id,prompt,image_path,plan,status,atlas_item_id')
    .eq('id', generationId).eq('user_id', profile.id).maybeSingle())
  const sourcePath = body.variant === 'original' ? gen?.plan?.alternatePath : gen?.image_path
  if (!gen || gen.status !== 'succeeded' || !sourcePath) throw new AppError(404, '创作记录不存在或尚未生成完成')
  const downloaded = await admin.storage.from(generationBucket).download(sourcePath)
  if (downloaded.error || !downloaded.data) throw new AppError(502, '创作图片读取失败')
  const bytes = new Uint8Array(await downloaded.data.arrayBuffer())
  const mime = bytes[0] === 0x89 && bytes[1] === 0x50 ? 'image/png'
    : bytes[0] === 0xff && bytes[1] === 0xd8 ? 'image/jpeg'
      : bytes[0] === 0x52 && bytes[1] === 0x49 ? 'image/webp'
        : (downloaded.data.type || 'image/png')
  const extension = imageExtensions[mime] || 'png'
  if (bytes.length < 1 || bytes.length > 5 * 1024 * 1024) throw new AppError(400, '作品图片超过 5 MB 限制')
  const path = `${profile.id}/${crypto.randomUUID()}.${extension}`
  const uploaded = await admin.storage.from(workBucket).upload(path, bytes, { contentType: mime, upsert: false })
  if (uploaded.error) throw new AppError(502, '作品图片转存失败')
  const values = {
    ...snakeObject(body, workFields),
    title,
    atlas_item_id: gen.atlas_item_id || sourceId,
    prompt: body.prompt || gen.prompt || null,
    image_url: path,
    user_id: profile.id,
    status: 1,
  }
  if ('is_public' in values) values.is_public = values.is_public ? 1 : 0
  const inserted = await admin.from('user_works').insert(values).select('id').single()
  if (inserted.error) {
    await admin.storage.from(workBucket).remove([path]).catch(() => {})
    await recordMetric(admin, 'work_save', false)
    throw new AppError(500, '作品保存失败')
  }
  await recordMetric(admin, 'work_save', true)
  return ok(c, { id: inserted.data.id, path }, '发布成功')
})

app.put('/api/works', async (c) => {
  const { profile, admin } = await requireUser(c)
  const body = await jsonObject(c)
  if (!body.id) throw new AppError(400, '作品 ID 不能为空')
  const existing = assertDb(await admin.from('user_works').select('user_id').eq('id', body.id).eq('deleted', false).maybeSingle())
  if (!existing) throw new AppError(404, '作品不存在')
  if (existing.user_id !== profile.id) throw new AppError(403, '无权限修改此作品')
  const values = snakeObject(body, workFields)
  if ('title' in values && (!String(values.title).trim() || String(values.title).length > 200)) throw new AppError(400, '标题长度应为 1-200 个字符')
  if ('description' in values && String(values.description).length > 1000) throw new AppError(400, '说明不能超过 1000 个字符')
  if ('tags' in values && (!Array.isArray(values.tags) || values.tags.length > 5 || values.tags.some((tag) => typeof tag !== 'string' || tag.length > 30))) throw new AppError(400, '标签最多 5 个，每个不超过 30 字')
  if ('is_public' in values) values.is_public = values.is_public ? 1 : 0
  assertDb(await admin.from('user_works').update(values).eq('id', body.id))
  return ok(c, null, '更新成功')
})

app.delete('/api/works/:id', async (c) => {
  const { profile, admin } = await requireUser(c)
  const existing = assertDb(await admin.from('user_works').select('user_id,image_url').eq('id', c.req.param('id')).eq('deleted', false).maybeSingle())
  if (!existing) throw new AppError(404, '作品不存在')
  if (existing.user_id !== profile.id) throw new AppError(403, '无权限删除此作品')
  assertDb(await admin.from('user_works').update({ deleted: true }).eq('id', c.req.param('id')))
  const path = workImagePath(existing.image_url)
  if (path) {
    const linked = assertDb(await admin.from('user_works').select('id').eq('image_url', existing.image_url).eq('deleted', false).limit(1))
    if (!linked.length) {
      const removed = await admin.storage.from(workBucket).remove([path])
      if (removed.error) console.warn('Work image cleanup failed:', removed.error.message)
    }
  }
  return ok(c, null, '删除成功')
})

app.post('/api/works/like/:id', async (c) => {
  return toggleLike(c, 'work')
})

app.get('/api/comments/list', async (c) => {
  const { pageNum, pageSize, from, to } = pageParams(c)
  const targetType = c.req.query('targetType')
  const targetId = c.req.query('targetId')
  if (!targetType || !targetId) throw new AppError(400, '请选择评论目标')
  await requirePublicTarget(c, targetType, targetId)
  let query = getAdmin(c).from('comments').select('*, profiles!user_id(username,nickname,avatar)', { count: 'exact' }).eq('status', 1).eq('deleted', false)
  query = query.eq('target_type', targetType).eq('target_id', targetId)
  const result = await query.order('created_at', { ascending: false }).range(from, to)
  assertDb(result)
  const records = result.data.map((item) => ({ ...camelize(item), userNickname: item.profiles?.nickname || item.profiles?.username, userAvatar: item.profiles?.avatar, profiles: undefined }))
  return ok(c, pageResult(records, result.count || 0, pageNum, pageSize))
})

app.post('/api/comments', async (c) => {
  const { profile, admin } = await requireUser(c)
  const body = await jsonObject(c)
  const content = String(body.content || '').trim()
  if (!content || content.length > 1000) throw new AppError(400, '评论长度应为 1-1000 个字符')
  const targetId = await requirePublicTarget(c, body.targetType, body.targetId)
  if (body.parentId) {
    const parent = assertDb(await admin.from('comments').select('id').eq('id', body.parentId).eq('target_type', body.targetType).eq('target_id', targetId).eq('deleted', false).maybeSingle())
    if (!parent) throw new AppError(400, '回复的评论不存在')
  }
  const values = { ...snakeObject(body, ['target_type', 'target_id', 'parent_id', 'reply_user_id', 'content', 'images']), user_id: profile.id }
  values.target_id = targetId
  values.content = content
  const data = assertDb(await admin.from('comments').insert(values).select('id').single())
  return ok(c, data.id, '评论成功')
})

app.delete('/api/comments/:id', async (c) => {
  const { profile, admin } = await requireUser(c)
  const item = assertDb(await admin.from('comments').select('user_id').eq('id', c.req.param('id')).eq('deleted', false).maybeSingle())
  if (!item) throw new AppError(404, '评论不存在')
  if (item.user_id !== profile.id && profile.role !== 'admin') throw new AppError(403, '无权限删除此评论')
  assertDb(await admin.from('comments').update({ deleted: true }).eq('id', c.req.param('id')))
  return ok(c, null, '删除成功')
})

app.post('/api/comments/like/:id', async (c) => {
  return toggleLike(c, 'comment')
})

app.post('/api/reports', async (c) => {
  const { profile, admin } = await requireUser(c)
  const body = reportSchema.parse(await jsonObject(c))
  if (body.targetType === 'work') await requirePublicTarget(c, 'work', body.targetId)
  else {
    const comment = assertDb(await admin.from('comments').select('target_type,target_id').eq('id', body.targetId).eq('status', 1).eq('deleted', false).maybeSingle())
    if (!comment) throw new AppError(404, '评论不存在')
    await requirePublicTarget(c, comment.target_type, comment.target_id)
  }
  const result = await admin.from('content_reports').insert({ reporter_id: profile.id, target_type: body.targetType, target_id: body.targetId, reason: body.reason })
  if (result.error?.code === '23505') throw new AppError(409, '你已举报过该内容，请等待处理')
  assertDb(result)
  return ok(c, null, '举报已提交')
})

app.post('/api/collections/toggle', async (c) => {
  const { profile, admin } = await requireUser(c)
  const body = await jsonObject(c)
  const targetId = await requirePublicTarget(c, body.targetType, body.targetId)
  const result = await admin.rpc('toggle_collection', { p_user_id: profile.id, p_type: body.targetType, p_target_id: targetId })
  if (result.error) throw new AppError(400, '收藏失败，请确认内容仍可访问')
  const collected = result.data
  return ok(c, collected, collected ? '收藏成功' : '取消收藏成功')
})

async function collectionList(c, type) {
  const { profile, admin } = await requireUser(c)
  const { pageNum, pageSize, from, to } = pageParams(c)
  const result = await admin.from('visible_collections').select('record', { count: 'exact' })
    .eq('user_id', profile.id).eq('target_type', type)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, to)
  const visible = assertDb(result).map(row => row.record)
  const items = type === 'work' ? await presentWorks(c, visible) : visible.map(publicContent)
  return pageResult(items, result.count || 0, pageNum, pageSize)
}

for (const type of Object.keys(targetTables)) {
  app.get(`/api/collections/${type}`, async (c) => ok(c, await collectionList(c, type)))
}

app.get('/api/search', async (c) => {
  const keyword = safeSearch(c.req.query('keyword'))
  const type = c.req.query('searchType') || 'all'
  const { pageNum, pageSize, from, to } = pageParams(c)
  if (type !== 'all' && !Object.hasOwn(targetTables, type)) throw new AppError(400, '搜索类型无效')
  if (!keyword) return ok(c, pageResult([], 0, pageNum, pageSize))
  const profile = await optionalUser(c)
  const admin = getAdmin(c)
  let query = admin.from('search_catalog').select('*', { count: 'exact' })
    .or(`title.ilike.%${keyword}%,description.ilike.%${keyword}%`)
  if (type !== 'all') query = query.eq('type', type)
  const result = await query.order('view_count', { ascending: false }).order('type').order('id').range(from, to)
  const rows = assertDb(result)
  const workPaths = rows.filter(item => item.type === 'work').map(item => workImagePath(item.cover_image)).filter(Boolean)
  const signedCovers = workPaths.length ? await signStoragePaths(admin.storage.from(workBucket), workPaths, 3600) : new Map()
  const records = rows.map(item => {
    if (item.type !== 'work') return item
    const path = workImagePath(item.cover_image)
    return { ...item, cover_image: path ? (signedCovers.get(path) || null) : item.cover_image }
  })
  if (pageNum === 1) {
    await admin.from('search_history').insert({ user_id: profile?.id || null, keyword, search_type: type })
    await recordMetric(admin, 'search', result.count > 0)
  }
  return ok(c, pageResult(records, result.count || 0, pageNum, pageSize))
})

app.get('/api/search/hot-keywords', async (c) => {
  const limit = Math.min(50, Math.max(1, Number(c.req.query('limit') || 10)))
  const result = await getAdmin(c).from('search_history').select('keyword').order('created_at', { ascending: false }).limit(2000)
  assertDb(result)
  const counts = new Map()
  for (const item of result.data) counts.set(item.keyword, (counts.get(item.keyword) || 0) + 1)
  return ok(c, [...counts].filter(([, count]) => count >= 3).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([keyword]) => keyword))
})

app.get('/api/search/history', async (c) => {
  const { profile, admin } = await requireUser(c)
  const limit = Math.min(50, Math.max(1, Number(c.req.query('limit') || 10)))
  const result = await admin.from('search_history').select('keyword').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(limit * 3)
  return ok(c, [...new Set(assertDb(result).map((item) => item.keyword))].slice(0, limit))
})

app.delete('/api/search/history', async (c) => {
  const { profile, admin } = await requireUser(c)
  assertDb(await admin.from('search_history').delete().eq('user_id', profile.id))
  return ok(c, null, '清空成功')
})

app.notFound((c) => fail(c, 404, '接口不存在', 404))

export default app
