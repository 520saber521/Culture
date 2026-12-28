<template>
  <!-- Variant 1: Floating collapsible bookmark for Home hero corner -->
  <div v-if="variant === 'bookmark'" ref="rootRef" class="solar-bookmark" :class="{ 'is-open': open }">
    <button
      type="button"
      class="bookmark-trigger"
      :aria-expanded="open"
      aria-controls="home-solar-almanac"
      :aria-label="`今日节气：${today.term.name}，${today.term.heading}，点击展开江苏风物签`"
      @click="open = !open"
    >
      <span class="bookmark-seal" aria-hidden="true">{{ today.term.name }}</span>
      <span class="bookmark-meta">
        <small>{{ today.shortDateLabel }} · {{ today.shichen.name }}</small>
        <strong>{{ today.term.heading }}</strong>
      </span>
      <span class="bookmark-caret" aria-hidden="true">{{ open ? '×' : '▾' }}</span>
    </button>

    <article
      v-if="open"
      id="home-solar-almanac"
      class="slip-sheet slip-sheet--floating"
      aria-label="今日节气 · 江苏风物签"
    >
      <header class="slip-head">
        <div class="slip-date">
          <span class="slip-kicker">{{ isToday ? '今日节气' : '二十四节气' }}</span>
          <span class="slip-date-text">{{ isToday ? `${today.dateLabel} · ${today.dayInTermLabel}` : `${term.approx} · ${term.season}季` }}</span>
        </div>
        <div class="slip-pager" role="group" aria-label="切换节气">
          <button type="button" class="slip-icon-btn" aria-label="上一节气" @click="step(-1)">‹</button>
          <button v-if="!isToday" type="button" class="slip-today-btn" @click="resetToday">回今日</button>
          <button type="button" class="slip-icon-btn" aria-label="下一节气" @click="step(1)">›</button>
          <button type="button" class="slip-icon-btn slip-close-btn" aria-label="收起节气签" @click="open = false">×</button>
        </div>
      </header>

      <div class="slip-body">
        <div class="slip-banner">
          <div class="slip-seal-col">
            <span class="slip-seal">{{ term.name }}</span>
            <span v-if="term.festival" class="slip-festival">{{ term.festival }}</span>
            <span v-else class="slip-shichen">{{ today.shichen.name }}</span>
          </div>
          <figure class="slip-figure">
            <img v-media-guard :src="artwork.src" :alt="artwork.alt" loading="lazy" />
            <figcaption>{{ term.cityName }} · {{ term.itemTitle }}</figcaption>
          </figure>
        </div>

        <h3 class="slip-title">{{ term.heading }}</h3>
        <blockquote class="slip-poem">
          <p v-for="line in term.poem" :key="line">{{ line }}</p>
        </blockquote>
        <p class="slip-note">{{ term.note }}</p>
      </div>

      <footer class="slip-actions">
        <RouterLink class="slip-create" :to="term.designRoute" @click="open = false">以此风物创作 ↗</RouterLink>
        <RouterLink class="slip-explore" :to="term.atlasRoute" @click="open = false">走进{{ term.cityName }} ↗</RouterLink>
      </footer>
    </article>
  </div>

  <!-- Variant 2: Popover card used inside 3D CulturalAtlas -->
  <article
    v-else-if="variant === 'popover'"
    class="slip-sheet slip-sheet--popover"
    :class="{ 'is-dark': dark }"
    aria-label="今日节气 · 江苏风物签"
    data-atlas-scroll
  >
    <header class="slip-head">
      <div class="slip-date">
        <span class="slip-kicker">{{ isToday ? '今日节气' : '二十四节气' }}</span>
        <span class="slip-date-text">{{ isToday ? `${today.dateLabel} · ${today.dayInTermLabel}` : `${term.approx} · ${term.season}季` }}</span>
      </div>
      <div class="slip-pager" role="group" aria-label="切换节气">
        <button type="button" class="slip-icon-btn" aria-label="上一节气" @click="step(-1)">‹</button>
        <button v-if="!isToday" type="button" class="slip-today-btn" @click="resetToday">回今日</button>
        <button type="button" class="slip-icon-btn" aria-label="下一节气" @click="step(1)">›</button>
        <button type="button" class="slip-icon-btn slip-close-btn" aria-label="关闭节气签" @click="$emit('close')">×</button>
      </div>
    </header>

    <div class="slip-body">
      <div class="slip-banner">
        <div class="slip-seal-col">
          <span class="slip-seal">{{ term.name }}</span>
          <span v-if="term.festival" class="slip-festival">{{ term.festival }}</span>
          <span v-else class="slip-shichen">{{ term.moodName }}宜赏</span>
        </div>
        <figure class="slip-figure">
          <img v-media-guard :src="artwork.src" :alt="artwork.alt" loading="lazy" />
          <figcaption>{{ term.cityName }} · {{ term.itemTitle }}</figcaption>
        </figure>
      </div>

      <h3 class="slip-title">{{ term.heading }}</h3>
      <blockquote class="slip-poem">
        <p v-for="line in term.poem" :key="line">{{ line }}</p>
      </blockquote>
      <p class="slip-note">{{ term.note }}</p>
    </div>

    <footer class="slip-actions slip-actions--atlas">
      <RouterLink class="slip-create" :to="term.designRoute">以此风物创作 ↗</RouterLink>
      <button type="button" class="slip-link-btn" @click="$emit('open-entry', { cityId: term.cityId, itemId: term.itemId })">读此图鉴 ↗</button>
      <button type="button" class="slip-link-btn" @click="$emit('apply-mood', { mood: term.mood, season: seasonIdFromLabel(term.season), termName: term.name })">应季入画 · {{ term.season }}·{{ term.moodName }}</button>
    </footer>
  </article>

  <!-- Variant 3: Horizontal editorial almanac card embedded in Passport -->
  <section v-else class="slip-passport" aria-labelledby="passport-solar-title">
    <div class="slip-passport-seal-wrap">
      <span class="slip-seal slip-seal--lg">{{ term.name }}</span>
      <span class="slip-passport-sub">{{ term.festival || `${term.season}令` }}</span>
    </div>

    <div class="slip-passport-main">
      <div class="slip-passport-top">
        <span class="slip-kicker">{{ isToday ? '今日节气 · 江苏风物签' : '二十四节气 · 江苏风物签' }}</span>
        <span class="slip-date-text">{{ isToday ? `${today.dateLabel} · ${today.dayInTermLabel} · ${today.shichen.name}` : `${term.approx} · ${term.cityName}` }}</span>
        <div class="slip-pager" role="group" aria-label="翻阅节气风物">
          <button type="button" class="slip-icon-btn" aria-label="上一节气" @click="step(-1)">‹</button>
          <button v-if="!isToday" type="button" class="slip-today-btn" @click="resetToday">回今日</button>
          <button type="button" class="slip-icon-btn" aria-label="下一节气" @click="step(1)">›</button>
        </div>
      </div>

      <div class="slip-passport-content">
        <div class="slip-passport-copy">
          <h2 id="passport-solar-title">{{ term.heading }}</h2>
          <blockquote class="slip-poem slip-poem--inline">
            <p>{{ term.poem.join('') }}</p>
          </blockquote>
          <p class="slip-note">{{ term.note }}</p>
        </div>

        <figure class="slip-passport-thumb">
          <img v-media-guard :src="artwork.src" :alt="artwork.alt" loading="lazy" />
          <figcaption>{{ term.cityName }} · {{ term.itemTitle }}</figcaption>
        </figure>
      </div>

      <div class="slip-passport-foot">
        <div class="slip-quick-picks" aria-label="应季代表风物">
          <button
            v-for="pick in featuredPicks"
            :key="pick.id"
            type="button"
            class="slip-pick"
            :class="{ active: term.id === pick.id }"
            :aria-pressed="term.id === pick.id"
            @click="selectTerm(pick.index)"
          >
            {{ pick.label }}
          </button>
        </div>
        <div class="slip-passport-actions">
          <RouterLink class="slip-explore" :to="term.atlasRoute">走进{{ term.cityName }} ↗</RouterLink>
          <RouterLink class="slip-create" :to="term.designRoute">以此风物创作 ↗</RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { getSolarTermByIndex, getTodayAlmanac, SOLAR_TERMS } from '@/data/atlas/solar-terms'
