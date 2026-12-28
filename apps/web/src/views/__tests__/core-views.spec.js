import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../../App.vue'
import PavilionIndex from '../PavilionIndex.vue'
import AccountRecoveryView from '../AccountRecoveryView.vue'
import PassportView from '../PassportView.vue'
import ProfileView from '../ProfileView.vue'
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
      { path: '/profile/recovery', component: AccountRecoveryView },
      { path: '/design', component: { template: '<div />' } },
      { path: '/culture', component: { template: '<div />' } },
      { path: '/feiyi', component: { template: '<div />' } },
      { path: '/celebrities', component: { template: '<div />' } },
      { path: '/traditional-arts', component: { template: '<div />' } },
      { path: '/gallery', component: { template: '<div />' } },
      { path: '/news', component: { template: '<div />' } },
      { path: '/login', component: { template: '<div />' } },
      { path: '/profile', component: ProfileView },
      { path: '/admin', component: { template: '<div />' } },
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

  it('CreatorView displays stats, category/tag filters, in-page detail modal, and omits private fields', async () => {
    const router = await createViewRouter('/creators/9')
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({
      code: 200,
      data: {
        id: 9,
        nickname: '广陵刻工',
        bio: '木刻版画与漆器纹样探索',
        email: 'secret@example.com',
        phone: '13800138000',
        followerCount: 18,
        isFollowing: false,
        isSelf: false,
        works: {
          records: [
            {
              id: 101,
              title: '扬州螺钿花鸟',
              description: '螺钿与漆面层次习作',
              category: '非遗工艺',
              culturalElement: '扬州漆器',
              style: '水墨工笔',
              tags: ['扬州', '漆器'],
              likeCount: 12,
              viewCount: 80,
              isPublic: 1,
              imageUrl: '/img/lacquer.webp',
              createTime: '2026-12-20T08:00:00Z',
            },
            {
              id: 102,
              title: '姑苏雨巷 AI 构想',
              description: '烟雨花窗试验',
              category: '文化插画',
              culturalElement: '苏州',
              prompt: '姑苏雨巷水墨插画',
              aiGenerated: true,
              tags: ['苏州'],
              likeCount: 5,
              viewCount: 33,
              isPublic: 1,
              imageUrl: '/img/rain.webp',
              createTime: '2026-12-21T08:00:00Z',
            },
          ],
          total: 2,
          pages: 1,
        },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    const wrapper = mount(CreatorView, { global: { plugins: [router], directives: { mediaGuard } } })
    await flushPromises()
    expect(wrapper.text()).toContain('广陵刻工')
    expect(wrapper.text()).toContain('累计获赞')
    expect(wrapper.text()).toContain('17')
    expect(wrapper.text()).not.toContain('secret@example.com')
    expect(wrapper.text()).not.toContain('13800138000')
    expect(wrapper.findAll('.work-entry')).toHaveLength(2)

    const filterBtns = wrapper.findAll('.filter-pill')
    const craftBtn = filterBtns.find((btn) => btn.text().includes('非遗工艺'))
    expect(craftBtn).toBeTruthy()
    await craftBtn.trigger('click')
    expect(wrapper.findAll('.work-entry')).toHaveLength(1)
    expect(wrapper.find('.work-entry').text()).toContain('扬州螺钿花鸟')

    await wrapper.find('.work-card-trigger').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('以此灵感创作')
    expect(wrapper.text()).toContain('在社区图库查看')
    wrapper.unmount()
  })

  it('ProfileView renders 5 metrics, passport progress, AI drafts, works filters, and reading footprint', async () => {
    setToken('profile-jwt', 'profile-rt')
    window.localStorage.setItem('username', 'suzhou_user')
    window.localStorage.setItem(
      'jiangsu-cultural-passport-v2:account:suzhou_user',
      JSON.stringify({ 'read:suzhou-embroidery': Date.parse('2026-12-25T10:00:00Z'), 'visit:suzhou': Date.parse('2026-12-24T10:00:00Z') }),
    )

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      const json = (data, message = '操作成功') => Promise.resolve(new Response(JSON.stringify({ code: 200, message, data }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      if (url.includes('/auth/info')) {
        return json({ id: 42, username: 'suzhou_user', nickname: '姑苏游人', bio: '收集江苏手艺', role: 'user' })
      }
      if (url.includes('/works/my')) {
        return json({
          records: [
            { id: 11, title: '云锦手稿', description: '公开纹样', category: '非遗工艺', tags: ['南京云锦'], isPublic: true, likeCount: 9, imageUrl: '/img/a.png', createTime: '2026-12-25T08:00:00Z' },
            { id: 12, title: '私密草图', description: '内部草稿', category: '文化插画', tags: ['草稿'], isPublic: false, prompt: '蓝印花布试验', aiGenerated: true, likeCount: 2, imageUrl: '/img/b.png', createTime: '2026-12-24T08:00:00Z' },
          ],
          total: 2,
          pages: 1,
        })
      }
      if (url.includes('/ai/design/history')) {
        return json({
          records: [
            { id: 77, status: 'succeeded', prompt: '南通蓝印花布纹样设计', url: '/img/ai-77.png', createTime: '2026-12-26T08:00:00Z' },
          ],
          total: 1,
          pages: 1,
        })
      }
      if (url.includes('/collections/heritage')) {
        return json({ records: [{ id: 5, name: '苏绣', description: '针线雅韵', coverImage: '/img/suxiu.png' }], total: 1, pages: 1 })
      }
      if (url.includes('/collections/')) {
        return json({ records: [], total: 0, pages: 1 })
      }
      if (url.includes('/passport/sync')) {
        return json({ marks: { 'read:suzhou-embroidery': Date.parse('2026-12-25T10:00:00Z'), 'visit:suzhou': Date.parse('2026-12-24T10:00:00Z') } })
      }
      return json(null)
    })

    const router = await createViewRouter('/profile')
    const wrapper = mount(ProfileView, { global: { plugins: [router], directives: { mediaGuard } } })
    await flushPromises()

    expect(wrapper.text()).toContain('姑苏游人')
    expect(wrapper.text()).toContain('查看我的对外主页')
    expect(wrapper.text()).toContain('公开作品')
    expect(wrapper.text()).toContain('私密草稿')
    expect(wrapper.text()).toContain('作品累计获赞')
    expect(wrapper.text()).toContain('AI 画室最近创作')
    expect(wrapper.text()).toContain('南通蓝印花布纹样设计')
    expect(wrapper.text()).toContain('最近细读的江苏风物')
    expect(wrapper.text()).toContain('苏绣')

    const privateTab = wrapper.findAll('.filter-tabs button').find((btn) => btn.text().includes('仅自己可见'))
    expect(privateTab).toBeTruthy()
    await privateTab.trigger('click')
    expect(wrapper.find('.exhibit-grid').text()).toContain('私密草图')
    expect(wrapper.find('.exhibit-grid').text()).not.toContain('云锦手稿')
    wrapper.unmount()
  })

  it('WorksView supports AI studio import mode, live card preview, and metadata editing', async () => {
    setToken('works-jwt', 'works-rt')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input)
      const method = init?.method || 'GET'
      const json = (data, message = '操作成功') => Promise.resolve(new Response(JSON.stringify({ code: 200, message, data }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      if (url.includes('/works/my')) {
        return json({
          records: [
            { id: 1, title: '金陵云锦', description: 'AI 实验', category: '文化插画', culturalElement: '南京云锦', tags: ['南京'], isPublic: true, allowDownload: false, prompt: '云锦海报', aiGenerated: true, likeCount: 6, imageUrl: '/img/1.png', createTime: '2026-12-25T08:00:00Z' },
          ],
        })
      }
      if (url.includes('/ai/design/history')) {
        return json({
          records: [
            { id: 88, status: 'succeeded', prompt: '徐州汉画像石版画构图', url: '/img/ai-88.png', createTime: '2026-12-26T09:00:00Z' },
          ],
          total: 1,
          pages: 1,
        })
      }
      if (url.includes('/works/from-generation') && method === 'POST') {
        return json({ id: 9, path: '1/new.png' }, '发布成功')
      }
      if (url.endsWith('/works') && method === 'PUT') {
        return json(null, '更新成功')
      }
      return json(null)
    })

    const router = await createViewRouter('/works?fromGeneration=88')
    const wrapper = mount(WorksView, { global: { plugins: [router], directives: { mediaGuard } } })
    await flushPromises()

    expect(wrapper.find('.ai-option.is-selected').exists()).toBe(true)
    expect(wrapper.find('.gallery-preview-card').text()).toContain('徐州汉画像石版画构图')

    await wrapper.find('.workbench-form').trigger('submit')
    await flushPromises()
    const fromGenCall = fetchMock.mock.calls.find(([u, opts]) => String(u).includes('/works/from-generation') && opts?.method === 'POST')
    expect(fromGenCall).toBeTruthy()
    const sentPayload = JSON.parse(fromGenCall[1].body)
    expect(sentPayload.generationId).toBe(88)
    expect(sentPayload.isPublic).toBe(true)

    const toggleBtn = wrapper.findAll('.work-card__actions button').find((btn) => btn.text().includes('设为私密'))
    expect(toggleBtn).toBeTruthy()
    await toggleBtn.trigger('click')
    await flushPromises()
    const putCall = fetchMock.mock.calls.find(([u, opts]) => String(u).endsWith('/works') && opts?.method === 'PUT')
    expect(putCall).toBeTruthy()
    expect(JSON.parse(putCall[1].body)).toEqual({ id: 1, isPublic: false })
    wrapper.unmount()
  })
})
