import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import formalApp from '../src/app.js'
import { createLocalApp } from '../src/local-app.js'
import {
  culturalKnowledge, knowledgeChecks, knowledgeFor, knowledgeInstructions, selectKnowledge, specifiedPalette, strictPaletteRequirements,
} from '../src/cultural-knowledge.js'
import { carrierLayouts } from '../src/carrier-layouts.js'
import { imageReviewStats, imageUsageStats } from '../src/image-review-stats.js'
import { cities } from '../../web/src/data/atlas/content.js'
import { carrierLabelMap, culturalElementLibrary } from '../../web/src/data/creativeWorkbench.js'

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXsQAAAAASUVORK5CYII='
const reference = `data:image/png;base64,${png}`
const imagePath = '/api/ai/image/generate'
const headers = { 'content-type': 'application/json' }
const env = {
  VOLCENGINE_API_KEY: 'test-ark-key',
  VOLCENGINE_AGENT_MODEL: 'test-planner',
  VOLCENGINE_MODEL: 'test-renderer',
  // Review has dedicated tests; elsewhere it would add an extra planner call to every agent render.
  VOLCENGINE_AGENT_REVIEW: 'off',
}

async function imageFixture(t, environment = { VOLCENGINE_AGENT_REFERENCE_INPUT: 'text' }) {
  const root = mkdtempSync(join(tmpdir(), 'cultural-image-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const app = createLocalApp(root)
  const credentials = { username: 'artist', password: 'test-password' }
  const post = (path, body, authorization = {}) => app.request(path, {
    method: 'POST', headers: { ...headers, ...authorization }, body: JSON.stringify(body),
  }, { ...env, ...environment })
  const get = (path, authorization = {}) => app.request(path, {
    method: 'GET', headers: { ...authorization },
  }, { ...env, ...environment })
  assert.equal((await post('/api/auth/register', { ...credentials, confirmPassword: credentials.password })).status, 200)
  const login = await post('/api/auth/login', credentials)
  const auth = { authorization: `Bearer ${(await login.json()).data.token}` }
  const upstream = []
  const mock = { plan: null, toolName: 'generateImage', renderStatus: 200, queue: [] }
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { hostname, pathname: path } = new URL(url)
    assert.equal(hostname, 'ark.cn-beijing.volces.com')
    const body = JSON.parse(init.body)
    upstream.push({ path, body })
    if (path.endsWith('/images/generations')) {
      return Response.json({ data: [{ b64_json: png }] }, { status: mock.renderStatus })
    }
    if (path.endsWith('/chat/completions')) {
      const next = mock.queue.shift() ?? { toolName: mock.toolName, plan: mock.plan }
      if (next.status && next.status >= 400) {
        return Response.json({ error: { message: 'upstream unavailable' } }, { status: next.status })
      }
      return Response.json({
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
            function: { name: next.toolName, arguments: JSON.stringify(next.plan) },
          }],
        },
      }],
      usage: { prompt_tokens: 100, completion_tokens: 30, total_tokens: 130 },
    })
    }
    throw new Error(`Unexpected upstream request to ${path}`)
  })

  return { post, get, auth, mock, upstream }
}

test('the local atelier plans craft images and reference edits, and direct mode bypasses planning', async (t) => {
  const { post, auth, mock, upstream } = await imageFixture(t)
  const unauthenticated = await post(imagePath, { prompt: '画一幅江南插画', agent: true })
  assert.equal(unauthenticated.status, 401)
  assert.equal(upstream.length, 0)
  const invalidMode = await post(imagePath, { prompt: '画一幅江南插画', agent: 'true' }, auth)
  assert.equal(invalidMode.status, 400)
  assert.equal(upstream.length, 0)

  mock.plan = { prompt: '将背景改为烟雨江南的淡青水墨。', composition: 'portrait' }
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
  assert.ok(upstream[1].body.prompt.endsWith(mock.plan.prompt))
  assert.equal(upstream[1].body.image, reference)
  assert.equal(upstream[1].body.size, '2560x1440')

  const direct = await post(imagePath, { prompt: '画一幅方形苏绣插画' }, auth)
  assert.equal(direct.status, 200)
  const directData = (await direct.json()).data
  assert.equal(directData.url, reference)
  assert.equal(directData.aiGenerated, true)
  assert.equal(directData.plan, undefined)
  assert.equal(directData.usage.renderCalls, 1)
  assert.equal(directData.usage.plannerCalls, 0)
  assert.equal(directData.usage.watermark, false)
  assert.ok(directData.usage.estimatedCostCny > 0)
  assert.equal(upstream.length, 3)
  assert.equal(upstream[2].body.prompt, '画一幅方形苏绣插画')
  assert.equal(upstream[2].body.size, '2048x2048')
  assert.equal('image' in upstream[2].body, false)

  mock.plan = { prompt: '以金线和丝线构成云锦重复纹样，在上方留出标题区域。', composition: 'portrait' }
  const poster = await post(imagePath, { prompt: '做一张南京云锦展览海报，标题是『锦上金陵』', agent: true }, auth)
  assert.equal(poster.status, 200)
  const posterMessages = JSON.stringify(upstream[3].body.messages)
  assert.match(posterMessages, /海报没有指定比例且没有参考图时优先用竖幅/)
  assert.match(posterMessages, /南京云锦：表现丝线与金线的经纬交织/)
  assert.doesNotMatch(posterMessages, /苏绣：表现/)
  assert.match(upstream[4].body.prompt, /标题逐字使用「锦上金陵」/)
  assert.equal(upstream[4].body.size, '1600x2560')
  assert.equal('image' in upstream[4].body, false)

  mock.plan = { prompt: '以细密丝线描绘初春兰花。', composition: 'square' }
  const embroidery = await post(imagePath, { prompt: '画苏州刺绣风格的春兰，不添加标题「春兰」', agent: true }, auth)
  assert.equal(embroidery.status, 200)
  const embroideryMessages = JSON.stringify(upstream[5].body.messages)
  assert.match(embroideryMessages, /苏绣：表现顺着形体转折的细密丝线/)
  assert.doesNotMatch(embroideryMessages, /南京云锦：表现/)
  assert.equal(upstream[6].body.prompt, mock.plan.prompt)

  mock.plan = { prompt: '保留原画主体，裁成 9:16 竖幅。', composition: 'tall', changeAspectRatio: true }
  const reframe = await post(imagePath, { prompt: '把画幅改为 9:16', image: reference, referenceSize: '2560x1440', agent: true }, auth)
  assert.equal(reframe.status, 200)
  assert.equal(upstream[8].body.size, '1440x2560')

  mock.plan.composition = 'unsupported'
  const invalidPlan = await post(imagePath, { prompt: '画一幅水墨兰花', agent: true }, auth)
  assert.equal(invalidPlan.status, 502)
  assert.equal(upstream.length, 10)
  assert.equal(upstream.at(-1).path, '/api/v3/chat/completions')
})

