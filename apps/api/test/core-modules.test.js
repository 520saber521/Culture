import test from 'node:test'
import assert from 'node:assert/strict'
import { Hono } from 'hono'
import {
  imageMemoryChangesSchema,
  imageMemorySchema,
  specifiedImageText,
  specifiedTitle,
  updateImageMemory,
} from '../src/image-agent-memory.js'
import { generationResponse } from '../src/generation-response.js'
import { cleanContent, editorialBody, roleChange, transition } from '../src/editorial.js'
import { AppError, camelize, pageParams, snakeObject } from '../src/lib.js'

test('image-agent-memory parses explicit quoted titles and enforces strict schemas', () => {
  const texts = specifiedImageText('主标题是「锦上金陵」，副标题写成“南京云锦”')
  assert.equal(texts.length, 2)
  assert.equal(specifiedTitle(texts), '锦上金陵')

  const valid = imageMemorySchema.safeParse({
    subject: '云锦辟邪纹',
    style: '新中式设色插画',
    title: '锦上金陵',
    elementIds: ['nanjing-cloud-brocade'],
  })
  assert.equal(valid.success, true)

  const extraKey = imageMemoryChangesSchema.safeParse({ elementIds: ['evil'] })
  assert.equal(extraKey.success, false)

  const merged = updateImageMemory(
    { subject: '旧主体', title: '旧标题', preserve: '留白' },
    { subject: '新主体', title: null },
    [],
    ['suzhou-embroidery'],
  )
  assert.deepEqual(merged, {
    subject: '新主体',
    preserve: '留白',
    elementIds: ['suzhou-embroidery'],
  })
})

test('generationResponse streams NDJSON stages and falls back cleanly for plain JSON clients', async () => {
  const app = new Hono()
  app.post('/gen', (c) => generationResponse(c, async (onStage) => {
    onStage('planning')
    onStage('rendering')
    return { url: 'data:image/png;base64,abc', aiGenerated: true }
  }))
  app.post('/gen-err', (c) => generationResponse(c, async () => {
    throw new AppError(422, '请明确要修改的局部对象')
  }))

  const jsonRes = await app.request('/gen', { method: 'POST' })
  assert.equal(jsonRes.status, 200)
  const jsonBody = await jsonRes.json()
  assert.equal(jsonBody.code, 200)
  assert.equal(jsonBody.data.aiGenerated, true)

  const streamRes = await app.request('/gen', {
    method: 'POST',
    headers: { Accept: 'application/x-ndjson' },
  })
  assert.equal(streamRes.status, 200)
  assert.match(streamRes.headers.get('content-type'), /application\/x-ndjson/)
  const lines = (await streamRes.text()).trim().split('\n').map(line => JSON.parse(line))
  assert.deepEqual(lines.map(l => l.type), ['stage', 'stage', 'result'])
  assert.equal(lines[0].stage, 'planning')
  assert.equal(lines[1].stage, 'rendering')
  assert.equal(lines[2].data.aiGenerated, true)

  const errRes = await app.request('/gen-err', {
    method: 'POST',
    headers: { Accept: 'application/x-ndjson' },
  })
  const errEvents = (await errRes.text()).trim().split('\n').map(line => JSON.parse(line))
  assert.equal(errEvents[0].type, 'error')
  assert.equal(errEvents[0].code, 422)
  assert.equal(errEvents[0].message, '请明确要修改的局部对象')
})

test('editorial guards block self-review, missing provenance, and admin role elevation', () => {
  const cleaned = cleanContent('<p>江苏文化</p><iframe src="https://evil.test"></iframe><a href="javascript:alert(1)">x</a>')
  assert.equal(cleaned, '<p>江苏文化</p>x')

  assert.throws(
    () => editorialBody({ table: 'news', required: 'title', fields: { title: imageMemorySchema.shape.title, sourceUrl: imageMemorySchema.shape.subject } }, { title: '测试', sourceUrl: 'javascript:alert(1)' }, true),
    (err) => err instanceof AppError && err.status === 400,
  )

  const newsConfig = { table: 'news' }
  assert.throws(
    () => transition({ id: 7, role: 'admin' }, newsConfig, { status: 3, submitted_by: 7, source_url: 'https://example.com', license_note: 'CC BY' }, { status: 1 }),
    (err) => err instanceof AppError && err.status === 403,
  )

  assert.throws(
    () => roleChange({ id: 1, role: 'admin' }, 2, { expectedRole: 'user', role: 'admin' }),
    /Invalid/i,
  )
  assert.deepEqual(
    roleChange({ id: 1, role: 'admin' }, 2, { expectedRole: 'user', role: 'reviewer' }),
    { expectedRole: 'user', role: 'reviewer' },
  )
})

test('lib helpers normalize camel/snake keys and guard pagination integers', () => {
  assert.deepEqual(camelize({ user_id: 1, nested_item: { like_count: 5 } }), { userId: 1, nestedItem: { likeCount: 5 } })
  assert.deepEqual(
    snakeObject({ userId: 1, isPublic: 1, role: 'admin' }, ['user_id', 'is_public']),
    { user_id: 1, is_public: 1 },
  )
  const fakeContext = (query) => ({ req: { query: (k) => query[k] } })
  assert.deepEqual(pageParams(fakeContext({ pageNum: 'Infinity', pageSize: '500' })), { pageNum: 1, pageSize: 100, from: 0, to: 99 })
  assert.deepEqual(pageParams(fakeContext({ pageNum: '3', pageSize: '20' })), { pageNum: 3, pageSize: 20, from: 40, to: 59 })
})
