<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { hallDirectory, trails } from '@/data/atlas/pavilionTrails'
import PavilionTrail from '@/components/PavilionTrail.vue'

const route = useRoute()
const byTheme = computed(() => route.query.by === 'theme')
function hallCoverSrc(hall) {
  if (hall.id === 'wuxi') return '/images/atlas/entries/wuxi-zisha-catalog-cover.webp'
  return hall.stops[0].image.src
}
function hallCoverAlt(hall) {
  if (hall.id === 'wuxi') return '宜兴紫砂南瓜形提梁壶，器身浮雕瓜叶藤蔓纹理'
  return hall.stops[0].image.alt
}
</script>

<template>
  <main class="directory">
    <div class="sheet">
      <header>
        <div>
          <RouterLink class="parent" to="/culture">← 走进江苏</RouterLink>
          <h1>十三城数字展馆</h1>
        </div>
        <nav aria-label="选择浏览方式">
          <RouterLink to="/pavilion" :aria-current="!byTheme ? 'page' : undefined">按城市</RouterLink>
          <RouterLink to="/pavilion?by=theme" :aria-current="byTheme ? 'page' : undefined">按主题</RouterLink>
        </nav>
      </header>
      <div v-if="byTheme">
        <PavilionTrail v-for="trail in trails" :key="trail.title" :trail="trail" />
      </div>
      <div v-else class="halls">
        <article v-for="hall in hallDirectory" :key="hall.id">
          <RouterLink :to="hall.path" class="cover">
            <span class="cover-frame">
              <img v-media-guard :src="hallCoverSrc(hall)" :style="{ objectPosition: hall.stops[0].position }" :alt="hallCoverAlt(hall)" loading="lazy">
            </span>
            <h2><span>{{ hall.name }}</span>{{ hall.title }}<i aria-hidden="true">→</i></h2>
          </RouterLink>
          <nav :aria-label="hall.name + '图录'">
            <RouterLink v-for="stop in hall.stops" :key="stop.id" :to="stop.to">{{ stop.title }}</RouterLink>
          </nav>
        </article>
      </div>
    </div>
  </main>
</template>

<style scoped>
.directory { padding: var(--brand-nav-height) 0 64px; background: var(--surface-paper-warm); color: var(--brand-ink); }
.sheet { width: min(90%,1200px); margin-inline: auto; }
header, header nav, h2 { display: flex; align-items: center; }
header { justify-content: space-between; align-items: end; gap: 26px; flex-wrap: wrap; padding: 40px 0 28px; }
.directory a { color: inherit; text-decoration: none; }
.directory a:hover { color: var(--brand-red); }
.directory a:focus-visible { outline: 2px solid var(--brand-red); outline-offset: 5px; }
.directory .parent { color: var(--brand-deep-green); font: 16px/1.6 var(--brand-serif); }
h1 { font: 400 clamp(36px,4.6vw,60px)/1.18 var(--brand-display); letter-spacing: .06em; margin: 17px 0 0; }
header nav { gap: 28px; font: 20px/1.5 var(--brand-serif); }
header nav a { padding: 8px 2px; border-bottom: 3px solid transparent; }
header nav a[aria-current] { color: var(--brand-red); border-color: currentColor; }
.halls { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 42px 32px; padding-top: 32px; border-top: 1px solid var(--border-control); }
.cover, .cover img { display: block; width: 100%; }
.cover-frame { display: block; overflow: hidden; border: 1px solid color-mix(in srgb, var(--border-subtle) 75%, transparent); background: var(--surface-inset); }
.cover img { aspect-ratio: 1.6; object-fit: cover; filter: saturate(0.94) contrast(0.99); transition: transform 480ms var(--ease-panel); }
.cover:hover img { transform: scale(1.03); }
@media (prefers-reduced-motion: reduce) { .cover img { transition: none; } .cover:hover img { transform: none; } }
h2 { gap: 16px; font: 500 clamp(24px,2.2vw,32px)/1.4 var(--brand-serif); margin: 16px 0 6px; letter-spacing: .05em; }
h2 span { color: var(--brand-red); padding-right: 14px; border-right: 1px solid var(--border-control); font: 18px/1.15 var(--brand-serif); }
h2 i { font: 24px Georgia,serif; margin-left: auto; color: var(--brand-red); }
article nav { display: flex; flex-wrap: wrap; gap: 0 14px; font: 15px/2.1 var(--brand-serif); color: var(--ink-secondary); }
@media (max-width: 1020px) {
  .halls { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 28px 20px; }
}
@media (max-width: 640px) {
  header { padding: 26px 0 0; gap: 12px; }
  header nav { font-size: 18px; }
  h1 { margin-top: 10px; }
  .halls { grid-template-columns: 1fr; padding-top: 22px; }
  h2 { margin-top: 10px; }
  article nav { column-gap: 12px; }
}
</style>