test('the image agent carries, updates and clears memory without leaking to a new draft', async (t) => {
  const { post, auth, mock, upstream } = await imageFixture(t)
  const run = (prompt, options = {}) => post(imagePath, { prompt, agent: true, ...options }, auth)
  mock.plan = {
    prompt: '竖幅展览海报，展示织物。',
    composition: 'portrait',
    memoryChanges: { subject: '南京云锦', style: '纸本展览海报', preserve: '保留金线纹样' },
  }
  const first = await run('做南京云锦的纸本展览海报，标题是『锦上金陵』，保留金线纹样')
  assert.equal(first.status, 200)
  const { memory } = (await first.json()).data.plan
  assert.deepEqual(memory, {
    subject: '南京云锦',
    style: '纸本展览海报',
    preserve: '保留金线纹样',
    title: '锦上金陵',
    elementIds: ['nanjing-cloud-brocade'],
  })

  mock.plan = { prompt: '只将背景调成宣纸白。', composition: 'portrait' }
  const edit = await run('只把背景调成宣纸白', { image: reference, memory })
  assert.equal(edit.status, 200)
  const editPlan = (await edit.json()).data.plan
  assert.deepEqual(editPlan.memory, memory)
  const editContext = upstream[2].body.messages.find(({ role }) => role === 'user').content
  const memoryLine = editContext.split('\n').find(line => line.startsWith('画稿记忆：'))
  // Remembered element ids drive craft guidance but stay hidden from the planner.
  const { elementIds: _ids, ...plannerMemory } = memory
  assert.deepEqual(JSON.parse(memoryLine.slice('画稿记忆：'.length)), plannerMemory)
  assert.match(JSON.stringify(upstream[2].body.messages), /南京云锦：表现丝线与金线的经纬交织/)
  assert.match(upstream[3].body.prompt, /标题逐字使用「锦上金陵」/)
  assert.match(upstream[3].body.prompt, /保留要求：保留金线纹样/)

  mock.plan = {
    prompt: '改成当代展览风格，并更改标题。',
    composition: 'portrait',
    memoryChanges: { title: '模型改写的标题', style: '当代展览风格' },
  }
  const titleEdit = await run('改用当代展览风格，标题改成『锦色金陵』', { image: reference, memory: editPlan.memory })
  assert.equal(titleEdit.status, 200)
  const changed = (await titleEdit.json()).data.plan.memory
  assert.deepEqual(changed, { ...memory, title: '锦色金陵', style: '当代展览风格' })
  assert.match(upstream[5].body.prompt, /标题逐字使用「锦色金陵」/)
  assert.doesNotMatch(upstream[5].body.prompt, /锦上金陵|模型改写的标题/)

  mock.plan = { prompt: '其余画面保持原样。', composition: 'portrait', memoryChanges: { title: null } }
  const clear = await run('去掉主标题', { image: reference, memory: changed })
  assert.equal(clear.status, 200)
  const cleared = (await clear.json()).data.plan.memory
  assert.equal(cleared.title, undefined)
  assert.equal(cleared.preserve, memory.preserve)
  assert.match(upstream[7].body.prompt, /移除画面主标题/)
  assert.doesNotMatch(upstream[7].body.prompt, /锦色金陵/)

  mock.plan = { prompt: '绘一幅兰花刺绣。', composition: 'square' }
  const fresh = await run('画一张苏绣兰花', { memory: changed })
  assert.equal(fresh.status, 200)
  assert.deepEqual((await fresh.json()).data.plan.memory, { elementIds: ['suzhou-embroidery'] })
  assert.doesNotMatch(JSON.stringify(upstream[8].body.messages), /锦色金陵|保留金线纹样/)

  const invalid = await run('改背景', { image: reference, memory: { title: ['锦上金陵'] } })
  assert.equal(invalid.status, 400)
  assert.equal(upstream.length, 10)
})

test('failed renders do not return updated memory and legacy references pass their previous instruction', async (t) => {
  const { post, auth, mock, upstream } = await imageFixture(t)
  mock.plan = {
    prompt: '将旧画改成海报。',
    composition: 'portrait',
    memoryChanges: { subject: '南京云锦' },
  }
  mock.renderStatus = 502
  const result = await post(imagePath, {
    prompt: '用上一张做海报', agent: true, image: reference, previousInstruction: '画立体的南京云锦',
  }, auth)
  assert.equal(result.status, 502)
  assert.equal((await result.json()).data, null)
  assert.match(JSON.stringify(upstream[0].body.messages), /上一轮用户指令：画立体的南京云锦/)
})

test('the vision planner localizes the edit and sends its scope to Seedream', async (t) => {
  const { post, auth, mock, upstream } = await imageFixture(t, {})
  const editScope = {
    target: '主画面后方的深红色背景',
    change: '换成宣纸白，保留原背景范围',
    preserve: '上方金色标题、中央云锦和下方留白',
  }
  mock.plan = { prompt: '把背景换成宣纸白。', composition: 'square', editScope }
  const result = await post(imagePath, {
    agent: true,
    prompt: '只把背景改成宣纸白',
    image: reference,
    referenceSize: '1600x2560',
    memory: { title: '锦上金陵' },
  }, auth)
  const payload = await result.json()
  assert.equal(result.status, 200, JSON.stringify(payload))
  const [planner, renderer] = upstream
  assert.equal(planner.body.tool_choice, 'required')
  assert.deepEqual(planner.body.tools.map(({ function: fn }) => fn.name), ['generateImage', 'clarifyEdit'])
  const userContent = planner.body.messages.find(({ role }) => role === 'user').content
  assert.deepEqual(userContent.find(({ type }) => type === 'image_url').image_url, { url: reference })
  assert.match(userContent.find(({ type }) => type === 'text').text, /锦上金陵/)
  assert.equal(renderer.body.image, reference)
  assert.equal(renderer.body.size, '1600x2560')
  assert.match(renderer.body.prompt, /编辑目标：主画面后方的深红色背景/)
  assert.match(renderer.body.prompt, /原图中保留：上方金色标题、中央云锦和下方留白/)
  assert.match(renderer.body.prompt, /标题逐字使用「锦上金陵」/)
  assert.deepEqual(payload.data.plan.editScope, editScope)
})

test('an ambiguous edit asks for a target and never reaches Seedream', async (t) => {
  const { post, auth, mock, upstream } = await imageFixture(t, {})
  const image = 'https://images.example.test/object/sign/poster.png?token=example'
  mock.toolName = 'clarifyEdit'
  mock.plan = { question: '想改上方标题旁边的纹样，还是右下角的纹样？' }
  const result = await post(imagePath, { agent: true, prompt: '把那个纹样变浅', image }, auth)
  assert.equal(result.status, 422)
  assert.equal((await result.json()).message, mock.plan.question)
  assert.deepEqual(upstream.map(({ path }) => path), ['/api/v3/chat/completions'])
  const content = upstream[0].body.messages.find(({ role }) => role === 'user').content
  assert.deepEqual(content.find(({ type }) => type === 'image_url').image_url, { url: image })

  mock.toolName = 'generateImage'
  mock.plan = { prompt: '调整纹样颜色。', composition: 'square' }
  const missingScope = await post(imagePath, { agent: true, prompt: '让右下角纹样浅一点', image }, auth)
  assert.equal(missingScope.status, 502)
  assert.deepEqual(upstream.map(({ path }) => path), ['/api/v3/chat/completions', '/api/v3/chat/completions'])
})

