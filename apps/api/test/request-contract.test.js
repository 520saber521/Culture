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
