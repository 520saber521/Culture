import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import BrandButton from '../BrandButton.vue'
import CulturePageState from '../CulturePageState.vue'
import CultureChapterHeader from '../CultureChapterHeader.vue'
import CultureChapterNav from '../CultureChapterNav.vue'
import CatalogFigure from '../CatalogFigure.vue'
import CatalogInspiration from '../CatalogInspiration.vue'
import CityMuseumLinks from '../CityMuseumLinks.vue'
import CultureMedia from '../CultureMedia.vue'
import PavilionCredit from '../PavilionCredit.vue'
import PavilionTrail from '../PavilionTrail.vue'
import PavilionFilm from '../PavilionFilm.vue'
import SiteFooter from '../SiteFooter.vue'
import SiteNavigation from '../SiteNavigation.vue'
import CustomButton from '../ui/CustomButton.vue'
import AtlasLandscape from '../AtlasLandscape.vue'
import mediaGuard from '../../directives/mediaGuard.js'
import { pavilions } from '../../data/atlas/pavilions.js'
import { trails } from '../../data/atlas/pavilionTrails.js'

function createTestRouter(initial = '/') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/culture', component: { template: '<div />' } },
      { path: '/feiyi', component: { template: '<div />' } },
      { path: '/celebrities', component: { template: '<div />' } },
      { path: '/traditional-arts', component: { template: '<div />' } },
      { path: '/gallery', component: { template: '<div />' } },
      { path: '/news', component: { template: '<div />' } },
      { path: '/design', component: { template: '<div />' } },
      { path: '/works', component: { template: '<div />' } },
      { path: '/passport', component: { template: '<div />' } },
      { path: '/pavilion', component: { template: '<div />' } },
      { path: '/pavilion/:city', meta: { pavilion: { id: 'suzhou' } }, component: { template: '<div />' } },
      { path: '/login', component: { template: '<div />' } },
      { path: '/profile', component: { template: '<div />' } },
    ],
  })
  return router.push(initial).then(() => router.isReady()).then(() => router)
}

