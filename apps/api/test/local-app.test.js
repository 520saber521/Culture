import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createLocalApp } from '../src/local-app.js'

test('local registration, login and gallery survive a restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cultural-api-'))
  try {
    let app = createLocalApp(dir)
    const json = async (path, method, body, token) => {
      const res = await app.request(path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
      return { status: res.status, body: await res.json() }
    }
    const registered = await json('/api/auth/register', 'POST', { username: 'visitor', password: 'secret123', confirmPassword: 'secret123' })
    assert.equal(registered.status, 200)
    const logged = await json('/api/auth/login', 'POST', { username: 'visitor', password: 'secret123' })
    assert.equal(logged.status, 200)
    const token = logged.body.data.token
    const denied = await json('/api/admin/content/news', 'GET', null, token)
    assert.equal(denied.status, 403)
    const png = new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])
    const form = new FormData()
    form.append('file', new Blob([png], { type: 'image/png' }), 'work.png')
    const uploaded = await app.request('/api/works/upload', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form })
    assert.equal(uploaded.status, 200)
    const path = (await uploaded.json()).data.path
    const created = await json('/api/works', 'POST', { title: '园林', imagePath: path, isPublic: true }, token)
    assert.equal(created.status, 200)
    app = createLocalApp(dir)
    const works = await json('/api/works/list', 'GET')
    assert.equal(works.body.data.total, 1)
    assert.equal(works.body.data.records[0].title, '园林')
    const image = await app.request(works.body.data.records[0].imageUrl)
    assert.equal(image.status, 200)
    assert.equal(image.headers.get('content-type'), 'image/png')

    const file = join(dir, 'data.json')
    const db = JSON.parse(readFileSync(file, 'utf8'))
    db.users[0].role = 'admin'
    writeFileSync(file, JSON.stringify(db))
    app = createLocalApp(dir)
    const adminLogin = await json('/api/auth/login', 'POST', { username: 'visitor', password: 'secret123' })
    assert.equal(adminLogin.body.data.userInfo.role, 'admin')
    const createdNews = await json('/api/admin/content/news', 'POST', { title: '文化动态草稿' }, adminLogin.body.data.token)
    assert.equal(createdNews.status, 200)
    const edited = await json('/api/works', 'PUT', { id: created.body.data, title: '园林新作', isPublic: true }, adminLogin.body.data.token)
    assert.equal(edited.status, 200)
    assert.equal((await json('/api/works/list?keyword=新作', 'GET')).body.data.total, 1)
    const report = await json('/api/reports', 'POST', { targetType: 'work', targetId: created.body.data, reason: '测试举报原因' }, adminLogin.body.data.token)
    assert.equal(report.status, 200)
    const pending = await json('/api/admin/reports', 'GET', null, adminLogin.body.data.token)
    assert.equal(pending.body.data.total, 1)
    assert.equal((await json(`/api/admin/reports/${pending.body.data.records[0].id}/review`, 'POST', { action: 'hide' }, adminLogin.body.data.token)).status, 200)
    assert.equal((await json('/api/works/list', 'GET')).body.data.total, 0)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('local content, search and reports follow publication and ownership rules', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cultural-api-'))
  try {
    const app = createLocalApp(dir)
    for (const username of ['editor', 'reader']) {
      const res = await app.request('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'secret123', confirmPassword: 'secret123' }) })
      assert.equal(res.status, 200)
    }
    const file = join(dir, 'data.json')
    const db = JSON.parse(readFileSync(file, 'utf8'))
    db.users[0].role = 'admin'
    writeFileSync(file, JSON.stringify(db))
    const active = createLocalApp(dir)
    const req = async (path, method = 'GET', body, token) => {
      const res = await active.request(path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
      return { status: res.status, body: await res.json() }
    }
    const editor = (await req('/api/auth/login', 'POST', { username: 'editor', password: 'secret123' })).body.data.token
    const reader = (await req('/api/auth/login', 'POST', { username: 'reader', password: 'secret123' })).body.data.token
    assert.equal((await req('/api/admin/content/heritage', 'POST', { name: '苏州刺绣' }, reader)).status, 403)
    const draft = await req('/api/admin/content/heritage', 'POST', { name: '苏州刺绣', description: '江苏传统工艺' }, editor)
    assert.equal(draft.status, 200)
    const id = draft.body.data
    assert.equal((await req('/api/heritage/list')).body.data.total, 0)
    assert.equal((await req(`/api/admin/content/heritage/${id}/status`, 'POST', { status: 1 }, editor)).status, 400)
    assert.equal((await req(`/api/admin/content/heritage/${id}`, 'PUT', { sourceUrl: 'https://example.com/source', licenseNote: '已获授权' }, editor)).status, 200)
    assert.equal((await req(`/api/admin/content/heritage/${id}/status`, 'POST', { status: 1 }, editor)).status, 200)
    assert.equal((await req(`/api/admin/content/heritage/${id}`, 'PUT', { licenseNote: '' }, editor)).status, 400)
    assert.equal((await req('/api/heritage/list?keyword=刺绣')).body.data.total, 1)
    assert.equal((await req(`/api/heritage/detail/${id}`)).body.data.name, '苏州刺绣')
    const comment = await req('/api/comments', 'POST', { targetType: 'heritage', targetId: id, content: '很有代表性的工艺' }, reader)
    assert.equal(comment.status, 200)
    assert.equal((await req(`/api/comments/list?targetType=heritage&targetId=${id}`)).body.data.total, 1)
    assert.equal((await req(`/api/comments/like/${comment.body.data}`, 'POST', {}, reader)).body.data.liked, true)
    assert.equal((await req(`/api/comments/like/${comment.body.data}`, 'POST', {}, reader)).body.data.liked, false)
    assert.equal((await req(`/api/heritage/like/${id}`, 'POST', {}, reader)).body.data.liked, true)
    assert.equal((await req('/api/search?keyword=刺绣', 'GET', null, reader)).body.data.records[0].type, 'heritage')
    assert.deepEqual((await req('/api/search/history', 'GET', null, reader)).body.data, ['刺绣'])
    assert.equal((await req('/api/admin/metrics', 'GET', null, reader)).status, 403)
    assert.equal((await req('/api/admin/metrics', 'GET', null, editor)).body.data.last7Days.searchRequests, 1)
    assert.equal((await req(`/api/admin/content/heritage/${id}/status`, 'POST', { status: 2 }, editor)).status, 200)
    assert.equal((await req('/api/heritage/list')).body.data.total, 0)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