import { seasonIdFromLabel } from '@/data/atlas/seasons'
import { atlasMedia, getMedia } from '@/data/atlas/visuals'

const props = defineProps({
  variant: { type: String, default: 'card' },
  dark: Boolean,
})
defineEmits(['close', 'open-entry', 'apply-mood'])

const today = ref(getTodayAlmanac(new Date()))
const activeIndex = ref(today.value.term.index)
const open = ref(false)
const rootRef = ref(null)

const term = computed(() => getSolarTermByIndex(activeIndex.value))
const isToday = computed(() => activeIndex.value === today.value.term.index)
const artwork = computed(() => {
  const media = getMedia(term.value.itemId, 'overview')
  if (media?.src) return { src: media.src, alt: media.alt || term.value.itemTitle }
  const fallback = atlasMedia[term.value.cityId]
  return { src: fallback?.src || '', alt: fallback?.alt || term.value.cityName }
})

const featuredIds = [
  ['qingming', '清明·碧螺春'],
  ['mangzhong', '端午·徐州香包'],
  ['xiazhi', '仲夏·拙政园'],
  ['shuangjiang', '霜降·兴化垛田'],
]
const featuredPicks = featuredIds.map(([id, label]) => ({
  id, label, index: SOLAR_TERMS.findIndex(entry => entry.id === id),
})).filter(entry => entry.index >= 0)