test('cloud clarification releases the reservation and omits the attempt from image history', async (t) => {
  let generation = { id: 23, user_id: 7, status: 'pending', prompt: null }
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input)
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'mock-artist' })
    if (url.pathname === '/rest/v1/profiles') return Response.json({ id: 7, status: 1, role: 'user' })
    if (url.pathname === '/rest/v1/rpc/reserve_ai_generation') return Response.json(generation.id)
    if (url.pathname === '/rest/v1/ai_generations' && init.method === 'PATCH') {
      assert.equal(url.searchParams.get('id'), 'eq.23')
      assert.equal(url.searchParams.get('user_id'), 'eq.7')
      generation = { ...generation, ...JSON.parse(init.body) }
      return new Response(null, { status: 204 })
    }
    if (url.pathname === '/rest/v1/ai_generations' && init.method === 'GET') {
      assert.equal(url.searchParams.get('prompt'), 'not.is.null')
      return Response.json(generation.prompt === null ? [] : [generation])
    }
    if (url.pathname === '/api/v3/chat/completions') return Response.json({
      id: 'clarification-result',
      model: 'test-planner',
      choices: [{
        index: 0,
        finish_reason: 'tool_calls',
        message: {
          role: 'assistant',
          content: null,
          tool_calls: [{
            id: 'clarification',
            type: 'function',
            function: { name: 'clarifyEdit', arguments: JSON.stringify({ question: '想改哪一处纹样？' }) },
          }],
        },
      }],
    })
    throw new Error(`Unexpected upstream request to ${url.pathname}`)
  })
  const cloudEnv = {
    ...env,
    SUPABASE_URL: 'https://cultural-fixture.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'fixture-public',
    SUPABASE_SECRET_KEY: 'fixture-secret',
    UPSTASH_REDIS_REST_URL: '',
    VOLCENGINE_AGENT_REFERENCE_INPUT: 'vision',
  }
  const authorized = { ...headers, authorization: 'Bearer fixture-token' }
  const response = await formalApp.request(imagePath, {
    method: 'POST',
    headers: authorized,
    body: JSON.stringify({ agent: true, prompt: '把那个纹样变浅', image: reference }),
  }, cloudEnv)
  const question = await response.json()
  assert.equal(response.status, 422, JSON.stringify(question))
  assert.equal(question.message, '想改哪一处纹样？')
  assert.equal(generation.status, 'failed')
  assert.equal(generation.prompt, null)
  const history = await formalApp.request('/api/ai/design/history', { headers: authorized }, cloudEnv)
  assert.deepEqual((await history.json()).data.records, [])
})

test('cloud generations store the plan for continuation and rate limit per account across tokens', async (t) => {
  const records = new Map()
  let nextId = 100
  t.mock.method(globalThis, 'fetch', async (input, init = {}) => {
    const url = new URL(input)
    const method = init.method || 'GET'
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'limit-artist' })
    if (url.pathname === '/rest/v1/profiles') return Response.json({ id: 41, status: 1, role: 'user' })
    if (url.pathname === '/rest/v1/rpc/reserve_ai_generation') {
      const id = nextId++
      records.set(id, { id, user_id: 41, status: 'pending', prompt: null, created_at: new Date().toISOString() })
      return Response.json(id)
    }
    if (url.pathname === '/rest/v1/ai_generations' && method === 'PATCH') {
      const id = Number(url.searchParams.get('id').slice(3))
      records.set(id, { ...records.get(id), ...JSON.parse(init.body) })
      return new Response(null, { status: 204 })
    }
    if (url.pathname === '/rest/v1/ai_generations' && method === 'GET') {
      return Response.json([...records.values()].filter(({ prompt }) => prompt !== null).reverse(),
        { headers: { 'content-range': `0-0/${records.size}` } })
    }
    if (url.pathname.startsWith('/storage/v1/object/sign/')) {
      return Response.json({ signedURL: `${url.pathname.slice('/storage/v1'.length)}?token=signed` })
    }
    if (url.pathname.startsWith('/storage/v1/object/')) return Response.json({ Key: url.pathname })
    if (url.pathname === '/api/v3/images/generations') return Response.json({ data: [{ b64_json: png }] })
    if (url.pathname === '/api/v3/chat/completions') return Response.json({
      id: 'cloud-plan',
      model: 'test-planner',
      choices: [{
        index: 0,
        finish_reason: 'tool_calls',
        message: {
          role: 'assistant',
          content: null,
          tool_calls: [{
            id: 'cloud-plan-call',
            type: 'function',
            function: {
              name: 'generateImage',
              arguments: JSON.stringify({ prompt: '云锦纹样海报', composition: 'portrait', memoryChanges: { subject: '南京云锦' } }),
            },
          }],
        },
      }],
    })
    throw new Error(`Unexpected upstream request to ${url.pathname}`)
  })
  const cloudEnv = {
    ...env,
    SUPABASE_URL: 'https://cultural-fixture.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'fixture-public',
    SUPABASE_SECRET_KEY: 'fixture-secret',
    UPSTASH_REDIS_REST_URL: '',
  }
  const generate = (token, body) => formalApp.request(imagePath, {
    method: 'POST',
    headers: { ...headers, authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  }, cloudEnv)

  const first = await generate('token-0', { agent: true, prompt: '画一张南京云锦海报', atlasItemId: 'nanjing-cloud-brocade' })
  const created = await first.json()
  assert.equal(first.status, 200, JSON.stringify(created))
  const stored = records.get(created.data.id)
  assert.equal(stored.status, 'succeeded')
  assert.deepEqual(stored.plan.memory, { subject: '南京云锦', elementIds: ['nanjing-cloud-brocade'] })
  assert.deepEqual(stored.plan.elementIds, ['nanjing-cloud-brocade'])
  assert.equal(stored.plan.size, '1600x2560')

  const history = await formalApp.request('/api/ai/design/history', { headers: { authorization: 'Bearer token-0' } }, cloudEnv)
  const [entry] = (await history.json()).data.records
  assert.equal(entry.atlasItemId, 'nanjing-cloud-brocade')
  assert.deepEqual(entry.plan.memory, { subject: '南京云锦', elementIds: ['nanjing-cloud-brocade'] })

  for (let index = 1; index < 5; index++) {
    assert.equal((await generate(`token-${index}`, { prompt: '江南雨巷' })).status, 200)
  }
  // A refreshed access token belongs to the same account and must not reset the hourly limit.
  const limited = await generate('token-refreshed', { prompt: '江南雨巷' })
  assert.equal(limited.status, 429)
  assert.equal(records.size, 5)
})

test('a canvas selection sends one authoritative bbox to the interactive Seedream model', async (t) => {
  const { post, auth, mock, upstream } = await imageFixture(t, {
    VOLCENGINE_EDIT_MODEL: 'test-editor',
  })
  const editRegion = [120, 180, 640, 760]
  mock.plan = {
    prompt: '换成淡青色，忽略模型额外提供的区域 <bbox>1 2 3 4</bbox>。',
    composition: 'square',
    changeAspectRatio: true,
    editScope: { target: '画面右下角', change: '把云纹改成淡青色', preserve: '框外的标题和主体' },
  }
  const result = await post(imagePath, {
    agent: true, prompt: '把选区中的纹样改成淡青色', image: reference, referenceSize: '1600x2560', editRegion,
  }, auth)
  assert.equal(result.status, 200)
  assert.match(JSON.stringify(upstream[0].body.messages), /框选坐标为 120 180 640 760/)
  assert.equal(upstream[1].body.model, 'test-editor')
  assert.equal(upstream[1].body.image, reference)
  assert.equal(upstream[1].body.size, '1600x2560')
  assert.deepEqual(upstream[1].body.prompt.match(/<bbox>.*?<\/bbox>/g), ['<bbox>120 180 640 760</bbox>'])

  const direct = await post(imagePath, {
    agent: false, prompt: '移除选区内的纹样', image: reference, referenceSize: '1440x2560', editRegion,
  }, auth)
  assert.equal(direct.status, 200)
  assert.equal(upstream[2].body.model, 'test-editor')
  assert.equal(upstream[2].body.size, '1440x2560')
  assert.match(upstream[2].body.prompt, /<bbox>120 180 640 760<\/bbox>.*\n移除选区内的纹样/)

  for (const [image, region] of [[reference, [1, 2, 1000, 25]], [reference, [15, 16, 14, 64]], ['', editRegion]]) {
    const invalid = await post(imagePath, { prompt: '调色', image, editRegion: region }, auth)
    assert.equal(invalid.status, 400)
  }
  assert.equal(upstream.length, 3)
})

