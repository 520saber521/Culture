const BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8787/api' : '/api')

const TOKEN_KEY = 'auth_token'
const REFRESH_TOKEN_KEY = 'auth_refresh_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY)
}

export function setToken(token, refreshToken) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
    localStorage.setItem('isLogin', 'true')
  }
}

export function removeToken() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem('isLogin')
  localStorage.removeItem('username')
  localStorage.removeItem('nickname')
  localStorage.removeItem('avatar')
}

// Parallel profile and passport requests must share a rotating refresh token.
const pendingRefresh = new Map()
function refreshSession() {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return false
  if (!pendingRefresh.has(refreshToken)) {
    pendingRefresh.set(refreshToken, renewSession(refreshToken).finally(() => pendingRefresh.delete(refreshToken)))
  }
  return pendingRefresh.get(refreshToken)
}

async function renewSession(refreshToken) {
  const refreshResponse = await fetch(`${BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  const refreshData = await refreshResponse.json()
  if (!refreshResponse.ok || refreshData.code !== 200 || getRefreshToken() !== refreshToken) return false
  setToken(refreshData.data.token, refreshData.data.refreshToken)
  return true
}

function endSession() {
  removeToken()
  window.location.href = '/login'
}

export async function request(url, options = {}, canRetry = true, background = false) {
  const token = getToken()
  
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
    },
  }
  
  if (token) {
    defaultOptions.headers['Authorization'] = `Bearer ${token}`
  }
  
  const mergedOptions = {
    ...defaultOptions,
    ...options,
    headers: {
      ...defaultOptions.headers,
      ...options.headers,
    },
  }
  if (mergedOptions.body instanceof FormData) delete mergedOptions.headers['Content-Type']
  
  try {
    const response = await fetch(`${BASE_URL}${url}`, mergedOptions)
    const data = await response.json()
    
    if (response.status === 401 && getToken() !== token) return data
    if (response.status === 401 && canRetry && url !== '/auth/login' && url !== '/auth/refresh') {
      if (await refreshSession()) return request(url, options, false, background)
      if (!background && getToken() === token) endSession()
      return data
    }

    if (response.status === 401) {
      if (!background) removeToken()
      return data
    }
    
    return data
  } catch (error) {
    console.error('API 请求错误:', error)
    return {
      code: 500,
      message: '网络请求失败，请检查网络连接',
      data: null
    }
  }
}

export function get(url, params = {}) {
  const queryString = Object.keys(params)
    .filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
    .join('&')
  const fullUrl = queryString ? `${url}?${queryString}` : url
  return request(fullUrl, { method: 'GET' })
}

export function post(url, data = {}) {
  return request(url, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

// POST to an endpoint that streams NDJSON events. `onStage` receives progress stages; the returned
// value uses the same { code, message, data } envelope as `request`. Aborting rejects with AbortError.
export async function postStream(url, data = {}, { onStage, signal } = {}, canRetry = true) {
  const token = getToken()
  let response
  try {
    response = await fetch(`${BASE_URL}${url}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/x-ndjson, application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(data),
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    return { code: 500, message: '网络请求失败，请检查网络连接', data: null }
  }
  if (!(response.headers.get('content-type') || '').includes('application/x-ndjson')) {
    // Authentication, validation and quota errors are returned before streaming starts.
    const body = await response.json().catch(() => ({ code: response.status, message: '请求失败', data: null }))
    if (response.status === 401 && canRetry && getToken() === token) {
      if (await refreshSession()) return postStream(url, data, { onStage, signal }, false)
      if (getToken() === token) endSession()
    }
    return body
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      if (!line.trim()) continue
      let event
      try { event = JSON.parse(line) } catch { continue }
      if (event.type === 'stage') onStage?.(event.stage)
      else if (event.type === 'result' || event.type === 'error') {
        reader.cancel().catch(() => {})
        return { code: event.code, message: event.message, data: event.data ?? null }
      }
    }
  }
  return { code: 502, message: '生成连接中断，稍后可在云端创作记录中查看结果。', data: null }
}

export function put(url, data = {}) {
  return request(url, {
    method: 'PUT',
    body: JSON.stringify(data),
  })
}

export function del(url) {
  return request(url, { method: 'DELETE' })
}

export function upload(url, file) {
  const body = new FormData()
  body.append('file', file)
  return request(url, { method: 'POST', body })
}