function step(delta) {
  activeIndex.value = (activeIndex.value + delta + SOLAR_TERMS.length) % SOLAR_TERMS.length
}
function selectTerm(index) {
  activeIndex.value = index
}
function resetToday() {
  activeIndex.value = today.value.term.index
}

function onPointerDown(event) {
  if (props.variant !== 'bookmark' || !open.value) return
  if (rootRef.value && !rootRef.value.contains(event.target)) open.value = false
}
function onKeydown(event) {
  if (props.variant === 'bookmark' && open.value && event.key === 'Escape') {
    event.stopPropagation()
    open.value = false
  }
}

let clockTimer = null
onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('keydown', onKeydown)
  clockTimer = window.setInterval(() => {
    const next = getTodayAlmanac(new Date())
    const wasToday = activeIndex.value === today.value.term.index
    today.value = next
    if (wasToday) activeIndex.value = next.term.index
  }, 60000)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown)
  window.removeEventListener('keydown', onKeydown)
  window.clearInterval(clockTimer)
})
</script>

<style scoped>
/* Shared editorial slip tokens */
.slip-seal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  writing-mode: vertical-rl;
  letter-spacing: .16em;
  font: 600 18px/1.1 var(--brand-serif);
  color: #fff8e9;
  background: var(--brand-red);
  border: 1px solid var(--brand-red-dark);
  padding: 10px 6px;
  border-radius: var(--radius-sm);
  position: relative;
  user-select: none;
}
.slip-seal::after {
  content: '';
  position: absolute;
  inset: 2px;
  border: 1px solid rgb(255 244 225 / 55%);
  pointer-events: none;
}
.slip-seal--lg {
  font-size: 24px;
  padding: 14px 10px;
}
.slip-kicker {
  font: 600 12px/1.3 var(--brand-serif);
  letter-spacing: .12em;
  color: var(--brand-red);
}
.slip-date-text {
  font-size: 12px;
  color: var(--ink-muted);
}
.slip-pager {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.slip-icon-btn,
.slip-today-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-secondary);
  font-size: 13px;
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-ui), color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.slip-today-btn {
  font-size: 11px;
  padding: 0 7px;
  color: var(--brand-deep-green);
}
.slip-icon-btn:hover,
.slip-today-btn:hover {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.slip-icon-btn:focus-visible,
.slip-today-btn:focus-visible,
.bookmark-trigger:focus-visible,
.slip-create:focus-visible,
.slip-explore:focus-visible,
.slip-link-btn:focus-visible,
.slip-pick:focus-visible {
  outline: 2px solid var(--brand-red);
  outline-offset: 2px;
}

/* Floating bookmark on Home hero — matches transparent navbar & video veil */
.solar-bookmark {
  position: absolute;
  top: calc(var(--brand-nav-height) + 18px);
  right: var(--brand-gutter);
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}
.bookmark-trigger {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 5px 12px 5px 6px;
  background: rgb(24 26 22 / 36%);
  backdrop-filter: blur(10px);
  border: 1px solid rgb(255 255 255 / 38%);
  border-radius: var(--radius-sm);
  color: #fff8e9;
  text-shadow: 0 1px 4px rgb(24 26 22 / 65%);
  cursor: pointer;
  text-align: left;
  transition: background-color var(--duration-fast) var(--ease-ui), border-color var(--duration-fast) var(--ease-ui);
}
.bookmark-trigger:hover,
.solar-bookmark.is-open .bookmark-trigger {
  background: rgb(24 26 22 / 58%);
  border-color: rgb(255 255 255 / 78%);
}
.bookmark-trigger:focus-visible {
  outline: 2px solid #fff8e9;
  outline-offset: 2px;
}
.bookmark-seal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 5px 7px;
  background: var(--brand-red);
  border: 1px solid rgb(255 244 225 / 32%);
  color: #fff8e9;
  font: 600 13px/1 var(--brand-serif);
  letter-spacing: .08em;
  text-shadow: none;
  border-radius: var(--radius-sm);
}
.bookmark-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.bookmark-meta small {
  font-size: 11px;
  line-height: 1.2;
  color: rgb(255 248 233 / 74%);
}
.bookmark-meta strong {
  font: 500 13px/1.25 var(--brand-serif);
  color: #fff8e9;
  letter-spacing: .05em;
}
.bookmark-caret {
  font-size: 12px;
  color: rgb(255 248 233 / 82%);
  margin-left: 2px;
}

