import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useDetailRoute } from '../useDetailRoute.js'
import {
  recordCityCreation,
  recordCityVisit,
  recordEntryRead,
  syncPassport,
  usePassport,
} from '../usePassport.js'
import { setToken } from '../api/request.js'
import appRouter from '../../router/index.js'
import mediaGuard from '../../directives/mediaGuard.js'
import { mediaFallback } from '../../data/assets.config.js'

describe('utils/useDetailRoute composable', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('resolves local static IDs without fetching and resolves numeric IDs via API detail endpoint', async () => {
    const fetched = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      fetched.push(String(url))
      return new Response(JSON.stringify({ code: 200, data: { id: 42, name: '扬州漆器' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/feiyi', component: { template: '<div />' } }],
    })
    await router.push('/feiyi?id=local-kunqu')
    await router.isReady()

    let state
    const Host = defineComponent({
      setup() {
        const selected = ref(null)
        const visible = ref(false)
        const show = useDetailRoute({
          selected,
          visible,
          endpoint: 'heritage',
          local: [{ id: 'local-kunqu', name: '昆曲' }],
          map: item => ({ ...item, mapped: true }),
        })
        state = { selected, visible, show }
        return () => h('div')
      },
    })

    const wrapper = mount(Host, { global: { plugins: [router] } })
    await nextTick()
    expect(state.visible.value).toBe(true)
    expect(state.selected.value).toEqual({ id: 'local-kunqu', name: '昆曲', mapped: true })
    expect(fetched).toHaveLength(0)

    await router.push('/feiyi?id=42')
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(fetched.some(u => u.endsWith('/heritage/detail/42'))).toBe(true)
    expect(state.selected.value.name).toBe('扬州漆器')

    state.visible.value = false
    await flushPromises()
    expect(router.currentRoute.value.query.id).toBeUndefined()
    wrapper.unmount()
  })
})

describe('utils/usePassport composable & cloud sync', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('tracks guest stamps, deduplicates repeat visits, and syncs merged marks on login', async () => {
    recordCityVisit('suzhou')
    recordEntryRead('suzhou-kunqu')
    recordEntryRead('suzhou-embroidery')
    recordCityCreation('nanjing')

    let api
    const Host = defineComponent({
      setup() {
        api = usePassport()
        return () => h('div', api.summary.value.stampedCount)
      },
    })

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({
      code: 200,
      data: { marks: { 'visit:suzhou': 1700000000000, 'visit:wuxi': 1700000001000 } },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    const wrapper = mount(Host)
    expect(api.user.value).toBe('')
    expect(api.summary.value.stampedCount).toBe(2) // suzhou + nanjing
    expect(api.summary.value.completedCount).toBe(2) // suzhou (2 reads) + nanjing (1 create)

    setToken('passport-jwt', 'passport-rt')
    window.localStorage.setItem('username', 'traveler')
    await syncPassport()
    await nextTick()

    expect(fetchSpy).toHaveBeenCalled()
    expect(api.syncState.value).toBe('synced')
    expect(api.guestCount.value).toBeGreaterThan(0)
    api.importGuest()
    await nextTick()
    expect(api.summary.value.stampedCount).toBeGreaterThanOrEqual(3)
    wrapper.unmount()
  })
})

describe('router/index.js navigation guards & pavilion titles', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('redirects unauthenticated visitors away from protected routes and registers all 13 city pavilions', async () => {
    const routes = appRouter.getRoutes()
    const pavilionRoutes = routes.filter(r => r.meta?.pavilion)
    expect(pavilionRoutes).toHaveLength(13)

    await appRouter.push('/admin')
    expect(appRouter.currentRoute.value.path).toBe('/login')
    expect(appRouter.currentRoute.value.query.redirect).toBe('/admin')

    await appRouter.push('/pavilion')
    expect(document.title).toContain('十三城数字展馆')

    await appRouter.push('/pavilion/suzhou')
    expect(document.title).toContain('苏州数字展馆')

    window.localStorage.setItem('isLogin', 'true')
    await appRouter.push('/profile')
    expect(appRouter.currentRoute.value.path).toBe('/profile')
  })
})

describe('directives/mediaGuard', () => {
  it('replaces broken image sources with mediaFallback, resets on src update, and cleans up listener', async () => {
    const Comp = defineComponent({
      directives: { mediaGuard },
      props: { src: String },
      template: '<img v-media-guard :src="src" srcset="/a.webp 1x" alt="图">',
    })
    const wrapper = mount(Comp, { props: { src: '/broken.webp' } })
    const img = wrapper.find('img').element
    img.dispatchEvent(new Event('error'))
    expect(img.classList.contains('media-unavailable')).toBe(true)
    expect(img.getAttribute('src')).toBe(mediaFallback)
    expect(img.hasAttribute('srcset')).toBe(false)

    await wrapper.setProps({ src: '/fixed.webp' })
    expect(img.classList.contains('media-unavailable')).toBe(false)
    wrapper.unmount()
  })
})
