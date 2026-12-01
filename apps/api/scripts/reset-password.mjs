import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const username = String(process.argv[2] || '').trim()
if (!username) {
  console.error('用法：npm run reset-password -- <用户名>')
  process.exit(2)
}
const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('请先配置服务端 Supabase 环境变量')
  process.exit(2)
}

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const profile = await admin.from('profiles').select('id,auth_user_id,username').eq('username', username).eq('deleted', false).maybeSingle()
if (profile.error || !profile.data) {
  console.error(profile.error?.message || '用户不存在')
  process.exit(1)
}
const password = randomBytes(24).toString('base64url')
const result = await admin.auth.admin.updateUserById(profile.data.auth_user_id, { password })
if (result.error) {
  console.error(result.error.message)
  process.exit(1)
}
const log = await admin.from('operation_logs').insert({ action: 'reset_password', target_type: 'profile', target_id: profile.data.id })
if (log.error) console.warn('密码已重置，但操作日志写入失败：', log.error.message)
console.log(`已重置 ${profile.data.username} 的正式账号密码。`)
console.log(`一次性新密码：${password}`)
console.log('请通过可信渠道交付密码，并让用户登录后立即修改。既有访问令牌在到期前可能继续有效。')