/* Almanac sheet (used in Home floating + Atlas popover) */
.slip-sheet {
  width: min(356px, calc(100vw - 28px));
  background: var(--surface-overlay);
  color: var(--ink-primary);
  border: 1px solid var(--border-subtle);
  border-top: 2px solid var(--brand-red);
  border-radius: var(--radius-sm);
  box-shadow: 0 14px 36px rgb(24 26 22 / 22%);
  padding: 14px 16px 14px;
  box-sizing: border-box;
  animation: slip-in .2s var(--ease-panel) both;
}
.slip-sheet--floating {
  background: rgb(22 25 22 / 68%);
  backdrop-filter: blur(14px);
  border-color: rgb(255 255 255 / 26%);
  border-top-color: var(--brand-red);
  color: #f6efe0;
  box-shadow: 0 16px 40px rgb(10 12 10 / 42%);
}
.slip-sheet.is-dark {
  background: rgb(19 34 42 / 88%);
  backdrop-filter: blur(12px);
  border-color: rgb(180 152 98 / 44%);
  border-top-color: #e5ad54;
  color: #f4ecd9;
  box-shadow: 0 16px 40px rgb(5 12 18 / 48%);
}
.slip-sheet--floating .slip-head,
.slip-sheet.is-dark .slip-head {
  border-bottom-color: rgb(255 255 255 / 16%);
}
.slip-sheet--floating .slip-kicker,
.slip-sheet.is-dark .slip-kicker {
  color: #f2c374;
}
.slip-sheet--floating .slip-date-text,
.slip-sheet.is-dark .slip-date-text {
  color: rgb(244 236 217 / 72%);
}
.slip-sheet--floating .slip-icon-btn,
.slip-sheet--floating .slip-today-btn,
.slip-sheet.is-dark .slip-icon-btn,
.slip-sheet.is-dark .slip-today-btn {
  border-color: rgb(255 255 255 / 24%);
  color: rgb(255 248 233 / 86%);
}
.slip-sheet--floating .slip-icon-btn:hover,
.slip-sheet--floating .slip-today-btn:hover,
.slip-sheet.is-dark .slip-icon-btn:hover,
.slip-sheet.is-dark .slip-today-btn:hover {
  border-color: #f2c374;
  color: #f2c374;
  background: rgb(255 255 255 / 8%);
}
.slip-sheet--floating .slip-icon-btn:focus-visible,
.slip-sheet--floating .slip-today-btn:focus-visible,
.slip-sheet--floating .slip-create:focus-visible,
.slip-sheet--floating .slip-explore:focus-visible,
.slip-sheet.is-dark .slip-icon-btn:focus-visible,
.slip-sheet.is-dark .slip-today-btn:focus-visible,
.slip-sheet.is-dark .slip-create:focus-visible,
.slip-sheet.is-dark .slip-link-btn:focus-visible {
  outline-color: #f2c374;
}
.slip-sheet--floating .slip-figure,
.slip-sheet.is-dark .slip-figure {
  border-color: rgb(255 255 255 / 20%);
  background: rgb(255 255 255 / 6%);
}
.slip-sheet--floating .slip-title,
.slip-sheet.is-dark .slip-title {
  color: #fff8e9;
}
.slip-sheet--floating .slip-poem,
.slip-sheet.is-dark .slip-poem {
  border-left-color: #e5ad54;
  color: #f2e4c7;
}
.slip-sheet--floating .slip-note,
.slip-sheet.is-dark .slip-note {
  color: rgb(244 236 217 / 80%);
}
.slip-sheet--floating .slip-festival,
.slip-sheet.is-dark .slip-festival {
  color: #f2c374;
}
.slip-sheet--floating .slip-shichen,
.slip-sheet.is-dark .slip-shichen {
  color: rgb(244 236 217 / 72%);
}
.slip-sheet--floating .slip-actions,
.slip-sheet.is-dark .slip-actions {
  border-top-color: rgb(255 255 255 / 18%);
}
.slip-sheet--floating .slip-explore,
.slip-sheet.is-dark .slip-explore,
.slip-sheet.is-dark .slip-link-btn {
  color: rgb(255 248 233 / 88%);
}
.slip-sheet--floating .slip-explore:hover,
.slip-sheet.is-dark .slip-explore:hover,
.slip-sheet.is-dark .slip-link-btn:hover {
  color: #f2c374;
}
@keyframes slip-in {
  from { opacity: 0; transform: translateY(-6px); }
  to { opacity: 1; transform: translateY(0); }
}
.slip-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border-subtle);
}
.slip-date {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.slip-body {
  padding: 12px 0;
}
.slip-banner {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px;
  align-items: stretch;
  margin-bottom: 12px;
}
.slip-seal-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.slip-festival,
.slip-shichen {
  font: 500 11px/1.2 var(--brand-serif);
  color: var(--brand-deep-green);
  writing-mode: vertical-rl;
  letter-spacing: .12em;
}
.slip-festival {
  color: var(--brand-red);
}
.slip-figure {
  position: relative;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  background: var(--surface-inset);
  aspect-ratio: 16 / 10;
}
.slip-figure img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.slip-figure figcaption {
  position: absolute;
  inset: auto 0 0;
  padding: 4px 8px;
  font-size: 11px;
  color: #fff8e9;
  background: linear-gradient(to top, rgb(24 26 22 / 78%), transparent);
}
.slip-title {
  margin: 0 0 8px;
  font: 600 19px/1.3 var(--brand-serif);
  letter-spacing: .04em;
  color: var(--ink-primary);
}
.slip-poem {
  margin: 0 0 8px;
  padding: 2px 0 2px 10px;
  border-left: 2px solid var(--brand-red);
  font: 500 14px/1.65 var(--brand-serif);
  color: var(--brand-deep-green);
}
.slip-poem p {
  margin: 0;
}
.slip-note {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-secondary);
}
.slip-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--border-subtle);
}
.slip-create {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  padding: 0 12px;
  background: var(--brand-red);
  color: #fff8e9;
  border: 1px solid var(--brand-red-dark);
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  text-decoration: none;
  transition: background-color var(--duration-fast) var(--ease-ui);
}
.slip-create:hover {
  background: var(--brand-red-dark);
}
.slip-explore,
.slip-link-btn {
  border: 0;
  background: none;
  padding: 4px 2px;
  color: var(--brand-deep-green);
  font-size: 12.5px;
  text-decoration: none;
  cursor: pointer;
}
.slip-explore:hover,
.slip-link-btn:hover {
  color: var(--brand-red);
}

