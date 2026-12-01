import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createLocalApp } from '../src/local-app.js'

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXsQAAAAASUVORK5CYII='
const reference = `data:image/png;base64,${png}`
const imagePath = '/api/ai/image/generate'
const headers = { 'content-type': 'application/json' }
const env = {
  VOLCENGINE_API_KEY: 'test-ark-key',
  VOLCENGINE_AGENT_MODEL: 'test-planner',
  VOLCENGINE_MODEL: 'test-renderer',
}

test('the local atelier plans craft images and reference edits, and direct mode bypasses planning', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cultural-image-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const app = createLocalApp(root)
  const credentials = { username: 'artist', password: 'test-password' }
  const post = (path, body, authorization = {}) => app.request(path, {
    method: 'POST', headers: { ...headers, ...authorization }, body: JSON.stringify(body),
  }, env)
  assert.equal((await post('/api/auth/register', { ...credentials, confirmPassword: credentials.password })).status, 200)
  const login = await post('/api/auth/login', credentials)
  const auth = { authorization: `Bearer ${(await login.json()).data.token}` }
  const upstream = []
  let plan = { prompt: '将背景改为烟雨江南的淡青水墨。', composition: 'portrait' }
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const path = new URL(url).pathname
    const body = JSON.parse(init.body)
    upstream.push({ path, body })
    if (path.endsWith('/images/generations')) return Response.json({ data: [{ b64_json: png }] })
    if (path.endsWith('/chat/completions')) return Response.json({
      id: 'planning-response',
      model: 'test-planner',
      choices: [{
        index: 0,
        finish_reason: 'tool_calls',
        message: {
          role: 'assistant',
          content: null,
          tool_calls: [{
            id: 'image-tool-call',
            type: 'function',
            function: { name: 'generateImage', arguments: JSON.stringify(plan) },
          }],
        },
      }],
      usage: { prompt_tokens: 100, completion_tokens: 30, total_tokens: 130 },
    })
    throw new Error(`Unexpected upstream request to ${path}`)
  })

  const unauthenticated = await post(imagePath, { prompt: '画一幅江南插画', agent: true })
  assert.equal(unauthenticated.status, 401)
  assert.equal(upstream.length, 0)
  const invalidMode = await post(imagePath, { prompt: '画一幅江南插画', agent: 'true' }, auth)
  assert.equal(invalidMode.status, 400)
  assert.equal(upstream.length, 0)

  const edit = await post(imagePath, { prompt: '只把背景换成烟雨江南', image: reference, referenceSize: '2560x1440', agent: true }, auth)
  const editResult = await edit.json()
  assert.equal(edit.status, 200, JSON.stringify(editResult))
  assert.equal(editResult.data.url, reference)
  assert.equal(editResult.data.plan.size, '2560x1440')
  assert.match(editResult.data.plan.prompt, /保留其余主体、纹样、文字与构图/)
  assert.deepEqual(upstream.map(({ path }) => path), ['/api/v3/chat/completions', '/api/v3/images/generations'])
  assert.equal(upstream[0].body.model, 'test-planner')
  assert.equal(upstream[0].body.parallel_tool_calls, false)
  assert.deepEqual(upstream[0].body.thinking, { type: 'disabled' })
  assert.equal(upstream[0].body.tool_choice.function.name, 'generateImage')
  const editMessages = JSON.stringify(upstream[0].body.messages)
  assert.match(editMessages, /只把背景换成烟雨江南/)
  assert.match(editMessages, /尺寸 2560x1440/)
  assert.doesNotMatch(editMessages, /项目图鉴提供的工艺视觉参考/)
  assert.equal(JSON.stringify(upstream[0].body).includes(png), false)
  assert.equal(upstream[1].body.model, 'test-renderer')
  assert.equal(upstream[1].body.prompt, editResult.data.plan.prompt)
  assert.ok(upstream[1].body.prompt.endsWith(plan.prompt))
  assert.equal(upstream[1].body.image, reference)
  assert.equal(upstream[1].body.size, '2560x1440')

  const direct = await post(imagePath, { prompt: '画一幅方形苏绣插画' }, auth)
  assert.equal(direct.status, 200)
  assert.deepEqual((await direct.json()).data, { url: reference })
  assert.equal(upstream.length, 3)
  assert.equal(upstream[2].body.prompt, '画一幅方形苏绣插画')
  assert.equal(upstream[2].body.size, '2048x2048')
  assert.equal('image' in upstream[2].body, false)

  plan = { prompt: '以金线和丝线构成云锦重复纹样，在上方留出标题区域。', composition: 'portrait' }
  const poster = await post(imagePath, { prompt: '做一张南京云锦展览海报，标题是『锦上金陵』', agent: true }, auth)
  assert.equal(poster.status, 200)
  const posterMessages = JSON.stringify(upstream[3].body.messages)
  assert.match(posterMessages, /海报没有指定比例且没有参考图时优先用竖幅/)
  assert.match(posterMessages, /南京云锦：表现丝线与金线的经纬交织/)
  assert.doesNotMatch(posterMessages, /苏绣：表现/)
  assert.match(upstream[4].body.prompt, /标题逐字使用「锦上金陵」/)
  assert.equal(upstream[4].body.size, '1600x2560')
  assert.equal('image' in upstream[4].body, false)

  plan = { prompt: '以细密丝线描绘初春兰花。', composition: 'square' }
  const embroidery = await post(imagePath, { prompt: '画苏州刺绣风格的春兰，不添加标题「春兰」', agent: true }, auth)
  assert.equal(embroidery.status, 200)
  const embroideryMessages = JSON.stringify(upstream[5].body.messages)
  assert.match(embroideryMessages, /苏绣：表现顺着形体转折的细密丝线/)
  assert.doesNotMatch(embroideryMessages, /南京云锦：表现/)
  assert.equal(upstream[6].body.prompt, plan.prompt)

  plan = { prompt: '保留原画主体，裁成 9:16 竖幅。', composition: 'tall', changeAspectRatio: true }
  const reframe = await post(imagePath, { prompt: '把画幅改为 9:16', image: reference, referenceSize: '2560x1440', agent: true }, auth)
  assert.equal(reframe.status, 200)
  assert.equal(upstream[8].body.size, '1440x2560')

  plan.composition = 'unsupported'
  const invalidPlan = await post(imagePath, { prompt: '画一幅水墨兰花', agent: true }, auth)
  assert.equal(invalidPlan.status, 502)
  assert.equal(upstream.length, 10)
  assert.equal(upstream.at(-1).path, '/api/v3/chat/completions')
})