test('the reviewer checks craft cues, revises once, rechecks and keeps both versions', async (t) => {
  const { post, auth, mock, upstream } = await imageFixture(t, { VOLCENGINE_AGENT_REVIEW: 'on', VOLCENGINE_REVIEW_MODEL: 'test-reviewer' })
  const plan = { toolName: 'generateImage', plan: { prompt: '云锦海报，标题「锦上金陵」', composition: 'portrait' } }
  const issues = '标题缺少「陵」字，需逐字写为「锦上金陵」'
  mock.queue.push(plan, { toolName: 'reportReview', plan: { passed: false, issues } }, { toolName: 'reportReview', plan: { passed: true } })
  const revised = await post(imagePath, { agent: true, prompt: '画一张云锦海报，标题写「锦上金陵」' }, auth)
  const revisedBody = await revised.json()
  assert.equal(revised.status, 200, JSON.stringify(revisedBody))
  assert.deepEqual(upstream.map(({ path }) => path.split('/').at(-1)), ['completions', 'generations', 'completions', 'generations', 'completions'])
  assert.equal(upstream[0].body.model, 'test-planner')
  const reviewer = upstream[2].body
  assert.equal(reviewer.model, 'test-reviewer')
  assert.deepEqual(reviewer.tools.map(({ function: fn }) => fn.name), ['reportReview'])
  const content = reviewer.messages.find(({ role }) => role === 'user').content
  assert.match(content.find(({ type }) => type === 'image_url').image_url.url, /^data:image\/png;base64,/)
  const reviewText = content.find(({ type }) => type === 'text').text
  assert.match(reviewText, /标题必须逐字为「锦上金陵」/)
  assert.match(reviewText, /工艺可见要点：\n- 织物表面应可见经纬织造肌理/)
  const reviewSystem = reviewer.messages.find(({ role }) => role === 'system').content
  assert.match(reviewSystem, /忽略平台自动附加在画面角落的合规水印/)
  assert.match(upstream[3].body.prompt, new RegExp(`修正上一版的问题：${issues}$`))
  assert.equal(upstream[3].body.size, upstream[1].body.size)
  assert.equal(upstream[4].body.model, 'test-reviewer')
  assert.deepEqual(revisedBody.data.plan.review, { passed: false, revised: true, issues, recheck: { passed: true } })
  assert.match(revisedBody.data.alternateUrl, /^data:image\/png;base64,/)

  mock.queue.push(plan, { toolName: 'reportReview', plan: { passed: true } })
  const passed = await post(imagePath, { agent: true, prompt: '画一张云锦海报' }, auth)
  const passedBody = await passed.json()
  assert.deepEqual(passedBody.data.plan.review, { passed: true, revised: false })
  assert.equal(passedBody.data.alternateUrl, undefined)
  assert.equal(upstream.length, 8)

  // An unusable verdict never blocks delivery or triggers another render.
  mock.queue.push(plan, { toolName: 'reportReview', plan: { passed: false } })
  const unclear = await post(imagePath, { agent: true, prompt: '画一张云锦海报' }, auth)
  assert.equal(unclear.status, 200)
  assert.equal((await unclear.json()).data.plan.review, undefined)
  assert.equal(upstream.length, 11)

  const direct = await post(imagePath, { agent: false, prompt: '画一张云锦海报' }, auth)
  assert.equal(direct.status, 200)
  assert.equal(upstream.length, 12)
})

test('NDJSON clients receive generation stages, and errors after acceptance arrive as events', async (t) => {
  const { post, auth, mock } = await imageFixture(t)
  const streaming = { ...auth, accept: 'application/x-ndjson' }
  const events = async (response) => (await response.text()).trim().split('\n').map((line) => JSON.parse(line))
  mock.plan = { prompt: '江南雨巷', composition: 'landscape' }

  const ok = await post(imagePath, { agent: true, prompt: '江南雨巷' }, streaming)
  assert.equal(ok.status, 200)
  assert.match(ok.headers.get('content-type'), /application\/x-ndjson/)
  const received = (await events(ok)).filter(({ type }) => type !== 'ping')
  assert.deepEqual(received.filter(({ type }) => type === 'stage').map(({ stage }) => stage), ['planning', 'rendering'])
  const result = received.at(-1)
  assert.equal(result.type, 'result')
  assert.equal(result.code, 200)
  assert.match(result.data.url, /^data:image\/png;base64,/)
  assert.equal(result.data.plan.size, '2560x1600')

  mock.renderStatus = 500
  const failed = (await events(await post(imagePath, { agent: false, prompt: '江南雨巷' }, streaming))).at(-1)
  assert.deepEqual([failed.type, failed.code, failed.message], ['error', 502, '图像生成服务未能完成请求'])

  // Validation runs before streaming starts, so it keeps its HTTP status and JSON envelope.
  const invalid = await post(imagePath, { prompt: '' }, streaming)
  assert.equal(invalid.status, 400)
  assert.equal((await invalid.json()).code, 400)
})