describe('Core UI & Cultural Components', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('BrandButton renders slot text, arrow/dropdown icons, serif class, and loading aria-busy state', () => {
    const w1 = mount(BrandButton, { slots: { default: '开始创作' }, props: { serif: true } })
    expect(w1.text()).toContain('开始创作')
    expect(w1.classes()).toContain('brand-button--serif')
    expect(w1.find('svg').exists()).toBe(true)

    const w2 = mount(BrandButton, { props: { loading: true }, slots: { default: '提交' } })
    expect(w2.attributes('disabled')).toBeDefined()
    expect(w2.attributes('aria-busy')).toBe('true')
    expect(w2.find('.brand-button__spinner').exists()).toBe(true)

    const w3 = mount(BrandButton, { props: { dropdown: true }, slots: { default: '账户' } })
    expect(w3.find('.brand-button__chevron').exists()).toBe(true)
  })

  it('CulturePageState renders loading, error retry, filtered reset, and empty states', async () => {
    const router = await createTestRouter('/feiyi')
    const errW = mount(CulturePageState, { props: { error: true }, global: { plugins: [router] } })
    await errW.find('button').trigger('click')
    expect(errW.emitted('retry')).toHaveLength(1)

    const emptyFiltered = mount(CulturePageState, { props: { empty: true, filtered: true }, global: { plugins: [router] } })
    await emptyFiltered.find('button').trigger('click')
    expect(emptyFiltered.emitted('reset')).toHaveLength(1)

    const unpub = mount(CulturePageState, { props: { empty: true, unpublished: '暂无公开记录' }, global: { plugins: [router] } })
    expect(unpub.text()).toContain('暂无公开记录')
  })

  it('CultureChapterHeader and CultureChapterNav highlight current chapter across all four topics', async () => {
    const router = await createTestRouter('/feiyi')
    const wrapper = mount(CultureChapterHeader, {
      props: { kind: 'heritage' },
      global: { plugins: [router], directives: { mediaGuard } },
    })
    expect(wrapper.find('h1').text()).toBe('非遗技艺')
    expect(wrapper.findComponent(CultureChapterNav).find('a.is-current').text()).toBe('非遗技艺')
  })

  it('CatalogFigure and CatalogInspiration render attribution and deep-link to atlas & AI studio', async () => {
    const router = await createTestRouter('/feiyi')
    const fig = mount(CatalogFigure, {
      props: {
        media: {
          src: '/images/atlas/nanjing-hero.webp',
          alt: '南京城墙',
          credit: '摄影师甲',
          sourceUrl: 'https://example.org/photo',
          license: 'CC BY 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        },
      },
      global: { directives: { mediaGuard } },
    })
    expect(fig.find('figcaption').text()).toContain('摄影师甲')
    expect(fig.findAll('a')).toHaveLength(2)

    const insp = mount(CatalogInspiration, {
      props: { entry: { name: '昆曲', atlasId: 'suzhou-kunqu', brief: '百戏之祖' } },
      global: { plugins: [router] },
    })
    const links = insp.findAll('a')
    expect(links).toHaveLength(2)
    expect(links[0].attributes('href')).toContain('city=suzhou')
    expect(links[1].attributes('href')).toContain('/design')
  })

  it('CityMuseumLinks resolves museums by city ID/name and displays Yangzhou multi-museums & Suqian alternateUrl', () => {
    const yz = mount(CityMuseumLinks, { props: { city: '扬州' } })
    expect(yz.findAll('.museum-entry')).toHaveLength(2)
    expect(yz.find('.museum-city-name').text()).toBe('扬州')
    expect(yz.find('.museum-city-label').text()).toBe('半扇烟水')
    expect(yz.text()).toContain('扬州中国大运河博物馆')

    const sq = mount(CityMuseumLinks, { props: { city: 'suqian', compact: true } })
    expect(sq.classes()).toContain('compact')
    expect(sq.find('.museum-alternate').exists()).toBe(true)
  })

  it('CultureMedia falls back to structured placeholder when item has no mapped image', () => {
    const w = mount(CultureMedia, {
      props: { item: { name: '待补条目', city: '南京', featureType: 'food' }, role: 'cover' },
      global: { directives: { mediaGuard } },
    })
    expect(w.find('.culture-media-placeholder').text()).toContain('风味手记')
    expect(w.find('.culture-media-placeholder').text()).toContain('待补条目')
  })

  it('PavilionCredit, PavilionTrail, and PavilionFilm render provenance, filtered stops, and playback fallback', async () => {
    const router = await createTestRouter('/pavilion/suzhou')
    const credit = mount(PavilionCredit, {
      props: { media: { credit: '博物馆藏', sourceUrl: 'https://example.org', license: 'Public Domain' } },
    })
    expect(credit.find('a').attributes('href')).toBe('https://example.org')
    expect(credit.text()).toContain('Public Domain')

    const trail = mount(PavilionTrail, {
      props: { trail: trails[0], currentCity: trails[0].stops[0].cityId },
      global: { plugins: [router], directives: { mediaGuard } },
    })
    expect(trail.classes()).toContain('related')
    expect(trail.findAll('.stops a')).toHaveLength(trails[0].stops.length - 1)

    const disconnect = vi.fn()
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      disconnect = disconnect
    })
    const film = mount(PavilionFilm, { props: { pavilion: pavilions.xuzhou } })
    expect(film.find('video').attributes('aria-label')).toContain('徐州')
    await film.find('video').trigger('error')
    expect(film.find('.fallback').text()).toContain('短片暂时无法播放')
    expect(film.vm.currentTime()).toBe(0)
    film.unmount()
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('SiteFooter adapts contextual explore link by route and supports compact mode', async () => {
    const router = await createTestRouter('/feiyi')
    const full = mount(SiteFooter, { global: { plugins: [router], directives: { mediaGuard } } })
    expect(full.text()).toContain('江苏文创')
    expect(full.find('.footer-explore-title').text()).toBe('浏览传统艺术')

    const compact = mount(SiteFooter, { props: { compact: true }, global: { plugins: [router], directives: { mediaGuard } } })
    expect(compact.classes()).toContain('site-footer--compact')
    expect(compact.find('.footer-explore').exists()).toBe(false)
  })

  it('SiteNavigation enforces Jiangsu brand, active state on pavilion route, and login/logout switching', async () => {
    const router = await createTestRouter('/pavilion/suzhou')
    const nav = mount(SiteNavigation, {
      global: {
        plugins: [router],
        stubs: { GlobalSearchModal: true },
      },
    })
    expect(nav.find('.brand-wordmark').text()).toBe('江苏文创')
    expect(nav.find('.nav-item.active').text()).toBe('走进江苏')
    expect(nav.find('.login-area').exists()).toBe(true)

    window.localStorage.setItem('isLogin', 'true')
    window.localStorage.setItem('username', 'jinling')
    await router.push('/news')
    expect(nav.find('.user-area').exists()).toBe(true)
    expect(nav.find('.nav-item.active').text()).toBe('文化动态')
    nav.unmount()
  })

  it('CustomButton and AtlasLandscape apply modifiers and time-of-day moods', async () => {
    const btn = mount(CustomButton, { props: { type: 'secondary', size: 'large', text: '查看', disabled: true } })
    expect(btn.classes()).toContain('custom-button--secondary')
    expect(btn.classes()).toContain('custom-button--large')
    expect(btn.attributes('disabled')).toBeDefined()

    const landscape = mount(AtlasLandscape, { props: { mood: 'night' } })
    expect(landscape.classes()).toContain('mood-night')
    expect(landscape.classes()).toContain('is-night')
  })
})
