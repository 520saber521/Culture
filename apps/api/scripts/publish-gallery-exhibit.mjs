import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { getAdmin, usernameEmail, assertDb } from '../src/lib.js'

const admin = getAdmin()
const username = 'cultural_exhibition'
const nickname = '江苏文创展陈'
const title = '水乡一页'
const image = await readFile(new URL('../../web/public/images/culture/water-town-cover.webp', import.meta.url))
const existing = assertDb(await admin.from('profiles').select('id,role').eq('username', username).maybeSingle())
if (existing && existing.role !== 'exhibition') throw new Error('展陈账号名称已被占用')

let profileId = existing?.id
if (!profileId) {
  const auth = assertDb(await admin.auth.admin.createUser({
    email: await usernameEmail(username), password: randomBytes(32).toString('hex'), email_confirm: true,
  }))
  const profile = await admin.from('profiles').insert({
    auth_user_id: auth.user.id, username, nickname, role: 'exhibition', bio: '江苏文创发布的平台主题插画。',
  }).select('id').single()
  if (profile.error) {
    await admin.auth.admin.deleteUser(auth.user.id)
    throw profile.error
  }
  profileId = profile.data.id
}

const path = `${profileId}/368b6c1b-e043-4fa0-aab6-3f4167b1cc04.webp`
const previous = assertDb(await admin.from('user_works').select('id,status,is_public,deleted').eq('image_url', path).maybeSingle())
if (previous) {
  console.log({ id: previous.id, status: previous.status, public: previous.is_public === 1 && !previous.deleted })
} else {
  const bucket = admin.storage.from('user-works')
  assertDb(await bucket.upload(path, image, { contentType: 'image/webp', upsert: true }))
  const record = await admin.from('user_works').insert({
    user_id: profileId, title, image_url: path, category: 'art', is_public: 1, status: 1,
    description: '江苏文创平台主题插画。画面用生成式工具创作，呈现想象中的水乡石桥、乌篷船与沿河民居。',
    tags: ['平台展品', '水乡', 'AI 插画'],
  }).select('id').single()
  if (record.error) throw record.error
  console.log({ id: record.data.id, title, public: true })
}
