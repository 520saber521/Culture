import { randomBytes, scryptSync } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const username = String(process.argv[2] || '').trim()
if (!username) {
  console.error('用法：npm run reset-local-password -- <用户名>')
  process.exit(2)
}

const file = fileURLToPath(new URL('../.local-data/data.json', import.meta.url))
if (!existsSync(file)) {
  console.error('本地账号数据不存在')
  process.exit(1)
}
const db = JSON.parse(readFileSync(file, 'utf8'))
const user = db.users.find((item) => item.username.toLowerCase() === username.toLowerCase())
if (!user) {
  console.error('用户不存在')
  process.exit(1)
}

const password = randomBytes(18).toString('base64url')
user.salt = randomBytes(16).toString('hex')
user.passwordHash = scryptSync(password, user.salt, 64).toString('hex')
db.sessions = db.sessions.filter((session) => session.userId !== user.id)
const temp = `${file}.${process.pid}.tmp`
writeFileSync(temp, JSON.stringify(db, null, 2))
renameSync(temp, file)
console.log(`已重置 ${user.username} 的本地密码。请重启本地 API，使旧会话立即失效。`)
console.log(`一次性新密码：${password}`)
