import test from 'node:test'
import assert from 'node:assert/strict'
import app, { cleanContent, workImagePath } from '../src/app.js'
import { usernameEmail } from '../src/lib.js'

test('health endpoint works without external services', async () => {
  const response = await app.request('/api/health')
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.code, 200)
  assert.equal(body.data.status, 'ok')
  assert.equal(typeof body.timestamp, 'number')
})

test('CORS preflight is handled', async () => {
  const response = await app.request('/api/health', {
    method: 'OPTIONS',
    headers: { Origin: 'http://localhost:3000' },
  })
  assert.equal(response.status, 204)
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:3000')
})

test('unknown route uses the legacy response envelope', async () => {
  const response = await app.request('/api/does-not-exist')
  const body = await response.json()
  assert.equal(response.status, 404)
  assert.equal(body.code, 404)
  assert.equal(body.data, null)
})

test('username mapping is deterministic and edge-runtime safe', async () => {
  const first = await usernameEmail('苏州用户')
  const second = await usernameEmail('苏州用户')
  assert.equal(first, second)
  assert.match(first, /^u-[a-f0-9]{48}@accounts\.cultural\.example$/)
})

test('work image upload and news editing require authentication', async () => {
  const upload = await app.request('/api/works/upload', { method: 'POST' })
  assert.equal(upload.status, 401)
  const edit = await app.request('/api/admin/news/1', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'test', content: '' }) })
  assert.equal(edit.status, 401)
})

test('published HTML strips executable markup and unsafe attributes', () => {
  const html = cleanContent('<h2 onclick="alert(1)">文化</h2><script>alert(1)</script><p><strong>正文</strong><img src=x onerror=alert(1)></p>')
  assert.equal(html, '<h2>文化</h2><p><strong>正文</strong></p>')
})

test('work image path accepts only platform storage objects', () => {
  assert.equal(workImagePath('42/abc-123.jpg'), '42/abc-123.jpg')
  assert.equal(workImagePath('https://example.supabase.co/storage/v1/object/public/user-works/42/abc-123.jpg'), '42/abc-123.jpg')
  assert.equal(workImagePath('https://attacker.example/image.jpg'), null)
  assert.equal(workImagePath('../other-user.jpg'), null)
})

test('content management requires a signed-in administrator', async () => {
  const list = await app.request('/api/admin/content/news')
  assert.equal(list.status, 401)
  const create = await app.request('/api/admin/content/news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: '草稿' }) })
  assert.equal(create.status, 401)
})

test('authentication attempts are throttled before reaching the identity provider', async () => {
  const headers = { 'Content-Type': 'application/json', 'x-real-ip': 'test-rate-limit-user' }
  let response
  for (let index = 0; index < 11; index++) {
    response = await app.request('/api/auth/login', { method: 'POST', headers, body: JSON.stringify({ username: 'testuser', password: 'secret123' }) })
  }
  assert.equal(response.status, 429)
})

test('formal auth failures do not leak internal upstream error details (SEC-02)', async (t) => {
  const cloudEnv = {
    SUPABASE_URL: 'https://sec02-fixture.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'fixture-pub',
    SUPABASE_SECRET_KEY: 'fixture-sec',
    UPSTASH_REDIS_REST_URL: '',
  }
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input.url || input)
    if (url.pathname === '/rest/v1/profiles') return new Response('null', { status: 200, headers: { 'content-type': 'application/json' } })
    if (url.pathname === '/auth/v1/admin/users') {
      return Response.json({ msg: 'duplicate key value violates unique constraint "users_email_partial_key"', code: 'unexpected_failure' }, { status: 422 })
    }
    throw new Error(`Unexpected upstream call: ${url.pathname}`)
  })
  const res = await app.request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-real-ip': 'sec02-test-ip' },
    body: JSON.stringify({ username: 'sec02user', password: 'password123', confirmPassword: 'password123' }),
  }, cloudEnv)
  const body = await res.json()
  assert.equal(res.status, 400)
  assert.doesNotMatch(body.message, /users_email_partial_key|constraint|duplicate key/i)
  assert.equal(body.message, '注册失败，请检查账号信息后重试')
})

test('formal work list uses batch createSignedUrls for multiple works and exposes aiGenerated flag (PERF-01 & R6)', async (t) => {
  const cloudEnv = {
    SUPABASE_URL: 'https://perf01-fixture.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'fixture-pub',
    SUPABASE_SECRET_KEY: 'fixture-sec',
    UPSTASH_REDIS_REST_URL: '',
  }
  let batchSignCalls = 0
  let singleSignCalls = 0
  t.mock.method(globalThis, 'fetch', async (input, init = {}) => {
    const url = new URL(input.url || input)
    if (url.pathname === '/rest/v1/user_works') {
      return Response.json([
        { id: 1, user_id: 10, title: '云锦海报', prompt: '画南京云锦海报', image_url: '10/a.png', is_public: 1, is_featured: 0, profiles: { nickname: '作者甲' } },
        { id: 2, user_id: 10, title: '园林摄影', prompt: null, image_url: '10/b.webp', is_public: 1, is_featured: 0, profiles: { nickname: '作者甲' } },
        { id: 3, user_id: 11, title: '苏绣插画', prompt: '苏绣兰花', image_url: '11/c.jpg', is_public: 1, is_featured: 0, profiles: { nickname: '作者乙' } },
      ], { headers: { 'content-range': '0-2/3' } })
    }
    if (url.pathname === '/storage/v1/object/sign/user-works' && init.method === 'POST') {
      batchSignCalls++
      const { paths } = JSON.parse(init.body)
      return Response.json(paths.map((path) => ({ path, signedURL: `/object/sign/user-works/${path}?token=batch` })))
    }
    if (url.pathname.startsWith('/storage/v1/object/sign/user-works/')) {
      singleSignCalls++
      return Response.json({ signedURL: `${url.pathname.slice('/storage/v1'.length)}?token=single` })
    }
    throw new Error(`Unexpected upstream call: ${url.pathname}`)
  })
  const res = await app.request('/api/works/list', {}, cloudEnv)
  const body = await res.json()
  assert.equal(res.status, 200, JSON.stringify(body))
  assert.equal(batchSignCalls, 1)
  assert.equal(singleSignCalls, 0)
  assert.equal(body.data.records.length, 3)
  assert.equal(body.data.records[0].aiGenerated, true)
  assert.equal(body.data.records[1].aiGenerated, false)
  assert.equal(body.data.records[2].aiGenerated, true)
  assert.match(body.data.records[0].imageUrl, /10\/a\.png\?token=batch/)
  assert.match(body.data.records[1].imageUrl, /10\/b\.webp\?token=batch/)
})