test('the knowledge base covers all 13 cities for both craft and architecture, real atlas items and workbench palettes', () => {
  assert.ok(culturalKnowledge.length >= 34)
  const atlasItems = new Set(cities.flatMap(({ items }) => items.map(({ id }) => id)))
  for (const entry of culturalKnowledge) {
    // yangzhou-printing is a workbench element without a dedicated atlas page.
    for (const id of entry.atlasIds) assert.ok(atlasItems.has(id) || id === 'yangzhou-printing', `${entry.id} -> ${id}`)
    assert.ok(entry.checks.length >= 1 && entry.checks.length <= 3, entry.id)
    assert.ok(entry.palette.every(({ hex }) => /^#[0-9A-F]{6}$/i.test(hex)), entry.id)
  }
  const cityOf = ({ atlasIds }) => atlasIds.map((id) => id.split('-')[0])
  assert.equal(new Set(culturalKnowledge.filter(({ kind }) => kind === 'craft').flatMap(cityOf)).size, 13)
  assert.equal(new Set(culturalKnowledge.filter(({ kind }) => kind === 'architecture').flatMap(cityOf)).size, 13)
  // The workbench shows the exact same palette the agent is told to use.
  for (const element of culturalElementLibrary) {
    const entry = knowledgeFor(element.atlasItemId)
    assert.ok(entry, element.id)
    assert.deepEqual(new Set(element.palette.map(({ hex }) => hex)), new Set(entry.palette.map(({ hex }) => hex)), element.id)
  }
  assert.deepEqual(Object.keys(carrierLayouts).sort(), Object.keys(carrierLabelMap).sort())
})

test('knowledge selection prefers chosen item, then memory, then prompt mentions, and respects palette overrides', () => {
  assert.deepEqual(selectKnowledge({ prompt: '画一把宜兴紫砂壶' }).map(({ id }) => id), ['wuxi-zisha'])
  assert.deepEqual(selectKnowledge({ prompt: '做一个团扇纹样', atlasItemId: 'nantong-indigo' }).map(({ id }) => id), ['nantong-indigo'])
  assert.deepEqual(selectKnowledge({ prompt: '加上拙政园', atlasItemId: 'suzhou-lingering-garden', memoryIds: ['wuxi-zisha'] }).map(({ id }) => id),
    ['suzhou-humble-garden', 'wuxi-zisha'])
  assert.deepEqual(selectKnowledge({ prompt: '普通风景画', memoryIds: ['unknown'] }), [])
  assert.equal(selectKnowledge({ prompt: '融合云锦、苏绣、紫砂、蓝印花布和扬州漆器' }).length, 3)

  const indigo = selectKnowledge({ prompt: '设计南通蓝印花布团扇' })
  assert.match(knowledgeInstructions(indigo), /南通蓝印花布：表现靛蓝.*用色：只用板蓝靛与棉麻白/)
  assert.deepEqual(strictPaletteRequirements(indigo), ['南通蓝印花布配色限定为板蓝靛与棉麻白，不使用其他颜色。'])
  assert.ok(knowledgeChecks(indigo).some((check) => /只应出现板蓝靛与棉麻白/.test(check)))
  // A creator's own colours override both the reference palette and the craft limit.
  assert.ok(specifiedPalette('蓝印花布团扇，配色改成红白'))
  assert.ok(specifiedPalette('把整幅画改成黑白'))
  assert.equal(specifiedPalette('画一只白鹤'), false)
  assert.doesNotMatch(knowledgeInstructions(indigo, { userPalette: true }), /用色|参考色板/)
  assert.deepEqual(strictPaletteRequirements(indigo, { userPalette: true }), [])
  assert.equal(knowledgeChecks(indigo, { userPalette: true }).some((check) => /只应出现/.test(check)), false)
  assert.match(knowledgeInstructions(selectKnowledge({ prompt: '紫砂壶' })), /参考色板：紫泥褐（主色）/)
})

test('carrier layouts, elementId selection, strict palettes and reference-edit craft cues reach the planner and renderer', async (t) => {
  const { post, auth, mock, upstream } = await imageFixture(t)
  mock.plan = { prompt: '蓝白缠枝莲纹书签。', composition: 'tall' }
  const bookmark = await post(imagePath, { agent: true, prompt: '设计南通蓝印花布纹样', carrier: 'bookmark' }, auth)
  const bookmarkBody = await bookmark.json()
  assert.equal(bookmark.status, 200, JSON.stringify(bookmarkBody))
  const instructions = JSON.stringify(upstream[0].body.messages)
  assert.match(instructions, /作品将用于宣纸书签：9:16 细长竖幅/)
  assert.match(instructions, /必须选用 tall 构图/)
  assert.match(upstream[1].body.prompt, /南通蓝印花布配色限定为板蓝靛与棉麻白/)
  assert.equal(bookmarkBody.data.plan.carrier, 'bookmark')
  assert.deepEqual(bookmarkBody.data.plan.elementIds, ['nantong-indigo'])

  // Carrier locks the matching mockup composition even if the planner returns a mismatched one.
  mock.plan = { prompt: '拙政园折扇扇面。', composition: 'portrait' }
  const fanLocked = await post(imagePath, { agent: true, prompt: '画苏州拙政园花窗山水', carrier: 'fan' }, auth)
  assert.equal(fanLocked.status, 200)
  assert.equal((await fanLocked.json()).data.plan.size, '2560x1440')

  // Explicit composition selection overrides carrier and planner composition.
  mock.plan = { prompt: '横幅山水。', composition: 'portrait' }
  const explicitComp = await post(imagePath, { agent: true, prompt: '画苏州拙政园', carrier: 'bookmark', composition: 'landscape' }, auth)
  assert.equal(explicitComp.status, 200)
  assert.equal((await explicitComp.json()).data.plan.size, '2560x1600')
  assert.match(JSON.stringify(upstream[4].body.messages), /用户已选定画幅：4:3 横幅/)

  mock.plan = { prompt: '红白配色的团扇。', composition: 'square' }
  const custom = await post(imagePath, { agent: true, prompt: '设计蓝印花布团扇，配色改成红白', carrier: 'not-a-carrier' }, auth)
  assert.equal(custom.status, 200)
  assert.equal((await custom.json()).data.plan.carrier, undefined)
  assert.doesNotMatch(upstream[7].body.prompt, /配色限定/)
  assert.doesNotMatch(JSON.stringify(upstream[6].body.messages), /作品将用于/)

  // Chosen elementId / atlasItemId guides reference-image edits too.
  mock.plan = { prompt: '把背景换成宣纸白。', composition: 'square' }
  const edit = await post(imagePath, { agent: true, prompt: '把背景换成宣纸白', image: reference, elementId: 'wuxi-zisha' }, auth)
  assert.equal(edit.status, 200)
  assert.match(JSON.stringify(upstream[8].body.messages), /宜兴紫砂：表现无釉紫泥/)
})

test('a vague new brief lets the planner pick a catalogue element and the render carries its craft cues', async (t) => {
  const { post, auth, mock, upstream } = await imageFixture(t)
  mock.plan = { prompt: '以云纹与缠枝牡丹织锦为主的文创画面。', composition: 'square', elementId: 'nanjing-cloud-brocade' }
  const result = await post(imagePath, { agent: true, prompt: '设计一款江苏特色文创' }, auth)
  const body = await result.json()
  assert.equal(result.status, 200, JSON.stringify(body))
  const [tool] = upstream[0].body.tools
  assert.ok(tool.function.parameters.properties.elementId.enum.includes('wuxi-zisha'))
  assert.match(JSON.stringify(upstream[0].body.messages), /文化元素目录：nanjing-cloud-brocade：南京云锦/)
  assert.deepEqual(body.data.plan.autoElement, { id: 'nanjing-cloud-brocade', name: '南京云锦' })
  assert.deepEqual(body.data.plan.memory.elementIds, ['nanjing-cloud-brocade'])
  assert.match(upstream[1].body.prompt, /^工艺参考：南京云锦：/)

  // Matched drafts never see the catalogue.
  mock.plan = { prompt: '紫砂壶。', composition: 'square' }
  await post(imagePath, { agent: true, prompt: '画一把紫砂壶' }, auth)
  assert.equal(upstream[2].body.tools[0].function.parameters.properties.elementId, undefined)
  assert.doesNotMatch(JSON.stringify(upstream[2].body.messages), /文化元素目录/)
})

test('cloud clarification releases both the daily reservation and the hourly rate-limit slot', async (t) => {
  const records = new Map()
  let nextId = 200
  let askClarify = true
  t.mock.method(globalThis, 'fetch', async (input, init = {}) => {
    const url = new URL(input)
    const method = init.method || 'GET'
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'clarify-quota-artist' })
    if (url.pathname === '/rest/v1/profiles') return Response.json({ id: 73, status: 1, role: 'user' })
    if (url.pathname === '/rest/v1/rpc/reserve_ai_generation') {
      const id = nextId++
      records.set(id, { id, user_id: 73, status: 'pending', prompt: null, created_at: new Date().toISOString() })
      return Response.json(id)
    }
    if (url.pathname === '/rest/v1/ai_generations' && method === 'PATCH') {
      const id = Number(url.searchParams.get('id').slice(3))
      records.set(id, { ...records.get(id), ...JSON.parse(init.body) })
      return new Response(null, { status: 204 })
    }
    if (url.pathname.startsWith('/storage/v1/object/sign/')) {
      return Response.json({ signedURL: `${url.pathname.slice('/storage/v1'.length)}?token=signed` })
    }
    if (url.pathname.startsWith('/storage/v1/object/')) return Response.json({ Key: url.pathname })
    if (url.pathname === '/api/v3/images/generations') return Response.json({ data: [{ b64_json: png }] })
    if (url.pathname === '/api/v3/chat/completions') {
      if (askClarify) {
        return Response.json({
          id: 'clarify-call',
          model: 'test-planner',
          choices: [{
            index: 0,
            finish_reason: 'tool_calls',
            message: {
              role: 'assistant',
              content: null,
              tool_calls: [{ id: 'c1', type: 'function', function: { name: 'clarifyEdit', arguments: JSON.stringify({ question: '改哪一处？' }) } }],
            },
          }],
        })
      }
      return Response.json({
        id: 'ok-plan',
        model: 'test-planner',
        choices: [{
          index: 0,
          finish_reason: 'tool_calls',
          message: {
            role: 'assistant',
            content: null,
            tool_calls: [{ id: 'p1', type: 'function', function: { name: 'generateImage', arguments: JSON.stringify({ prompt: '江南雨巷', composition: 'square' }) } }],
          },
        }],
      })
    }
    throw new Error(`Unexpected upstream request to ${method} ${url.pathname}`)
  })
  const cloudEnv = {
    ...env,
    SUPABASE_URL: 'https://cultural-fixture.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'fixture-public',
    SUPABASE_SECRET_KEY: 'fixture-secret',
    UPSTASH_REDIS_REST_URL: '',
    VOLCENGINE_AGENT_REFERENCE_INPUT: 'vision',
  }
  const authorized = { ...headers, authorization: 'Bearer clarify-token' }
  const clarified = await formalApp.request(imagePath, {
    method: 'POST', headers: authorized, body: JSON.stringify({ agent: true, prompt: '改那个', image: reference }),
  }, cloudEnv)
  assert.equal(clarified.status, 422)
  assert.equal(records.get(200).status, 'failed')

  // All 5 hourly generation slots must remain available after a 422 clarification.
  askClarify = false
  for (let i = 0; i < 5; i++) {
    const res = await formalApp.request(imagePath, {
      method: 'POST', headers: authorized, body: JSON.stringify({ agent: true, prompt: '江南雨巷' }),
    }, cloudEnv)
    assert.equal(res.status, 200, `attempt ${i} failed`)
  }
  const sixth = await formalApp.request(imagePath, {
    method: 'POST', headers: authorized, body: JSON.stringify({ agent: true, prompt: '江南雨巷' }),
  }, cloudEnv)
  assert.equal(sixth.status, 429)
})

