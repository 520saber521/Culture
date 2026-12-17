import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import formal from '../src/app.js'
import { createLocalApp } from '../src/local-app.js'

test('registration rejects malformed JSON and invalid password types in both modes', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cultural-contract-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const app of [createLocalApp(root), formal]) {
    for (const body of ['{', 'null', JSON.stringify({ username: 'contract', password: 12345678, confirmPassword: 12345678 })]) {
      const response = await app.request('/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body })
      assert.equal(response.status, 400)
      assert.equal((await response.json()).code, 400)
    }
  }
})

test('local artwork aliases share integer pagination defaults and limits', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cultural-contract-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const app = createLocalApp(root)
  for (const path of ['/api/arts/list', '/api/traditional-arts/list']) {
    const invalid = await app.request(`${path}?pageNum=Infinity&pageSize=1.5`)
    assert.equal(invalid.status, 200)
    assert.deepEqual((await invalid.json()).data, { records: [], total: 0, current: 1, size: 10, pages: 0 })
    const large = await app.request(`${path}?pageNum=2&pageSize=1000`)
    assert.deepEqual((await large.json()).data, { records: [], total: 0, current: 2, size: 100, pages: 0 })
  }
})

const catalogEnv = {
  SUPABASE_URL: 'https://catalog-fixture.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'fixture-public',
  SUPABASE_SECRET_KEY: 'fixture-secret',
  UPSTASH_REDIS_REST_URL: '',
}

test('formal search requests a stable second page with an exact total and no duplicate history', async t => {
  const paths = []
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input.url || input)
    paths.push(url.pathname)
    assert.equal(url.searchParams.get('offset'), '20')
    assert.equal(url.searchParams.get('limit'), '20')
    assert.equal(url.searchParams.get('type'), 'eq.heritage')
    assert.equal(url.searchParams.get('order'), 'view_count.desc,type.asc,id.asc')
    return Response.json([{ id: 21, title: '昆曲', type: 'heritage' }], { headers: { 'content-range': '20-20/21' } })
  })
  const res = await formal.request('/api/search?keyword=昆&searchType=heritage&pageNum=2&pageSize=20', {}, catalogEnv)
  const { data } = await res.json()
  assert.deepEqual(paths, ['/rest/v1/search_catalog'])
  assert.equal(data.total, 21)
  assert.equal(data.pages, 2)
  assert.equal(data.records[0].id, 21)
})

test('formal collections page only the signed-in profile’s visible targets and omit review notes', async t => {
  let query
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input.url || input)
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'fixture-user' })
    if (url.pathname === '/rest/v1/profiles') return Response.json({ id: 7, role: 'user', status: 1 })
    query = url
    return Response.json([{ record: { id: 31, name: '苏绣', review_message: 'internal' } }], {
      headers: { 'content-range': '0-0/1' },
    })
  })
  const res = await formal.request('/api/collections/heritage', { headers: { authorization: 'Bearer fixture' } }, catalogEnv)
  const { data } = await res.json()
  assert.equal(query.pathname, '/rest/v1/visible_collections')
  assert.equal(query.searchParams.get('user_id'), 'eq.7')
  assert.equal(query.searchParams.get('target_type'), 'eq.heritage')
  assert.equal(data.total, 1)
  assert.deepEqual(data.records, [{ id: 31, name: '苏绣' }])
})
