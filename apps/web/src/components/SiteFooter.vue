<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { cultureChapters } from '@/data/cultureChapters'

defineProps({
  compact: Boolean,
})

const cultureLinks = [
  ...cultureChapters.map(chapter =>
    chapter.key === 'city' ? { ...chapter, title: '走进江苏' } : chapter
  ),
  { key: 'passport', to: '/passport', title: '文化护照' },
  { key: 'news', to: '/news', title: '文化动态' },
]
const myWorksLink = { to: '/works', title: '我的作品' }
const creationLinks = [
  { to: '/design', title: '参与创作' },
  myWorksLink,
]

const linkGroups = [
  { key: 'culture', title: '文化图鉴', links: cultureLinks },
  { key: 'creation', title: '创作空间', links: creationLinks },
]

const compactLinks = [
  ...cultureLinks.filter(chapter => chapter.key === 'city' || chapter.key === 'works'),
  myWorksLink,
]

const exploreCulture = { to: '/culture', title: '走进江苏各地' }
const exploreLinks = {
  '/culture': { to: '/feiyi', title: '看看江苏的非遗技艺' },
  '/feiyi': { to: '/traditional-arts', title: '浏览传统艺术' },
  '/intangible-heritage': { to: '/traditional-arts', title: '浏览传统艺术' },
  '/celebrities': { to: '/traditional-arts', title: '浏览传统艺术' },
  '/traditional-arts': { to: '/gallery', title: '翻阅影像作品' },
  '/gallery': { to: '/design', title: '打开创作台' },
  '/news': { to: '/culture', title: '走进江苏各地' },
  '/works': { to: '/gallery', title: '看看影像作品' },
}

const route = useRoute()
const exploreLink = computed(() => exploreLinks[route.matched[0]?.path] ?? exploreCulture)

function returnToTop() {
  window.scrollTo({ top: 0, behavior: 'instant' })
}
</script>

<template>
  <footer class="site-footer" :class="{ 'site-footer--compact': compact }">
    <div class="footer-inner">
      <div class="footer-main">
        <div class="footer-brand">
          <RouterLink to="/" class="footer-identity" aria-label="江苏文创 · 首页">
            <span class="footer-seal" aria-hidden="true">江<br>苏</span>
            <span class="footer-wordmark">江苏文创</span>
          </RouterLink>
          <p v-if="!compact" class="footer-tagline">AI 文化设计平台</p>
          <img v-media-guard
            v-if="compact"
            class="footer-vignette"
            src="/images/culture/water-town-cover.webp"
            alt=""
            width="180"
            height="120"
            loading="lazy"
            decoding="async"
          >
          <RouterLink v-else :to="exploreLink.to" class="footer-explore">
            <img v-media-guard
              class="footer-explore-art"
              src="/images/culture/water-town-cover.webp"
              alt=""
              width="180"
              height="120"
              loading="lazy"
              decoding="async"
            >
            <span class="footer-explore-copy">
              <span class="footer-explore-label">继续探索</span>
              <span class="footer-explore-title">{{ exploreLink.title }}</span>
            </span>
            <span class="footer-explore-arrow" aria-hidden="true">→</span>
          </RouterLink>
        </div>

        <nav class="footer-nav" aria-label="页脚导航">
          <template v-if="compact">
            <RouterLink v-for="link in compactLinks" :key="link.to" :to="link.to">
              {{ link.title }}
            </RouterLink>
          </template>
          <template v-else>
            <div
              v-for="group in linkGroups"
              :key="group.key"
              class="footer-group"
              :class="{ 'footer-group--culture': group.key === 'culture' }"
            >
              <h2>{{ group.title }}</h2>
              <ul>
                <li v-for="link in group.links" :key="link.to">
                  <RouterLink :to="link.to">{{ link.title }}</RouterLink>
                </li>
              </ul>
            </div>
          </template>
        </nav>
      </div>

      <div v-if="!compact" class="footer-colophon">
        <small>© 江苏文创</small>
        <button type="button" class="footer-top" @click="returnToTop">
          返回顶部 <span aria-hidden="true">↑</span>
        </button>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  border-top: 1px solid var(--brand-line);
  background: var(--brand-overlay);
  color: var(--brand-ink);
  font: 14px/1.5 var(--brand-sans);
}

.footer-inner {
  max-width: 1440px;
  margin-inline: auto;
  padding-inline: var(--brand-gutter);
}

.footer-colophon {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}

.footer-main {
  align-items: start;
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: 24px clamp(24px, 6vw, 96px);
  padding-block: 32px 28px;
}

