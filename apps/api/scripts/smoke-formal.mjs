import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const base = process.env.SMOKE_API_BASE_URL || 'http://localhost:8787/api'
const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('缺少服务端 Supabase 配置')
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const username = `smoke_${randomBytes(7).toString('hex')}`
const password = randomBytes(24).toString('base64url')
let profileId
let authUserId
let token
let imagePath
let workId
let newsId
let reviewerId
let aiImagePath
const reviewerName = `${username}_reviewer`
const results = []

async function request(path, method = 'GET', body, bearer = token, expected = 200) {
  const headers = bearer ? { Authorization: `Bearer ${bearer}` } : {}
  let payload = body
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const response = await fetch(`${base}${path}`, { method, headers, body: payload, signal: AbortSignal.timeout(20000) })
  const data = await response.json()
  if (response.status !== expected || data.code !== expected) throw new Error(`${method} ${path}: HTTP ${response.status}, ${data.message || '请求失败'}`)
  return data.data
}

try {
  const health = await request('/health', 'GET', undefined, null)
  if (!health.supabase) throw new Error('当前 API 未连接正式 Supabase')
  await request('/health/ready', 'GET', undefined, null)
  results.push('数据库就绪')
  await request('/auth/register', 'POST', { username, password, confirmPassword: password }, null)
  const profile = await admin.from('profiles').select('id,auth_user_id').eq('username', username).single()
  if (profile.error) throw profile.error
  profileId = profile.data.id
  authUserId = profile.data.auth_user_id
  results.push('注册')
  const login = await request('/auth/login', 'POST', { username, password }, null)
  token = login.token
  const me = await request('/auth/info')
  if (me.id !== profileId) throw new Error('登录用户与资料不一致')
  const refreshed = await request('/auth/refresh', 'POST', { refreshToken: login.refreshToken }, null)
  if (!refreshed.token || !refreshed.refreshToken) throw new Error('令牌刷新失败')
  token = refreshed.token
  results.push('登录及资料')

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==', 'base64')
  const form = new FormData()
  form.append('file', new Blob([png], { type: 'image/png' }), 'smoke.png')
  imagePath = (await request('/works/upload', 'POST', form)).path
  results.push('图片上传')
  workId = await request('/works', 'POST', { title: '接口验收作品', imagePath, isPublic: true })
  const detail = await request(`/works/detail/${workId}`, 'GET', undefined, null)
  if (detail.title !== '接口验收作品' || !detail.imageUrl) throw new Error('作品详情或图片链接异常')
  const signedImage = await fetch(detail.imageUrl, { signal: AbortSignal.timeout(20000) })
  if (!signedImage.ok || !signedImage.headers.get('content-type')?.includes('image/')) throw new Error('私有图片签名链接不可读')
  if (!(await request('/works/list', 'GET', undefined, null)).records.some((work) => work.id === workId)) throw new Error('公开图库缺少新作品')
  results.push('作品创建及公开详情')
  const like = await request(`/works/like/${workId}`, 'POST', {})
  if (!like.liked) throw new Error('作品点赞失败')
  const collected = await request('/collections/toggle', 'POST', { targetType: 'work', targetId: workId })
  if (!collected) throw new Error('作品收藏失败')
  const commentId = await request('/comments', 'POST', { targetType: 'work', targetId: workId, content: '正式接口验收评论' })
  if (!(await request(`/comments/list?targetType=work&targetId=${workId}`, 'GET', undefined, null)).records.some((comment) => comment.id === commentId)) throw new Error('评论列表缺少新评论')
  results.push('点赞、收藏及评论')
  await request('/works', 'PUT', { id: workId, isPublic: false })
  const privateResponse = await fetch(`${base}/works/detail/${workId}`, { signal: AbortSignal.timeout(20000) })
  if (privateResponse.status !== 404) throw new Error('私密作品被游客读取')
  if (!(await request(`/works/detail/${workId}`)).imageUrl) throw new Error('作者无法读取私密作品')
  await request('/works', 'PUT', { id: workId, isPublic: true })
  results.push('私密作品访问控制')
  await request('/works', 'PUT', { id: workId, title: '接口验收作品更新' })
  const updated = await request(`/works/detail/${workId}`, 'GET', undefined, null)
  if (updated.title !== '接口验收作品更新') throw new Error('作品编辑未生效')
  results.push('作品编辑')
  await request(`/works/${workId}`, 'DELETE')
  workId = null
  results.push('作品删除')

  const promoted = await admin.from('profiles').update({ role: 'editor' }).eq('id', profileId)
  if (promoted.error) throw promoted.error
  await request('/auth/register', 'POST', { username: reviewerName, password, confirmPassword: password }, null)
  const reviewer = await admin.from('profiles').update({ role: 'reviewer' }).eq('username', reviewerName).select('auth_user_id').single()
  if (reviewer.error) throw reviewer.error
  reviewerId = reviewer.data.auth_user_id
  const reviewerToken = (await request('/auth/login', 'POST', { username: reviewerName, password }, null)).token
  newsId = await request('/admin/content/news', 'POST', { title: '接口验收临时新闻', content: '<p>测试正文</p><script>alert(1)</script>' })
  const editorialPath = `/admin/content/news/${newsId}`
  await request(`${editorialPath}/status`, 'POST', { status: 3 }, token, 400)
  await request(editorialPath, 'PUT', { sourceUrl: 'https://example.com/cultural-source', licenseNote: '接口验收，测试后立即删除' })
  await request(editorialPath, 'PUT', { title: '审核人不能编辑' }, reviewerToken, 403)
  await request(`${editorialPath}/status`, 'POST', { status: 3 })
  await request(`${editorialPath}/status`, 'POST', { status: 1 }, token, 403)
  await request(`${editorialPath}/status`, 'POST', { status: 4, note: '核对资料' }, reviewerToken)
  await request(`${editorialPath}/status`, 'POST', { status: 3 })
  await request(`${editorialPath}/status`, 'POST', { status: 1 }, reviewerToken)
  const news = await request(`/news/detail/${newsId}`, 'GET', undefined, null)
  if (news.content.includes('<script') || !news.content.includes('测试正文')) throw new Error('新闻正文清洗异常')
  await request(`${editorialPath}/status`, 'POST', { status: 2 }, reviewerToken)
  results.push('独立审核、退回、发布、下架与来源校验')

  const exhibition = (await request('/works/list', 'GET', undefined, null)).records.find(item => item.title === '水乡一页')
  if (!exhibition) throw new Error('公开展品不存在')
  const creatorPath = `/creators/${exhibition.userId}`
  const creator = await request(creatorPath, 'GET', undefined, null)
  if (!creator.works.records.some(item => item.id === exhibition.id) || 'email' in creator || 'phone' in creator) throw new Error('公开创作者主页异常')
  await request(`${creatorPath}/follow`, 'PUT', {})
  await request(`${creatorPath}/follow`, 'PUT', {})
  if (!(await request(creatorPath)).isFollowing) throw new Error('关注没有保存')
  const following = await request('/creators/following')
  if (following.records.filter(item => item.creatorId === exhibition.userId).length !== 1) throw new Error('关注关系重复或缺失')
  await request(`${creatorPath}/follow`, 'DELETE')
  if ((await request(creatorPath)).isFollowing) throw new Error('取消关注未保存')
  results.push('创作者公开主页、关注和取消关注')

  aiImagePath = `${profileId}/smoke.png`
  const uploadAi = await admin.storage.from('ai-generations').upload(aiImagePath, png, { contentType: 'image/png' })
  if (uploadAi.error) throw uploadAi.error
  const aiRecord = await admin.rpc('reserve_ai_generation', { p_user_id: profileId, p_daily_limit: 5 })
  if (aiRecord.error) throw aiRecord.error
  const preparedAi = await admin.from('ai_generations').update({ status: 'succeeded', prompt: '接口验收创作记录', image_path: aiImagePath }).eq('id', aiRecord.data)
  if (preparedAi.error) throw preparedAi.error
  const historyEntry = (await request('/ai/design/history')).records.find(item => item.id === aiRecord.data)
  if (!historyEntry?.url || !(await fetch(historyEntry.url, { signal: AbortSignal.timeout(20000) })).ok) throw new Error('创作记录缺少可读取的图片')
  const imageLinkPath = `/ai/design/history/${aiRecord.data}/image`
  const renewed = await request(imageLinkPath)
  if (!renewed?.url || !(await fetch(renewed.url, { signal: AbortSignal.timeout(20000) })).ok) throw new Error('创作图片链接续签失败')
  if ((await request('/ai/design/history', 'GET', undefined, reviewerToken)).records.length !== 0) throw new Error('他人创作记录泄露')
  await request(imageLinkPath, 'GET', undefined, reviewerToken, 404)
  await request(`/ai/design/history/${aiRecord.data}`, 'DELETE', undefined, reviewerToken, 404)
  await request(`/ai/design/history/${aiRecord.data}`, 'DELETE')
  if ((await request('/ai/design/history')).records.length !== 0) throw new Error('创作记录未删除')
  results.push('云端创作记录及权限隔离（注入测试图片）')

  await request('/auth/recovery/code', 'POST', { password: 'incorrect' }, token, 403)
  const { code } = await request('/auth/recovery/code', 'POST', { password })
  const newPassword = randomBytes(24).toString('base64url')
  await request('/auth/recovery/reset', 'POST', { username: reviewerName, code, password: newPassword }, null, 400)
  await request('/auth/recovery/reset', 'POST', { username, code, password: newPassword }, null)
  await request('/auth/recovery/reset', 'POST', { username, code, password: newPassword }, null, 400)
  await request('/auth/login', 'POST', { username, password }, null, 401)
  await request('/auth/login', 'POST', { username, password: newPassword }, null)
  results.push('密码验证与一次性恢复码')
  console.log(JSON.stringify({ status: 'passed', checks: results }, null, 2))
} finally {
  if (newsId) {
    const logs = await admin.from('operation_logs').delete().eq('target_type', 'news').eq('target_id', newsId)
    if (logs.error) console.warn('测试新闻日志需在 SQL Editor 清理', newsId)
    const news = await admin.from('news').delete().eq('id', newsId)
    if (news.error) {
      const hidden = await admin.from('news').update({ deleted: true }).eq('id', newsId)
      if (hidden.error) console.warn('测试新闻需手动清理', newsId)
    }
  }
  if (workId) await admin.from('user_works').update({ deleted: true }).eq('id', workId)
  if (imagePath) await admin.storage.from('user-works').remove([imagePath])
  if (aiImagePath) await admin.storage.from('ai-generations').remove([aiImagePath])
  if (!authUserId) {
    const lookup = await admin.from('profiles').select('id,auth_user_id').eq('username', username).maybeSingle()
    profileId = lookup.data?.id
    authUserId = lookup.data?.auth_user_id
  }
  if (authUserId) {
    await admin.from('operation_logs').delete().eq('action', 'recover_password').eq('target_type', 'profile').eq('target_id', profileId)
    const removed = await admin.auth.admin.deleteUser(authUserId)
    if (removed.error) console.error('测试账号清理失败：', removed.error.message)
  }
  if (!reviewerId) {
    const lookup = await admin.from('profiles').select('auth_user_id').eq('username', reviewerName).maybeSingle()
    reviewerId = lookup.data?.auth_user_id
  }
  if (reviewerId) {
    const removed = await admin.auth.admin.deleteUser(reviewerId)
    if (removed.error) console.error('审核账号清理失败：', removed.error.message)
  }
  console.log(JSON.stringify({ cleanup: { account: Boolean(authUserId), image: Boolean(imagePath) } }))
}
