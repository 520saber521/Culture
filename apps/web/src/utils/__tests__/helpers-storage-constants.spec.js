import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  debounce,
  deepClone,
  filterArray,
  formatDate,
  formatNumber,
  generateUniqueId,
  sortArray,
  throttle,
  truncateString,
} from '../helpers/index.js'
import {
  designStorage,
  localStorage as appLocalStorage,
  preferenceStorage,
  sessionStorage as appSessionStorage,
  userStorage,
} from '../storage/index.js'
import { API_ENDPOINTS, COLORS, CULTURAL_CATEGORIES, ROUTES } from '../constants/index.js'

describe('utils/helpers pure utilities', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('formats dates, truncates strings, and formats numbers with grouping', () => {
    const dt = new Date(2026, 11, 27, 9, 5, 3)
    expect(formatDate(dt, 'YYYY-MM-DD HH:mm:ss')).toBe('2026-12-27 09:05:03')
    expect(truncateString('短文本', 10)).toBe('短文本')
    expect(truncateString('江苏十三市非遗文化图鉴', 5)).toBe('江苏十三市...')
    expect(formatNumber(1234567.89, 2)).toBe('1,234,567.89')
    expect(formatNumber('not-a-number')).toBe('0')
  })

  it('sorts and filters arrays immutably and handles invalid input safely', () => {
    const input = [{ id: 2, name: '苏州' }, { id: 1, name: '南京' }, { id: 3, name: '扬州' }]
    expect(sortArray(input, 'id', 'asc').map(x => x.id)).toEqual([1, 2, 3])
    expect(sortArray(input, 'id', 'desc').map(x => x.id)).toEqual([3, 2, 1])
    expect(input.map(x => x.id)).toEqual([2, 1, 3])
    expect(sortArray(null, 'id')).toEqual([])
    expect(filterArray(input, x => x.id >= 2).length).toBe(2)
    expect(filterArray(null, Boolean)).toEqual([])
  })

  it('deep-clones nested structures and Dates without shared references', () => {
    const orig = { city: '南京', meta: { items: [1, 2], created: new Date('2026-12-27T00:00:00Z') } }
    const copy = deepClone(orig)
    copy.meta.items.push(3)
    expect(orig.meta.items).toEqual([1, 2])
    expect(copy.meta.created).toBeInstanceOf(Date)
    expect(copy.meta.created.getTime()).toBe(orig.meta.created.getTime())
    expect(generateUniqueId()).toMatch(/^uuid-\d+-\d+$/)
  })

  it('debounces and throttles invocations according to wait window', () => {
    vi.useFakeTimers()
    const onDebounce = vi.fn()
    const debounced = debounce(onDebounce, 100)
    debounced('a')
    debounced('b')
    vi.advanceTimersByTime(99)
    expect(onDebounce).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onDebounce).toHaveBeenCalledTimes(1)
    expect(onDebounce).toHaveBeenCalledWith('b')

    const onThrottle = vi.fn()
    const throttled = throttle(onThrottle, 100)
    throttled(1)
    throttled(2)
    expect(onThrottle).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(100)
    throttled(3)
    expect(onThrottle).toHaveBeenCalledTimes(2)
  })
})

describe('utils/storage wrappers and constants', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  it('persists JSON values and tolerates corrupt storage payloads gracefully', () => {
    appLocalStorage.set('k1', { a: 1 })
    expect(appLocalStorage.get('k1')).toEqual({ a: 1 })
    appLocalStorage.remove('k1')
    expect(appLocalStorage.get('k1', 'fallback')).toBe('fallback')

    window.localStorage.setItem('broken', '{not-json')
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(appLocalStorage.get('broken', { safe: true })).toEqual({ safe: true })
    errSpy.mockRestore()

    appSessionStorage.set('s1', ['x'])
    expect(appSessionStorage.get('s1')).toEqual(['x'])
    appSessionStorage.clear()
    expect(appSessionStorage.get('s1')).toBeNull()
  })

  it('manages user info, caps design history at 20 items, and stores preferences', () => {
    userStorage.saveUserInfo({ username: 'writer', avatar: '/a.png' })
    userStorage.saveAuthToken('tok-123')
    expect(userStorage.isLoggedIn()).toBe(true)
    expect(userStorage.getUserInfo().username).toBe('writer')
    expect(userStorage.getAuthToken()).toBe('tok-123')
    userStorage.clearUserInfo()
    expect(userStorage.isLoggedIn()).toBe(false)

    for (let i = 1; i <= 25; i++) designStorage.addDesignHistory({ id: i })
    const history = designStorage.getDesignHistory()
    expect(history).toHaveLength(20)
    expect(history[0].id).toBe(25)
    designStorage.clearDesignHistory()
    expect(designStorage.getDesignHistory()).toEqual([])

    preferenceStorage.saveCulturalPreferences({ city: 'suzhou' })
    expect(preferenceStorage.getCulturalPreferences()).toEqual({ city: 'suzhou' })
  })

  it('exposes consistent route, category, endpoint, and color constants', () => {
    expect(ROUTES.HOME).toBe('/')
    expect(ROUTES.DESIGN).toBe('/design')
    expect(CULTURAL_CATEGORIES.HERITAGE_LEVELS.map(x => x.label)).toContain('国家级')
    expect(API_ENDPOINTS.AI_IMAGE_GENERATE).toBe('/ai/image/generate')
    expect(COLORS.ACCENT).toMatch(/^#[0-9A-Fa-f]{6}$/)
  })
})