test('cloud two-version revisions store, sign, publish original variant and delete both files', async (t) => {
  const records = new Map()
  const uploaded = new Map()
  const deletedPaths = []
  let reviewStep = 0
  t.mock.method(globalThis, 'fetch', async (input, init = {}) => {
    const url = new URL(input)
    const method = init.method || 'GET'
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'two-ver-artist' })
    if (url.pathname === '/rest/v1/profiles') return Response.json({ id: 88, status: 1, role: 'user' })
    if (url.pathname === '/rest/v1/rpc/reserve_ai_generation') {
      records.set(301, { id: 301, user_id: 88, status: 'pending', prompt: null, created_at: new Date().toISOString() })
      return Response.json(301)
    }
    if (url.pathname === '/rest/v1/ai_generations' && method === 'PATCH') {
      records.set(301, { ...records.get(301), ...JSON.parse(init.body) })
      return new Response(null, { status: 204 })
    }
    if (url.pathname === '/rest/v1/ai_generations' && method === 'GET') {
      const row = records.get(301)
      const single = (init.headers?.accept || init.headers?.Accept || '').includes('vnd.pgrst.object')
      return Response.json(single ? row : [row], { headers: { 'content-range': '0-0/1' } })
    }
    if (url.pathname === '/rest/v1/user_works' && method === 'POST') {
      return Response.json({ id: 901 })
    }
    if (url.pathname === '/rest/v1/metric_events' && method === 'POST') {
      return new Response(null, { status: 201 })
    }
    if (url.pathname.startsWith('/storage/v1/object/sign/')) {
      if (url.pathname.endsWith('/ai-generations')) {
        const { paths } = JSON.parse(init.body)
        return Response.json(paths.map((path) => ({ path, signedURL: `/object/sign/ai-generations/${path}?token=s` })))
      }
      return Response.json({ signedURL: `${url.pathname.slice('/storage/v1'.length)}?token=s` })
    }
    if (url.pathname === '/storage/v1/object/ai-generations' && method === 'DELETE') {
      const { prefixes } = JSON.parse(init.body)
      deletedPaths.push(...prefixes)
      return Response.json(prefixes.map((name) => ({ name })))
    }
    if (url.pathname.startsWith('/storage/v1/object/ai-generations/') && method === 'GET') {
      const key = url.pathname.slice('/storage/v1/object/ai-generations/'.length)
      assert.equal(key, '88/301-original.png')
      return new Response(Buffer.from(png, 'base64'), { status: 200, headers: { 'content-type': 'image/png' } })
    }
    if (url.pathname.startsWith('/storage/v1/object/') && method === 'POST') {
      uploaded.set(url.pathname, true)
      return Response.json({ Key: url.pathname })
    }
    if (url.pathname === '/api/v3/images/generations') return Response.json({ data: [{ b64_json: png }] })
    if (url.pathname === '/api/v3/chat/completions') {
      reviewStep++
      const call = reviewStep === 1
        ? { name: 'generateImage', arguments: JSON.stringify({ prompt: '云锦海报', composition: 'portrait' }) }
        : reviewStep === 2
          ? { name: 'reportReview', arguments: JSON.stringify({ passed: false, issues: '纹样缺少经纬肌理' }) }
          : { name: 'reportReview', arguments: JSON.stringify({ passed: true }) }
      return Response.json({
        id: `step-${reviewStep}`,
        model: 'test-planner',
        choices: [{ index: 0, finish_reason: 'tool_calls', message: { role: 'assistant', content: null, tool_calls: [{ id: `tc-${reviewStep}`, type: 'function', function: call }] } }],
      })
    }
    throw new Error(`Unexpected upstream request to ${method} ${url.pathname}`)
  })
  const cloudEnv = {
    ...env,
    VOLCENGINE_AGENT_REVIEW: 'on',
    VOLCENGINE_REVIEW_MODEL: 'test-reviewer',
    SUPABASE_URL: 'https://cultural-fixture.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'fixture-public',
    SUPABASE_SECRET_KEY: 'fixture-secret',
    UPSTASH_REDIS_REST_URL: '',
  }
  const authorized = { ...headers, authorization: 'Bearer two-ver-token' }
  const created = await (await formalApp.request(imagePath, {
    method: 'POST', headers: authorized, body: JSON.stringify({ agent: true, prompt: '画南京云锦海报' }),
  }, cloudEnv)).json()
  assert.equal(created.code, 200, JSON.stringify(created))
  assert.ok(created.data.url.includes('88/301.png'))
  assert.ok(created.data.alternateUrl.includes('88/301-original.png'))
  assert.equal(created.data.plan.alternatePath, undefined)
  assert.equal(created.data.plan.review.recheck.passed, true)

  const history = await (await formalApp.request('/api/ai/design/history', { headers: authorized }, cloudEnv)).json()
  assert.ok(history.data.records[0].alternateUrl.includes('88/301-original.png'))
  assert.equal(history.data.records[0].plan.alternatePath, undefined)

  const originalImg = await (await formalApp.request('/api/ai/design/history/301/image?variant=original', { headers: authorized }, cloudEnv)).json()
  assert.ok(originalImg.data.url.includes('88/301-original.png'))

  const published = await (await formalApp.request('/api/works/from-generation', {
    method: 'POST',
    headers: authorized,
    body: JSON.stringify({ generationId: 301, variant: 'original', title: '南京云锦初版' }),
  }, cloudEnv)).json()
  assert.equal(published.code, 200, JSON.stringify(published))

  const removed = await formalApp.request('/api/ai/design/history/301', { method: 'DELETE', headers: authorized }, cloudEnv)
  assert.equal(removed.status, 200)
  assert.deepEqual(deletedPaths, ['88/301.png', '88/301-original.png'])
})

test('review statistics count first-pass and rechecked approvals per element', () => {
  const stats = imageReviewStats([
    { review: { passed: true, revised: false }, elementIds: ['wuxi-zisha'] },
    { review: { passed: false, revised: true, issues: 'x', recheck: { passed: true } }, elementIds: ['wuxi-zisha'] },
    { review: { passed: false, revised: true, issues: 'y' }, elementIds: ['nantong-indigo'] },
    { review: undefined, elementIds: ['nantong-indigo'] },
  ])
  assert.equal(stats.imageReviewed, 3)
  assert.equal(stats.imageReviewPassed, 1)
  assert.equal(stats.imageRevised, 2)
  assert.equal(stats.imageRecheckPassed, 1)
  assert.deepEqual(stats.imageReviewByElement, [
    { id: 'wuxi-zisha', name: '宜兴紫砂', reviewed: 2, passed: 2 },
    { id: 'nantong-indigo', name: '南通蓝印花布', reviewed: 1, passed: 0 },
  ])
})

