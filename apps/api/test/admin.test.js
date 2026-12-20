import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createLocalApp } from '../src/local-app.js'
import formal from '../src/app.js'

function request(role, path, method = 'GET', body) {
  return ['/api/' + path, {
    method, headers: { authorization: 'Bearer ' + role, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  }]
}

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'admin-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  createLocalApp(dir)
  const file = join(dir, 'data.json')
  const db = JSON.parse(readFileSync(file, 'utf8'))
  db.users = ['admin', 'editor', 'reviewer', 'user', 'exhibition'].map((role, i) => ({
    id: i+1, role, username: role, nickname: role, email: 'private@example.com', passwordHash: 'private',
  }))
  db.sessions = db.users.map(user => ({ token: user.role, userId: user.id }))
  db.news = [{ id: 1, title: '测试新闻', status: 1 }]
  db.comments = [{ id: 5, targetType: 'news', targetId: 1, content: '待核实的留言', userId: 2 }]
  writeFileSync(file, JSON.stringify(db))
  const app = createLocalApp(dir)
  return {
    send: async (...args) => {
      const res = await app.request(...request(...args))
      return { status: res.status, ...(await res.json()) }
    },
    read: () => JSON.parse(readFileSync(file, 'utf8')),
  }
}

test('account list and role changes are restricted, versioned by role and applied to existing sessions', async t => {
  const { send, read } = fixture(t)
  const route = 'admin/users/4/role'
  const grant = { expectedRole: 'user', role: 'editor' }
  const list = await send('admin','admin/users?username=user')
  assert.deepEqual(list.data.records, [{ id: 4, username: 'user', nickname: 'user', role: 'user', status: 1 }])
  assert.equal((await send('admin','admin/users')).data.total, 4)
  for (const role of ['user','editor','reviewer']) {
    assert.equal((await send(role,'admin/users')).status, 403)
    assert.equal((await send(role,route,'PUT',grant)).status, 403)
  }
  assert.equal((await send('admin','admin/users/1/role','PUT',grant)).status, 403)
  assert.equal((await send('admin','admin/users/5/role','PUT',grant)).status, 409)
  assert.equal((await send('admin',route,'PUT',{ ...grant, role:'admin' })).status, 400)
  assert.equal((await send('admin',route,'PUT',grant)).status, 200)
  assert.equal((await send('admin',route,'PUT',grant)).status, 409)
  assert.equal((await send('user','admin/content/arts')).status, 200)
  assert.equal((await send('user','admin/reports')).status, 403)
  assert.deepEqual(read().operationLogs.map(row => row.action), ['role_user_editor'])
})

test('hidden comments stay in storage but cannot be read, liked or reported again', async t => {
  const { send, read } = fixture(t)
  const body = { targetType:'comment', targetId:5, reason:'请核实评论内容' }
  await send('user','reports','POST',body)
  await send('admin','reports','POST',body)
  const path = 'admin/reports/1/'
  assert.equal((await send('editor',path+'target')).status, 403)
  assert.deepEqual((await send('reviewer',path+'target')).data, { content:'待核实的留言' })
  assert.equal((await send('reviewer',path+'review','POST',{ action:'hide' })).status, 200)
  assert.notEqual((await send('admin',path+'review','POST',{ action:'dismiss' })).status, 200)
  assert.equal((await send('reviewer','admin/reports/2/target')).data, null)
  assert.equal((await send('user','comments/list?targetType=news&targetId=1')).data.total, 0)
  assert.equal((await send('user','comments/like/5','POST',{})).status, 404)
  assert.equal((await send('user','reports','POST',body)).status, 404)
  assert.equal(read().comments[0].status, 2)
  assert.equal(read().operationLogs.length, 1)
})

test('formal role and report actions send only the authenticated actor to the database', async t => {
  const env = { SUPABASE_URL: 'https://admin-test.supabase.co', SUPABASE_SECRET_KEY: 'stub',
    SUPABASE_PUBLISHABLE_KEY: 'stub', UPSTASH_REDIS_REST_URL: '' }
  const calls = []
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input.url || input)
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'auth-identity' })
    if (url.pathname === '/rest/v1/profiles') return Response.json({ id: 11, status: 1, role: 'admin' })
    calls.push([url.pathname, JSON.parse(init.body)])
    return Response.json(calls.length === 1)
  })
  const grant = { role:'editor', expectedRole:'user' }
  const changed = await formal.request(...request('admin','admin/users/6/role','PUT',grant), env)
  assert.equal(changed.status, 200)
  assert.equal(changed.headers.get('cache-control'), 'private, no-store')
  const conflict = await formal.request(...request('admin','admin/reports/3/review','POST',{ action:'hide', actorId:42 }), env)
  assert.equal(conflict.status, 409)
  assert.deepEqual(calls, [
    ['/rest/v1/rpc/change_staff_role', { p_actor:11, p_target:6, p_expected:'user', p_role:'editor' }],
    ['/rest/v1/rpc/review_content_report', { p_actor:11, p_report:3, p_action:'hide' }],
  ])
})
