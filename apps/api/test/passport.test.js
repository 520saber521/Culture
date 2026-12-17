import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import formal from '../src/app.js'
import { createLocalApp } from '../src/local-app.js'

const endpoint = '/api/passport/sync'
function post(path, data, token) {
  return [path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: JSON.stringify(data) }]
}

test('passport sync requires a session and merges by earliest timestamp per account across restarts', async t => {
  const root = mkdtempSync(join(tmpdir(), 'cultural-passport-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  let app = createLocalApp(root)
  for (const server of [formal, app]) assert.equal((await server.request(...post(endpoint, { marks: {} }))).status, 401)
  async function login(username) {
    const data = { username, password: 'test1234', confirmPassword: 'test1234' }
    await app.request(...post('/api/auth/register', data))
    return (await (await app.request(...post('/api/auth/login', data))).json()).data.token
  }
  const one = await login('reader1'), two = await login('reader2')
  const sync = async (token, marks, extra = {}) => (await app.request(...post(endpoint, { marks, ...extra }, token))).json()
  for (const invalid of [null, [], { 'visit:unknown': 123 }, { 'read:xuzhou-kunqu': 3 }, { 'create:suzhou': -1 }]) {
    assert.equal((await sync(one, invalid)).code, 400)
  }
  assert.equal((await sync(one, {}, { username: 'reader2' })).code, 409)
  await sync(one, { 'visit:suzhou': 54 }, { userId: 2 })
  await sync(one, { 'visit:suzhou': 34, 'read:suzhou-kunqu': 90 })
  await sync(one, { 'visit:suzhou': 130 })
  app = createLocalApp(root)
  assert.deepEqual((await sync(one, {})).data.marks, { 'visit:suzhou': 34, 'read:suzhou-kunqu': 90 })
  assert.deepEqual((await sync(two, {})).data.marks, {})
})

test('cloud passport uses authenticated ownership and keeps public IDs intact', async t => {
  const marks = { 'read:xuzhou-han-stone': 101 }
  let payload
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input.url || input)
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'auth-id' })
    if (url.pathname === '/rest/v1/profiles') return Response.json({ id: 77, status: 1, username: 'visitor' })
    assert.equal(url.pathname, '/rest/v1/rpc/merge_passport')
    payload = JSON.parse(init.body)
    return Response.json(marks)
  })
  const res = await formal.request(...post(endpoint, { marks, userId: 19 }, 'login'), {
    SUPABASE_URL: 'https://passport-fixture.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'public',
    SUPABASE_SECRET_KEY: 'secret', UPSTASH_REDIS_REST_URL: '',
  })
  assert.deepEqual(payload, { p_user_id: 77, p_marks: marks })
  assert.equal(res.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual((await res.json()).data.marks, marks)
})