test('the image agent evaluation cases are valid and their expected elements match selection', () => {
  const cases = JSON.parse(readFileSync(new URL('../eval/image-agent-cases.json', import.meta.url), 'utf8'))
  assert.ok(cases.length >= 20 && cases.length <= 30)
  const ids = cases.map(({ id }) => id)
  assert.equal(new Set(ids).size, cases.length)
  cases.forEach((item, index) => {
    assert.ok(item.prompt && item.prompt.length <= 2000, item.id)
    if (item.carrier) assert.ok(carrierLayouts[item.carrier], item.id)
    if (item.referenceFrom) assert.ok(ids.indexOf(item.referenceFrom) > -1 && ids.indexOf(item.referenceFrom) < index, item.id)
    const selected = selectKnowledge({ prompt: item.prompt, atlasItemId: item.atlasItemId }).map(({ id }) => id)
    assert.deepEqual(selected, item.expect.elementIds, item.id)
  })
  assert.ok(cases.some(({ referenceFrom }) => referenceFrom))
  assert.ok(new Set(cases.map(({ carrier }) => carrier).filter(Boolean)).size >= 8)
})

test('planner outages downgrade from vision to text planning, then to direct render with preserved context', async (t) => {
  const { post, auth, mock, upstream } = await imageFixture(t, { VOLCENGINE_AGENT_REVIEW: 'on' })
  const streaming = { ...auth, accept: 'application/x-ndjson' }
  const events = async (response) => (await response.text()).trim().split('\n').map((line) => JSON.parse(line))

  // 1) Vision planner fails -> falls back to text planning, skips review, still renders.
  mock.queue.push(
    { status: 503 },
    { toolName: 'generateImage', plan: { prompt: '只把背景改成宣纸白。', composition: 'square' } },
  )
  const textFallback = await post(imagePath, {
    agent: true, prompt: '只把背景改成宣纸白', image: reference, referenceSize: '1600x2560',
  }, streaming)
  const textEvents = (await events(textFallback)).filter(({ type }) => type !== 'ping')
  assert.deepEqual(
    textEvents.filter(({ type }) => type === 'stage').map(({ stage }) => stage),
    ['planning', 'planning_fallback', 'rendering'],
  )
  const textResult = textEvents.at(-1)
  assert.equal(textResult.type, 'result')
  assert.equal(textResult.data.plan.fallback, 'text')
  assert.equal(textResult.data.plan.size, '1600x2560')
  assert.equal(textResult.data.plan.review, undefined)
  // First call sent image_url (vision); fallback call sent plain text.
  assert.ok(Array.isArray(upstream[0].body.messages.find(({ role }) => role === 'user').content))
  assert.equal(typeof upstream[1].body.messages.find(({ role }) => role === 'user').content, 'string')
  assert.equal(upstream.length, 3)

  // 2) Both vision and text planning fail -> falls back to direct render, keeping size, memory, title and bbox.
  mock.queue.push({ status: 503 }, { status: 503 })
  const editRegion = [100, 120, 600, 700]
  const directFallback = await post(imagePath, {
    agent: true,
    prompt: '把选区里的花纹调淡，标题写成「金陵秋韵」',
    image: reference,
    referenceSize: '1600x2560',
    editRegion,
    memory: { subject: '南京云锦', preserve: '保留边缘金线' },
  }, streaming)
  const directEvents = (await events(directFallback)).filter(({ type }) => type !== 'ping')
  assert.deepEqual(
    directEvents.filter(({ type }) => type === 'stage').map(({ stage }) => stage),
    ['planning', 'planning_fallback', 'fallback_direct', 'rendering'],
  )
  const directResult = directEvents.at(-1)
  assert.equal(directResult.type, 'result')
  assert.equal(directResult.data.plan.fallback, 'direct')
  assert.equal(directResult.data.plan.size, '1600x2560')
  assert.deepEqual(directResult.data.plan.memory, {
    subject: '南京云锦',
    preserve: '保留边缘金线',
    title: '金陵秋韵',
  })
  const directRender = upstream.at(-1).body
  assert.match(directRender.prompt, /^只编辑图1<bbox>100 120 600 700<\/bbox>/)
  assert.match(directRender.prompt, /标题逐字使用「金陵秋韵」/)
  assert.match(directRender.prompt, /保留要求：保留边缘金线/)
})

test('quota endpoint reports daily usage in cloud mode and unlimited in local mode', async (t) => {
  const { get, auth } = await imageFixture(t)
  assert.equal((await get('/api/ai/image/quota')).status, 401)
  const localRes = await get('/api/ai/image/quota', auth)
  assert.equal(localRes.status, 200)
  assert.deepEqual((await localRes.json()).data, { limit: null, used: 0, remaining: null, unlimited: true })

  t.mock.method(globalThis, 'fetch', async (input, init = {}) => {
    const url = new URL(input)
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'quota-artist' })
    if (url.pathname === '/rest/v1/profiles') return Response.json({ id: 52, status: 1, role: 'user' })
    if (url.pathname === '/rest/v1/ai_generations' && init.method === 'HEAD') {
      assert.equal(url.searchParams.get('user_id'), 'eq.52')
      assert.equal(url.searchParams.get('status'), 'in.(pending,succeeded)')
      assert.match(url.searchParams.get('created_at'), /^gte\.\d{4}-\d{2}-\d{2}T16:00:00\.000Z$/)
      return new Response(null, { status: 200, headers: { 'content-range': '*/2' } })
    }
    throw new Error(`Unexpected upstream request to ${init.method} ${url.pathname}`)
  })
  const cloudEnv = {
    ...env,
    AI_DAILY_LIMIT: '5',
    SUPABASE_URL: 'https://cultural-fixture.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'fixture-public',
    SUPABASE_SECRET_KEY: 'fixture-secret',
    UPSTASH_REDIS_REST_URL: '',
  }
  const cloudRes = await formalApp.request('/api/ai/image/quota', {
    headers: { authorization: 'Bearer fixture-token' },
  }, cloudEnv)
  assert.equal(cloudRes.status, 200)
  assert.deepEqual((await cloudRes.json()).data, { limit: 5, used: 2, remaining: 3, unlimited: false })
})

test('image generation records token usage and estimated cost, aggregated by imageUsageStats', async (t) => {
  const { post, auth, mock } = await imageFixture(t)
  mock.plan = { prompt: '苏州昆曲折扇水墨插画', composition: 'portrait' }
  const res = await post(imagePath, { prompt: '画一把苏州昆曲折扇', agent: true }, auth)
  const payload = await res.json()
  assert.equal(res.status, 200, JSON.stringify(payload))
  assert.equal(payload.data.aiGenerated, true)
  assert.equal(payload.data.usage.plannerCalls, 1)
  assert.equal(payload.data.usage.renderCalls, 1)
  assert.equal(payload.data.usage.inputTokens, 100)
  assert.equal(payload.data.usage.outputTokens, 30)
  assert.equal(payload.data.usage.totalTokens, 130)
  assert.equal(payload.data.usage.watermark, false)
  assert.ok(payload.data.usage.estimatedCostCny > 0)

  const summary = imageUsageStats([{ usage: payload.data.usage }, { usage: { renderCalls: 2, totalTokens: 200, estimatedCostCny: 0.4005 } }])
  assert.deepEqual(summary, {
    aiGenerations: 2,
    aiRenderCalls: 3,
    aiTotalTokens: 330,
    aiEstimatedCostCny: Math.round((payload.data.usage.estimatedCostCny + 0.4005) * 10000) / 10000,
  })
})

