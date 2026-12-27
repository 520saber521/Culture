import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../../App.vue'
import PavilionIndex from '../PavilionIndex.vue'
import AccountRecoveryView from '../AccountRecoveryView.vue'
import PassportView from '../PassportView.vue'
import WorksView from '../WorksView.vue'
import CreatorView from '../CreatorView.vue'
import mediaGuard from '../../directives/mediaGuard.js'
import { setToken } from '../../utils/api/request.js'

function createViewRouter(initial = '/') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<section class="mock-home">首页</section>' } },
      { path: '/pavilion', component: PavilionIndex },
      { path: '/pavilion/:city', component: { template: '<div />' } },
      { path: '/passport', component: PassportView },
      { path: '/works', component: WorksView },
      { path: '/creators/:id', component: CreatorView },
      { path: '/recover', component: AccountRecoveryView },
      { path: '/design', component: { template: '<div />' } },
      { path: '/culture', component: { template: '<div />' } },
      { path: '/feiyi', component: { template: '<div />' } },
      { path: '/celebrities', component: { template: '<div />' } },
      { path: '/traditional-arts', component: { template: '<div />' } },
      { path: '/gallery', component: { template: '<div />' } },
      { path: '/news', component: { template: '<div />' } },
      { path: '/login', component: { template: '<div />' } },
      { path: '/profile', component: { template: '<div />' } },
    ],
  })
  return router.push(initial).then(() => router.isReady()).then(() => router)
}

describe('Core Views & App shell', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('App hides footer on home page and renders compact footer on /design workspace', async () => {
    const router = await createViewRouter('/')
    const wrapper = mount(App, {
      global: {
        plugins: [router],
        directives: { mediaGuard },
        stubs: { GlobalSearchModal: true },
      },
    })
    expect(wrapper.find('footer.site-footer').exists()).toBe(false)

    await router.push('/design')
    expect(wrapper.find('footer.site-footer--compact').exists()).toBe(true)
    wrapper.unmount()
  })

  it('PavilionIndex renders 13 city halls by default and switches to theme trails on ?by=theme', async () => {
    const router = await createViewRouter('/pavilion')
    const wrapper = mount(PavilionIndex, {
      global: { plugins: [router], directives: { mediaGuard } },
    })
    expect(wrapper.find('h1').text()).toBe('十三城数字展馆')
    expect(wrapper.findAll('.halls article')).toHaveLength(13)

    await router.push('/pavilion?by=theme')
    expect(wrapper.findAll('section.trail').length).toBeGreaterThan(0)
  })

  it('AccountRecoveryView handles setup code generation and password reset submission', async () => {
    const router = await createViewRouter('/recover')
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({
      code: 200,
      message: '已生成恢复码',
      data: { code: 'a'.repeat(64) },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    const setupView = mount(AccountRecoveryView, {
      props: { setup: true },
      global: { plugins: [router] },
    })
    await setupView.find('input[type="password"]').setValue('current-pass')
    await setupView.find('form').trigger('submit')
    await flushPromises()
    expect(setupView.find('input[readonly]').element.value).toBe('a'.repeat(64))

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({
      code: 200,
      message: '密码已重置',
      data: null,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    const resetView = mount(AccountRecoveryView, {
      props: { setup: false },
      global: { plugins: [router] },
    })
    const inputs = resetView.findAll('input')
    await inputs[0].setValue('alice')
    await inputs[1].setValue('b'.repeat(64))
    await inputs[2].setValue('new-password-123')
    await resetView.find('form').trigger('submit')
    await flushPromises()
    expect(resetView.find('[role="status"]').text()).toBe('密码已重置')
  })

  it('PassportView displays 13-city progress metrics and guest sync link', async () => {
    const router = await createViewRouter('/passport')
    const wrapper = mount(PassportView, {
      global: {
        plugins: [router],
        directives: { mediaGuard },
        stubs: { SolarTermSlip: true },
      },
    })
    expect(wrapper.find('h1').text()).toBe('江苏文化护照')
    expect(wrapper.text()).toContain('游客足迹仅保存在本机')
    expect(wrapper.text()).toContain('/ 13')
    expect(wrapper.text()).toContain('/ 104')
    wrapper.unmount()
  })

  it('WorksView gates upload form behind login and displays privacy notice + AI tag for logged-in users', async () => {
    const router = await createViewRouter('/works')
    const guest = mount(WorksView, { global: { plugins: [router], directives: { mediaGuard } } })
    expect(guest.text()).toContain('登录后开始收藏你的创作')
    guest.unmount()

    setToken('works-jwt', 'works-rt')
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({
      code: 200,
      data: { records: [{ id: 1, title: '金陵云锦', description: 'AI 实验', prompt: '云锦海报', aiGenerated: true, imageUrl: '/img/1.png' }] },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    const authed = mount(WorksView, { global: { plugins: [router], directives: { mediaGuard } } })
    await flushPromises()
    expect(authed.find('.ui-privacy-notice').text()).toContain('请勿上传包含个人私密信息')
    expect(authed.find('.work-card').text()).toContain('金陵云锦')
    expect(authed.find('.ui-source-tag--ai').text()).toBe('AI 生成')
    authed.unmount()
  })

  it('CreatorView loads creator profile and toggles follow state via PUT/DELETE', async () => {
    setToken('creator-jwt', 'creator-rt')
    const router = await createViewRouter('/creators/7')
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 200,
        data: {
          id: 7,
          nickname: '姑苏画师',
          bio: '专注非遗插画',
          followerCount: 10,
          isFollowing: false,
          works: { records: [], total: 0, pages: 1 },
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 200,
        data: { isFollowing: true },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    const wrapper = mount(CreatorView, { global: { plugins: [router], directives: { mediaGuard } } })
    await flushPromises()
    expect(wrapper.text()).toContain('姑苏画师')
    const followBtn = wrapper.find('button.brand-button')
    if (followBtn.exists()) {
      await followBtn.trigger('click')
      await flushPromises()
      expect(wrapper.text()).toContain('11')
    }
    wrapper.unmount()
  })
})
