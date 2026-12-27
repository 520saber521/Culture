import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  artApi,
  authApi,
  celebrityApi,
  cityApi,
  collectionApi,
  del,
  get,
  getRefreshToken,
  getToken,
  heritageApi,
  newsApi,
  post,
  put,
  removeToken,
  request,
  setToken,
  traditionalArtApi,
  userWorkApi,
} from '../api/index.js'
import { upload } from '../api/request.js'

function mockJsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('utils/api/request token lifecycle & concurrent refresh', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('stores, reads, and clears auth & refresh tokens cleanly', () => {
    expect(getToken()).toBeNull()
    setToken('access-1', 'refresh-1')
    expect(getToken()).toBe('access-1')
    expect(getRefreshToken()).toBe('refresh-1')
    expect(window.localStorage.getItem('isLogin')).toBe('true')

    window.localStorage.setItem('username', 'suzhou-user')
    removeToken()
    expect(getToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
    expect(window.localStorage.getItem('isLogin')).toBeNull()
    expect(window.localStorage.getItem('username')).toBeNull()
  })

  it('injects Authorization header and strips Content-Type for FormData uploads', async () => {
    setToken('jwt-token-abc', 'rt-abc')
    const calls = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      calls.push({ url, init })
      return mockJsonResponse({ code: 200, data: { path: '1/a.png' } })
    })

    const form = new FormData()
    form.append('file', new Blob(['x'], { type: 'image/png' }), 'a.png')
    const res = await upload('/works/upload', form)
    expect(res.code).toBe(200)
    expect(calls[0].url).toContain('/works/upload')
    expect(calls[0].init.headers.Authorization).toBe('Bearer jwt-token-abc')
    expect(calls[0].init.headers['Content-Type']).toBeUndefined()
  })

  it('deduplicates parallel 401 refreshes onto one rotating /auth/refresh call and retries both requests', async () => {
    setToken('expired-jwt', 'refresh-token-1')
    let refreshCount = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      if (String(url).endsWith('/auth/refresh')) {
        refreshCount++
        return mockJsonResponse({
          code: 200,
          data: { token: 'fresh-jwt', refreshToken: 'refresh-token-2' },
        })
      }
      if (init.headers?.Authorization === 'Bearer expired-jwt') {
        return mockJsonResponse({ code: 401, message: 'Token expired' }, 401)
      }
      if (init.headers?.Authorization === 'Bearer fresh-jwt') {
        return mockJsonResponse({ code: 200, data: { ok: true, url: String(url) } })
      }
      return mockJsonResponse({ code: 500 }, 500)
    })

    const [r1, r2] = await Promise.all([
      request('/auth/info', { method: 'GET' }, true, true),
      request('/works/my', { method: 'GET' }, true, true),
    ])

    expect(refreshCount).toBe(1)
    expect(r1.code).toBe(200)
    expect(r2.code).toBe(200)
    expect(getToken()).toBe('fresh-jwt')
    expect(getRefreshToken()).toBe('refresh-token-2')
  })

  it('does not refresh when /auth/login returns 401', async () => {
    setToken('old-jwt', 'old-refresh')
    const urls = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      urls.push(String(url))
      return mockJsonResponse({ code: 401, message: '用户名或密码错误' }, 401)
    })

    const res = await post('/auth/login', { username: 'u', password: 'bad' })
    expect(res.code).toBe(401)
    expect(urls.some(u => u.endsWith('/auth/refresh'))).toBe(false)
  })
})

describe('utils/api domain facades (index, heritage, art, celebrity, news)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('dispatches correct HTTP methods, paths, and query strings across all API modules', async () => {
    const calls = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      calls.push({ url: String(url), method: init.method || 'GET', body: init.body })
      return mockJsonResponse({ code: 200, data: { records: [] } })
    })

    await authApi.login({ username: 'alice', password: 'secret' })
    await authApi.updatePassword('old', 'new')
    await cityApi.getList()
    await traditionalArtApi.getDetail(8)
    await userWorkApi.create({ title: '云锦' })
    await userWorkApi.delete(12)
    await collectionApi.getWorkCollections({ pageNum: 2, pageSize: 10 })
    await heritageApi.getByCategory('传统技艺')
    await heritageApi.getHot(4)
    await artApi.search('昆曲')
    await artApi.getById(5)
    await celebrityApi.getByDynasty('明清')
    await celebrityApi.getById(9)
    await newsApi.getTop(3)
    await newsApi.getById(11)
    await get('/cities/list')
    await put('/auth/info', { nickname: '金陵客' })
    await del('/works/12')

    const summary = calls.map(c => `${c.method} ${c.url.replace(/^https?:\/\/[^/]+/, '')}`)
    expect(summary).toContain('POST /api/auth/login')
    expect(summary).toContain('PUT /api/auth/password')
    expect(summary).toContain('GET /api/cities/list')
    expect(summary).toContain('GET /api/traditional-arts/detail/8')
    expect(summary).toContain('POST /api/works')
    expect(summary).toContain('DELETE /api/works/12')
    expect(summary.some(s => s.includes('/api/heritage/list') && s.includes('isHot=true') && s.includes('pageSize=4'))).toBe(true)
    expect(summary.some(s => s.includes('/api/traditional-arts/list') && s.includes('keyword='))).toBe(true)
    expect(summary).toContain('GET /api/traditional-arts/detail/5')
    expect(summary.some(s => s.includes('/api/celebrities/list') && s.includes('dynasty='))).toBe(true)
    expect(summary).toContain('GET /api/celebrities/detail/9')
    expect(summary.some(s => s.includes('/api/news/list') && s.includes('isTop=true') && s.includes('pageSize=3'))).toBe(true)
    expect(summary).toContain('GET /api/news/detail/11')
  })
})