/* Passport embedded horizontal almanac card */
.slip-passport {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: clamp(16px, 2.4vw, 28px);
  align-items: stretch;
  margin-bottom: 22px;
  padding: clamp(16px, 2.2vw, 24px);
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  border-left: 3px solid var(--brand-red);
  box-shadow: 0 8px 24px rgb(40 43 37 / 5%);
}
.slip-passport-seal-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding-right: clamp(14px, 2vw, 24px);
  border-right: 1px dashed #c0b8a6;
}
.slip-passport-sub {
  font: 500 12px/1.3 var(--brand-serif);
  color: var(--brand-deep-green);
  letter-spacing: .1em;
}
.slip-passport-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.slip-passport-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border-subtle);
}
.slip-passport-top .slip-pager {
  margin-left: auto;
}
.slip-passport-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 216px;
  gap: 20px;
  align-items: center;
}
.slip-passport-copy h2 {
  margin: 0 0 8px;
  font: 600 clamp(20px, 2vw, 24px)/1.3 var(--brand-serif);
  letter-spacing: .05em;
  color: var(--ink-primary);
}
.slip-poem--inline {
  margin-bottom: 8px;
  font-size: 15px;
}
.slip-passport-thumb {
  position: relative;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  background: var(--surface-inset);
  aspect-ratio: 16 / 10;
}
.slip-passport-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.slip-passport-thumb figcaption {
  position: absolute;
  inset: auto 0 0;
  padding: 4px 8px;
  font-size: 11px;
  color: #fff8e9;
  background: linear-gradient(to top, rgb(24 26 22 / 78%), transparent);
}
.slip-passport-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  padding-top: 10px;
  border-top: 1px dashed var(--border-subtle);
}
.slip-quick-picks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.slip-pick {
  height: 28px;
  padding: 0 9px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-ui), color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.slip-pick:hover {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.slip-pick.active {
  background: var(--brand-jade);
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.slip-passport-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

@media (max-width: 760px) {
  .solar-bookmark {
    top: calc(var(--brand-nav-height) + 12px);
    right: 14px;
  }
  .bookmark-meta small { display: none; }
  .slip-passport {
    grid-template-columns: 1fr;
    gap: 14px;
  }
  .slip-passport-seal-wrap {
    flex-direction: row;
    justify-content: flex-start;
    padding-right: 0;
    padding-bottom: 10px;
    border-right: 0;
    border-bottom: 1px dashed #c0b8a6;
  }
  .slip-seal--lg {
    writing-mode: horizontal-tb;
    font-size: 17px;
    padding: 6px 12px;
  }
  .slip-passport-content {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .slip-sheet { animation: none; }
}
</style>
