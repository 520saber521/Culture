import sanitizeHtml from 'sanitize-html'
import { z } from 'zod'
import { AppError } from './lib.js'

const adminText = (length) => z.string().trim().max(length)
const validSourceUrl = (value) => {
  try { return ['http:', 'https:'].includes(new URL(String(value)).protocol) } catch { return false }
}
const adminMetadata = {
  sourceUrl: adminText(2000), licenseNote: adminText(500),
}
export const adminContent = {
  heritage: { table: 'heritage', required: 'name', fields: { name: adminText(100), description: adminText(500), content: adminText(100000), category: adminText(50), city: adminText(50), coverImage: adminText(2000), level: z.number().int().min(0).max(10), history: adminText(10000), features: z.array(adminText(200)).max(30), tags: z.array(adminText(30)).max(20), ...adminMetadata } },
  arts: { table: 'traditional_arts', required: 'name', fields: { name: adminText(100), description: adminText(500), content: adminText(100000), category: adminText(50), city: adminText(50), coverImage: adminText(2000), artForm: adminText(50), levelLabel: adminText(30), history: adminText(10000), features: z.array(adminText(200)).max(30), representatives: z.array(adminText(200)).max(30), ...adminMetadata } },
  celebrities: { table: 'celebrities', required: 'name', fields: { name: adminText(50), description: adminText(500), content: adminText(100000), city: adminText(50), dynasty: adminText(50), title: adminText(100), field: adminText(50), avatar: adminText(2000), achievements: z.array(adminText(200)).max(30), works: z.array(adminText(200)).max(30), birthYear: z.number().int(), deathYear: z.number().int(), ...adminMetadata } },
  news: { table: 'news', required: 'title', fields: { title: adminText(200), summary: adminText(500), content: adminText(100000), category: adminText(50), coverImage: adminText(2000), source: adminText(100), ...adminMetadata } },
  cities: { table: 'cities', required: 'name', fields: { name: adminText(50), code: adminText(20), description: adminText(500), coverImage: adminText(2000), sortOrder: z.number().int() } },
  categories: { table: 'categories', required: 'name', fields: { name: adminText(50), code: adminText(50), type: adminText(30), description: adminText(200), sortOrder: z.number().int() } },
  cityFeatures: { table: 'city_features', required: 'name', fields: { name: adminText(100), city: adminText(50), featureType: z.enum(['attraction', 'activity', 'food']), description: adminText(10000), imageUrl: adminText(2000), highlights: z.array(adminText(100)).max(20), level: adminText(50), tips: adminText(1000), crowd: adminText(100), season: adminText(100), history: adminText(10000), taste: adminText(200), restaurant: adminText(200), ...adminMetadata } },
}

const htmlOptions = {
  allowedTags: ['p', 'br', 'strong', 'em', 's', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre'],
  allowedAttributes: {},
}

export function cleanContent(value) {
  return sanitizeHtml(value || '', htmlOptions)
}

export const reportSchema = z.object({
  targetType: z.enum(['work', 'comment']),
  targetId: z.number().int().positive(),
  reason: z.string().trim().min(5).max(500),
})

export function editorialBody(config, input, create = false) {
  const body = z.strictObject(config.fields).partial().parse(input)
  if (!Object.keys(body).length) throw new AppError(400, '请填写内容')
  if (body.sourceUrl && !validSourceUrl(body.sourceUrl)) throw new AppError(400, '来源链接需为 HTTP 或 HTTPS 地址')
  const required = [config.required]
  if (config.table === 'categories') required.push('code', 'type')
  if (config.table === 'cities') required.push('code')
  if (config.table === 'city_features') required.push('city', 'featureType')
  if (required.some(key => (create || key in body) && !body[key])) throw new AppError(400, '请填写完整的必填项')
  if (body.content) body.content = cleanContent(body.content)
  return body
}

const publishMetadataTables = new Set(['heritage', 'traditional_arts', 'celebrities', 'news', 'city_features'])
export function requireEditor(profile) {
  if (!['admin', 'editor'].includes(profile.role)) throw new AppError(403, '没有编辑权限')
}
export function requireReviewer(profile) {
  if (!['admin', 'reviewer'].includes(profile.role)) throw new AppError(403, '没有审核权限')
}
function checkPublishMetadata(table, record) {
  if (publishMetadataTables.has(table) && (!validSourceUrl(record.source_url) || !String(record.license_note || '').trim())) {
    throw new AppError(400, '请填写有效的来源链接和授权说明')
  }
}

export const reviewActions = ['cancel_review', 'publish', 'withdraw', 'submit_review', 'request_changes']
export function transition(profile, config, record, body) {
  const { status, note } = z.object({ status: z.number().int().min(0).max(4), note: adminText(500).optional() }).parse(body)
  const values = { status }
  if (status === 3) {
    requireEditor(profile)
    if (![0, 2, 4].includes(record.status)) throw new AppError(409, '只有草稿或退回的内容可提交审核')
    checkPublishMetadata(config.table, record)
    Object.assign(values, { submitted_by: profile.id, review_message: null })
  } else if (status === 1 || status === 4) {
    requireReviewer(profile)
    if (record.status !== 3) throw new AppError(409, '内容尚未提交审核')
    if ([record.submitted_by, record.updated_by].includes(profile.id)) throw new AppError(403, '请由另一位审核人处理')
    if (status === 1) {
      checkPublishMetadata(config.table, record)
      if (publishMetadataTables.has(config.table)) values.verified_at = new Date().toISOString()
      if (config.table === 'news') values.publish_time = new Date().toISOString()
    } else if (!note) throw new AppError(400, '请填写退回原因')
    values.review_message = note || null
  } else if (status === 2) {
    requireReviewer(profile)
    if (record.status !== 1) throw new AppError(409, '只有已发布的内容可下架')
  } else {
    requireEditor(profile)
    if (record.status !== 3 || (record.submitted_by !== profile.id && profile.role !== 'admin')) throw new AppError(403, '只有提交者或管理员可以撤回送审')
    values.submitted_by = null
  }
  return values
}

export function statusFilter(c) {
  const status = c.req.query('status')
  if (status == null || status === '') return null
  if (!/^[0-4]$/.test(status)) throw new AppError(400, '内容状态无效')
  return Number(status)
}

export function roleChange(operator, id, input) {
  if (operator.role !== 'admin' || operator.id === id) throw new AppError(403, '不能调整此账号的权限')
  const roles = z.enum(['user', 'editor', 'reviewer'])
  const body = z.strictObject({ role: roles, expectedRole: roles }).parse(input)
  if (body.role === body.expectedRole) throw new AppError(400, '角色未改变')
  return body
}
