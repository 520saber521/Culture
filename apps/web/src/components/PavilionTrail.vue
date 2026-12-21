<script setup>
import { computed } from 'vue'

const props = defineProps({
  trail: { type: Object, required: true },
  currentCity: { type: String, default: '' },
})
const stops = computed(() => props.trail.stops.filter(stop => stop.cityId !== props.currentCity))
</script>

<template>
  <section class="trail" :class="{ related: currentCity }" :aria-label="trail.title">
    <div class="description">
      <RouterLink v-if="currentCity" class="all" to="/pavilion?by=theme">跨城看展　↗</RouterLink>
      <h3>{{ trail.title }}</h3>
      <p>{{ trail.lead }}</p>
    </div>
    <nav class="stops" :aria-label="trail.title + '相关展品'">
      <RouterLink v-for="stop in stops" :key="stop.cityId" :to="stop.to">
        <img v-media-guard loading="lazy" :src="stop.image.src" :style="{ objectPosition: stop.position }" :alt="stop.image.alt">
        <span>{{ stop.city }}</span>{{ stop.title }}
      </RouterLink>
    </nav>
  </section>
</template>

<style scoped>
.trail { display: grid; grid-template-columns: 22% 1fr; gap: 4%; padding: 32px 0; border-top: 1px solid var(--border-subtle); }
.related { grid-template-columns: 28% 1fr; margin-top: 48px; padding-bottom: 0; }
.description { align-self: center; }
.trail h3 { margin: 0 0 10px; font: 500 28px/1.4 var(--brand-serif); letter-spacing: .06em; }
.trail p { margin: 0; color: var(--ink-secondary); font: 16px/1.85 var(--brand-serif); }
.trail .all { display: inline-block; color: var(--brand-red); font: 14px/1.6 var(--brand-serif); letter-spacing: .1em; margin-bottom: 10px; }
.stops { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 20px; }
.related .stops { grid-template-columns: repeat(3,minmax(0,1fr)); }
.trail a { text-decoration: none; color: inherit; font: 18px/1.55 var(--brand-serif); }
.trail a:hover { color: var(--brand-red); }
.trail a:focus-visible { outline: 2px solid var(--brand-red); outline-offset: 4px; }
.trail img { display: block; width: 100%; aspect-ratio: 1.48; object-fit: cover; background: var(--border-subtle); margin-bottom: 12px; }
.trail span { color: var(--brand-deep-green); margin-right: 9px; font: 14px/1.6 var(--brand-sans); }
@media (max-width: 960px) {
  .trail { display: block; }
  .description { margin-bottom: 18px; }
  .trail h3 { font-size: 24px; margin-bottom: 6px; }
  .trail a { font-size: 16px; }
  .stops { gap: 16px; }
}
@media (max-width: 620px) {
  .trail { padding-top: 24px; }
  .related { margin-top: 28px; }
  .stops { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 18px 12px; }
  .related .stops { gap: 10px; }
  .related .stops a { font-size: clamp(13px,3.65vw,16px); }
  .trail span { display: block; font-size: 13px; }
  .trail img { aspect-ratio: 1.25; margin-bottom: 6px; }
}
</style>