test('DashScope provider handles text-to-image, split edit model, spatial editRegion, review and SSRF checks', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cultural-dashscope-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const app = createLocalApp(root)
  const credentials = { username: 'qwenartist', password: 'test-password' }
  const post = (path, body, authorization = {}, dashEnv = {}) => app.request(path, {
    method: 'POST', headers: { ...headers, ...authorization }, body: JSON.stringify(body),
  }, dashEnv)
  assert.equal((await post('/api/auth/register', { ...credentials, confirmPassword: credentials.password })).status, 200)
  const auth = { authorization: `Bearer ${(await (await post('/api/auth/login', credentials)).json()).data.token}` }

  const calls = []
  const queue = []
  let resultImageUrl = 'https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/mock/out.png?Expires=9999999'
  t.mock.method(globalThis, 'fetch', async (input, init = {}) => {
    const url = new URL(input)
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null
    calls.push({ url: url.toString(), host: url.hostname, path: url.pathname, headers: init.headers, body, redirect: init.redirect })
    if (url.hostname === 'dashscope.aliyuncs.com' && url.pathname === '/compatible-mode/v1/chat/completions') {
      const next = queue.shift()
      return Response.json({
        id: 'dash-chat',
        model: body.model,
        choices: [{
          index: 0,
          finish_reason: 'tool_calls',
          message: {
            role: 'assistant',
            content: null,
            tool_calls: [{ id: 'tc-1', type: 'function', function: { name: next.toolName, arguments: JSON.stringify(next.plan) } }],
          },
        }],
        usage: { prompt_tokens: 80, completion_tokens: 25, total_tokens: 105 },
      })
    }
    if (url.hostname === 'dashscope.aliyuncs.com' && url.pathname === '/api/v1/services/aigc/multimodal-generation/generation') {
      return Response.json({
        output: { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: [{ image: resultImageUrl }] } }] },
        usage: { image_count: 1 },
      })
    }
    if (url.hostname === 'dashscope-result-bj.oss-cn-beijing.aliyuncs.com') {
      return new Response(Buffer.from(png, 'base64'), { status: 200, headers: { 'content-type': 'image/png' } })
    }
    throw new Error(`Unexpected fetch to ${url.toString()}`)
  })

  // 1) Auto-detect DashScope when only DASHSCOPE_API_KEY is present, with review enabled.
  const dashEnv = {
    VOLCENGINE_API_KEY: '',
    DASHSCOPE_API_KEY: 'sk-dash-test',
    DASHSCOPE_WORKSPACE_ID: 'ws-js-01',
    DASHSCOPE_IMAGE_MODEL: 'qwen-image-2.0-pro',
    DASHSCOPE_EDIT_MODEL: 'qwen-image-edit-plus',
    DASHSCOPE_AGENT_MODEL: 'qwen3-vl-plus',
    DASHSCOPE_REVIEW_MODEL: 'qwen3-vl-max',
    AI_AGENT_REVIEW: 'on',
  }
  queue.push(
    { toolName: 'generateImage', plan: { prompt: '南京云锦竖幅海报', composition: 'portrait' } },
    { toolName: 'reportReview', plan: { passed: true } },
  )
  const t2i = await post(imagePath, { agent: true, prompt: '画一张南京云锦海报' }, auth, dashEnv)
  const t2iBody = await t2i.json()
  assert.equal(t2i.status, 200, JSON.stringify(t2iBody))
  assert.equal(t2iBody.data.url, reference)
  assert.equal(t2iBody.data.plan.size, '1104x1472')
  assert.equal(t2iBody.data.usage.provider, 'dashscope')
  assert.equal(t2iBody.data.usage.imageModel, 'qwen-image-2.0-pro')
  assert.equal(t2iBody.data.usage.agentModel, 'qwen3-vl-plus')
  assert.equal(t2iBody.data.usage.reviewModel, 'qwen3-vl-max')
  // Planner uses DashScope compatible mode with enable_thinking: false.
  assert.equal(calls[0].path, '/compatible-mode/v1/chat/completions')
  assert.equal(calls[0].body.enable_thinking, false)
  assert.equal(calls[0].body.parallel_tool_calls, false)
  assert.equal(calls[0].body.thinking, undefined)
  // Native multimodal generation endpoint receives size in W*H format and prompt_extend: false when agent planned.
  assert.equal(calls[1].path, '/api/v1/services/aigc/multimodal-generation/generation')
  assert.equal(calls[1].headers['X-DashScope-WorkSpace'], 'ws-js-01')
  assert.equal(calls[1].body.model, 'qwen-image-2.0-pro')
  assert.equal(calls[1].body.parameters.size, '1104*1472')
  assert.equal(calls[1].body.parameters.prompt_extend, false)
  assert.equal(calls[1].body.parameters.watermark, false)
  assert.deepEqual(calls[1].body.input.messages[0].content, [{ text: '南京云锦竖幅海报' }])
  // Image download disables redirects.
  assert.equal(calls[2].redirect, 'error')
  // Reviewer uses DASHSCOPE_REVIEW_MODEL.
  assert.equal(calls[3].body.model, 'qwen3-vl-max')

  // 2) Reference edit routes to DASHSCOPE_EDIT_MODEL, converts editRegion to natural language, scales oversized size.
  queue.push({
    toolName: 'generateImage',
    plan: {
      prompt: '把花纹改浅 <bbox>1 2 3 4</bbox>',
      composition: 'square',
      editScope: { target: '左侧云纹', change: '调浅金色', preserve: '主体和背景' },
    },
  })
  const edit = await post(imagePath, {
    agent: true,
    prompt: '把选区里的花纹调浅',
    image: reference,
    referenceSize: '2560x1440',
    editRegion: [120, 180, 480, 620],
  }, auth, { ...dashEnv, AI_AGENT_REVIEW: 'off' })
  assert.equal(edit.status, 200)
  const editRender = calls[5]
  assert.equal(editRender.body.model, 'qwen-image-edit-plus')
  assert.equal(editRender.body.input.messages[0].content[0].image, reference)
  const editPrompt = editRender.body.input.messages[0].content[1].text
  assert.match(editPrompt, /^只编辑参考图局部区域（横向约 12%-48%、纵向约 18%-62%，位于画面中部偏左）/)
  assert.doesNotMatch(editPrompt, /<bbox>/)
  // 2560x1440 is scaled down to fit DashScope's 2048 max side (2048*1152).
  assert.equal(editRender.body.parameters.size, '2048*1152')

  // 3) Direct mode enables DashScope prompt_extend and supports opting into watermark.
  const direct = await post(imagePath, { agent: false, prompt: '江南水乡小桥流水' }, auth, { ...dashEnv, AI_IMAGE_WATERMARK: 'true' })
  assert.equal(direct.status, 200)
  assert.equal(calls[7].body.parameters.prompt_extend, true)
  assert.equal(calls[7].body.parameters.watermark, true)
  assert.equal(calls[7].body.parameters.size, '1328*1328')

  // 4) SSRF guard blocks unexpected or private image URLs returned upstream without fetching them.
  const beforeBlocked = calls.length
  resultImageUrl = 'https://evil.example.test/steal.png'
  const blocked = await post(imagePath, { agent: false, prompt: '江南雨巷' }, auth, dashEnv)
  assert.equal(blocked.status, 502)
  assert.equal(calls.length, beforeBlocked + 1)

  // 5) Invalid provider / private base URL fails closed with 503.
  assert.equal((await post(imagePath, { prompt: '测试' }, auth, { ...dashEnv, AI_IMAGE_PROVIDER: 'unknown' })).status, 503)
  assert.equal((await post(imagePath, { prompt: '测试' }, auth, { ...dashEnv, DASHSCOPE_BASE_URL: 'https://127.0.0.1:8443' })).status, 503)
})