.footer-tagline {
  margin: 2px 0 14px;
  color: var(--brand-muted);
  font-size: 13px;
}

.footer-explore {
  display: grid;
  grid-template-columns: clamp(64px, 8vw, 108px) minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  max-width: 410px;
  padding: 5px 12px 5px 5px;
  border: 1px solid var(--brand-line);
  background: color-mix(in srgb, var(--brand-gold) 7%, var(--brand-overlay));
  color: inherit;
  text-decoration: none;
}

.footer-explore:hover,
.footer-explore:focus-visible {
  border-color: var(--brand-red);
  color: var(--brand-red);
}

.footer-explore-art {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 3 / 2;
  object-fit: cover;
}

.footer-explore-copy {
  display: grid;
  gap: 3px;
}

.footer-explore-label {
  color: var(--brand-muted);
  font-size: 12px;
}

.footer-explore-title {
  font: 600 16px/1.35 var(--brand-serif);
}

.footer-explore-arrow {
  color: var(--brand-red);
  padding-inline-start: 9px;
  border-inline-start: 1px solid var(--brand-line);
}

.footer-vignette {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 3 / 2;
  object-fit: cover;
  border: 1px solid var(--brand-line);
  padding: 3px;
}

.footer-identity {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  color: inherit;
  text-decoration: none;
}

.footer-seal {
  display: grid;
  place-items: center;
  width: 30px;
  height: 36px;
  border: 1px solid var(--brand-red);
  border-radius: 2px;
  color: var(--brand-red);
  font: 14px/1 var(--brand-serif);
  text-align: center;
}

.footer-wordmark {
  font: 28px/1 var(--brand-display);
  letter-spacing: .06em;
  white-space: nowrap;
}

.footer-nav {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 16px;
}

.footer-group {
  border-left: 1px solid var(--brand-line);
  padding-inline-start: clamp(12px, 2vw, 24px);
}

.footer-group h2 {
  margin: 0 0 4px;
  color: var(--brand-ink);
  font: 600 16px/1.4 var(--brand-serif);
}

.footer-group ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.footer-group--culture ul {
  display: grid;
  grid-template-columns: repeat(2, minmax(max-content, 1fr));
  column-gap: 8px;
}

.footer-nav a {
  display: inline-flex;
  align-items: center;
  min-height: 34px;
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
}

.footer-nav a:hover,
.footer-nav a:focus-visible,
.footer-nav a[aria-current="page"] {
  color: var(--brand-red);
  text-decoration: underline;
  text-underline-offset: .35em;
}

.site-footer :is(a, button):focus-visible {
  outline: 2px solid var(--brand-red);
  outline-offset: 2px;
}

.footer-colophon {
  gap: 4px 16px;
  min-height: 48px;
  border-top: 1px solid var(--brand-line);
  color: var(--brand-muted);
  font-size: 12px;
}

.footer-colophon small { font-size: inherit; }

.footer-top {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 2px 0 8px;
  border: 0;
  background: transparent;
  color: var(--brand-ink);
  font: inherit;
  cursor: pointer;
}

.footer-top:hover,
.footer-top span { color: var(--brand-red); }

.site-footer--compact .footer-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0 12px;
  padding-block: 0;
}

.site-footer--compact .footer-brand {
  display: flex;
  align-items: center;
  gap: 16px;
}

.site-footer--compact .footer-vignette {
  width: 54px;
  height: 36px;
  padding: 2px;
}

.site-footer--compact .footer-wordmark { font-size: 20px; }
.site-footer--compact .footer-seal { display: none; }
.site-footer--compact .footer-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0 clamp(8px, 2vw, 32px);
  font-size: 13px;
}
.site-footer--compact .footer-nav a { min-height: 44px; }

@media (max-width: 600px) {
  .footer-main {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
    padding-block: 20px 12px;
  }
  .footer-explore { max-width: none; }
  .footer-wordmark { font-size: 24px; }
  .footer-nav { font-size: 13px; }
  .footer-nav a { min-height: 44px; }
  .site-footer--compact .footer-brand { gap: 8px; }
  .site-footer--compact .footer-vignette {
    width: 42px;
    height: 28px;
  }
}

@media (max-width: 389px) {
  .site-footer--compact .footer-vignette { display: none; }
}

@media (max-width: 360px) {
  .site-footer--compact .footer-nav { font-size: 12px; }
  .site-footer--compact .footer-wordmark { font-size: 18px; }
}
</style>
