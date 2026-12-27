<template>
  <div class="home-container fullpage-mode" ref="homeContainerRef" @touchstart="handleTouchStart" @touchend="handleTouchEnd">
    <div class="fullpage-track" :class="{ 'no-transition': !trackReady }" :style="fullpageTrackStyle">
    <section class="carousel-section home-page" :aria-hidden="activeSection !== 0" :inert="activeSection !== 0">
      <HomeVideoCarousel :active="activeSection === 0" @enter-map="goToSection(1)" />
    </section>

    <section class="atlas-page home-page" :aria-hidden="activeSection !== 1" :inert="activeSection !== 1">
      <component :is="atlasView" v-if="atlasView" :active="activeSection === 1" :inert="!atlasRevealed" @ready="atlasReady = true" @navigation-lock="atlasLocked = $event" />
      <AtlasScrollReveal v-if="activeSection === 1 && !directCityEntry" :ready="atlasReady" :failed="atlasLoadFailed" @revealed="atlasRevealed = true" @retry="reloadAtlas" />
    </section>
    </div>

    <nav v-show="activeSection === 1 && atlasRevealed && !atlasLocked" class="fullpage-nav" :class="{ 'fullpage-nav--night': atlasNight }" aria-label="首页模块导航">
      <button
        v-for="(section, index) in homeSections"
        :key="section.id"
        type="button"
        class="fullpage-nav-item"
        :class="{ active: activeSection === index }"
        :aria-current="activeSection === index ? 'page' : undefined"
        :aria-label="`切换到${section.label}`"
        :disabled="atlasLocked"
        @click="goToSection(index)"
      >
        <span class="fullpage-nav-number">{{ String(index + 1).padStart(2, '0') }}</span>
        <span class="fullpage-nav-dot"></span>
        <span class="fullpage-nav-label">{{ section.label }}</span>
      </button>
    </nav>

    <div v-show="activeSection === 1 && atlasRevealed && !atlasLocked" class="fullpage-progress" :class="{ 'fullpage-progress--night': atlasNight }" aria-hidden="true">
      <span :style="{ height: `${((activeSection + 1) / homeSections.length) * 100}%` }"></span>
    </div>
  </div>
</template>

<script setup>
import HomeVideoCarousel from '@/components/HomeVideoCarousel.vue'
import AtlasScrollReveal from '@/components/AtlasScrollReveal.vue'
import { useRoute, useRouter } from 'vue-router'
import { ref, shallowRef, onMounted, onUnmounted, computed, watch } from 'vue'


const route=useRoute(),router=useRouter()
const isAtlasRoute=()=>route.query.atlas==='1'||!!route.query.city||!!route.query.item
const directCityEntry = ref(Boolean(route.query.city || route.query.item))
const trackReady = ref(false)
const atlasView = shallowRef(null)
const atlasReady = ref(false)
const atlasRevealed = ref(directCityEntry.value)
const atlasLoadFailed = ref(false)
const reloadAtlas = () => window.location.reload()
const atlasLocked = ref(false)
const atlasNight = ref(false)
const homeContainerRef = ref(null)
function handleAtlasMood(event) {
  atlasNight.value = Boolean(event.detail?.active && event.detail?.mood === 'night')
}
const homeSections = [
  { id: 'hero', label: '首页影像' },
  { id: 'atlas', label: '文化地图' }
]
const activeSection = ref(isAtlasRoute()?1:0)
const fullpageTrackStyle = computed(() => ({
  transform: `translate3d(0, -${activeSection.value * 100}dvh, 0)`
}))
let sectionLocked = false
let sectionUnlockTimer = null
let touchStartY = 0
let touchedPage = null

const featuresVisible = ref(isAtlasRoute())
watch(featuresVisible, async (visible) => {
  if (!visible) return
  try { atlasView.value = (await import('@/components/CulturalAtlas.vue')).default }
  catch { atlasLoadFailed.value = true }
}, { immediate: true })


function notifyHomeSectionChange(index) {
  window.dispatchEvent(new CustomEvent('home-section-change', {
    detail: { index, id: homeSections[index].id }
  }))
}

function goToSection(index) {
  const nextIndex = Math.max(0, Math.min(homeSections.length - 1, index))
  if (nextIndex === activeSection.value || sectionLocked || atlasLocked.value) return

  const query={...route.query}
  if(nextIndex===1)query.atlas='1'
  else for(const key of ['atlas','city','item','theme'])delete query[key]
  router.replace({query})
  activeSection.value = nextIndex
  featuresVisible.value ||= nextIndex === 1
  notifyHomeSectionChange(nextIndex)

  sectionLocked = true
  window.clearTimeout(sectionUnlockTimer)
  sectionUnlockTimer = window.setTimeout(() => {
    sectionLocked = false
  }, 900)
}

watch(()=>route.fullPath,()=>{
  if(route.path!=='/')return
  if (route.query.city || route.query.item) {
    directCityEntry.value = true
    atlasRevealed.value = true
  }
  const next=isAtlasRoute()?1:0
  activeSection.value=next;featuresVisible.value ||= next===1
  notifyHomeSectionChange(next)
})

function handleSectionWheel(event) {
  if (atlasLocked.value || event.target.closest?.('[data-atlas-scroll]')) return
  if (Math.abs(event.deltaY) < 8) return
  if (sectionLocked) {
    event.preventDefault()
    return
  }

  const direction = event.deltaY > 0 ? 1 : -1
  const nextIndex = activeSection.value + direction
  if (nextIndex < 0 || nextIndex >= homeSections.length) return

  event.preventDefault()
  goToSection(nextIndex)
}

function handleSectionKeydown(event) {
  if (atlasLocked.value || event.repeat) return
  const target = event.target
  if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName))) return

  let nextIndex = activeSection.value
  if (event.key === 'ArrowDown' || event.key === 'PageDown' || (event.key === ' ' && !event.shiftKey)) nextIndex += 1
  if (event.key === 'ArrowUp' || event.key === 'PageUp' || (event.key === ' ' && event.shiftKey)) nextIndex -= 1
  if (event.key === 'Home') nextIndex = 0
  if (event.key === 'End') nextIndex = homeSections.length - 1

  nextIndex = Math.max(0, Math.min(homeSections.length - 1, nextIndex))
  if (nextIndex === activeSection.value) return
  event.preventDefault()
  goToSection(nextIndex)
}

function handleTouchStart(event) {
  touchStartY = event.changedTouches[0]?.clientY ?? 0
  touchedPage = event.target instanceof Element ? event.target.closest('.home-page') : null
}

function handleTouchEnd(event) {
  if (atlasLocked.value || event.target.closest?.('[data-atlas-scroll]')) return
  const touchEndY = event.changedTouches[0]?.clientY ?? touchStartY
  const deltaY = touchEndY - touchStartY
  if (Math.abs(deltaY) < 48 || sectionLocked) return

  const direction = deltaY < 0 ? 1 : -1
  if (touchedPage && touchedPage.scrollHeight > touchedPage.clientHeight) {
    const canScrollDown = touchedPage.scrollTop + touchedPage.clientHeight < touchedPage.scrollHeight - 2
    const canScrollUp = touchedPage.scrollTop > 2
    if ((direction > 0 && canScrollDown) || (direction < 0 && canScrollUp)) return
  }

  goToSection(activeSection.value + direction)
}

onMounted(() => {
  document.body.classList.add('atlas-home-open')
  window.scrollTo(0, 0)
  requestAnimationFrame(() => { trackReady.value = true })
  window.addEventListener('keydown', handleSectionKeydown)
  window.addEventListener('atlas-mood-change', handleAtlasMood)
  homeContainerRef.value?.addEventListener('wheel', handleSectionWheel, { passive: false })
  notifyHomeSectionChange(activeSection.value)
})

onUnmounted(() => {
  document.body.classList.remove('atlas-home-open')
  window.removeEventListener('keydown', handleSectionKeydown)
  window.removeEventListener('atlas-mood-change', handleAtlasMood)
  homeContainerRef.value?.removeEventListener('wheel', handleSectionWheel)
  window.clearTimeout(sectionUnlockTimer)
  window.dispatchEvent(new CustomEvent('home-section-change', { detail: { index: 0, id: 'leave' } }))
})
</script>


<style scoped>
.home-container {
  min-height: 100vh;
  background: var(--surface-paper-warm);
  color: var(--ink-primary);
  font-family: var(--brand-serif);
}

.home-container.fullpage-mode {
  height: 100vh;
  height: 100dvh;
  min-height: 0;
  overflow: hidden;
  position: relative;
  overscroll-behavior: contain;
}

.fullpage-track {
  height: 100%;
  display: flex;
  flex-direction: column;
  transition: transform 0.88s cubic-bezier(0.76, 0, 0.24, 1);
  will-change: transform;
}
.fullpage-track.no-transition {
  transition: none;
}

.home-page {
  flex: 0 0 100vh;
  flex-basis: 100dvh;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  min-height: 100vh;
  min-height: 100dvh;
  overflow: hidden;
  isolation: isolate;
}

.home-container.fullpage-mode .atlas-page {
  padding: 0;
  overflow: hidden;
  position: relative;
}

.fullpage-nav {
  position: absolute;
  top: 50%;
  right: clamp(16px, 2.4vw, 40px);
  z-index: 40;
  display: grid;
  gap: var(--sp-2);
  transform: translateY(-50%);
}

.fullpage-nav-item {
  position: relative;
  width: 48px;
  height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: rgb(40 43 37 / 48%);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--sp-2);
  transition: color var(--duration-panel) var(--ease-ui);
}

.fullpage-nav-item:disabled {
  opacity: .24;
  cursor: default;
}

.fullpage-nav-number {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 12px;
  letter-spacing: 0.06em;
  opacity: 0;
  transform: translateX(6px);
  transition: opacity var(--duration-panel) var(--ease-ui), transform var(--duration-panel) var(--ease-ui);
}

.fullpage-nav-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 0 1px rgb(255 255 255 / 40%);
  transition: width var(--duration-panel) var(--ease-ui), height var(--duration-panel) var(--ease-ui), box-shadow var(--duration-panel) var(--ease-ui), background var(--duration-panel) var(--ease-ui);
}

.fullpage-nav-label {
  position: absolute;
  right: 32px;
  top: 50%;
  transform: translate(8px, -50%);
  white-space: nowrap;
  padding: 6px 12px;
  border-radius: var(--radius-sm);
  color: #fff8e9;
  background: rgb(40 43 37 / 88%);
  font-size: 12px;
  letter-spacing: 0.06em;
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--duration-fast) var(--ease-ui), transform var(--duration-fast) var(--ease-ui);
}

.fullpage-nav-item:hover .fullpage-nav-label,
.fullpage-nav-item:focus-visible .fullpage-nav-label {
  opacity: 1;
  transform: translate(0, -50%);
}

.fullpage-nav-item:hover .fullpage-nav-number,
.fullpage-nav-item.active .fullpage-nav-number {
  opacity: 1;
  transform: translateX(0);
}

.fullpage-nav-item.active {
  color: var(--brand-red);
}

.fullpage-nav-item.active .fullpage-nav-dot {
  width: 10px;
  height: 10px;
  background: var(--brand-red);
  box-shadow: 0 0 0 4px rgb(173 36 64 / 16%);
}

.fullpage-nav-item:focus-visible {
  outline: 2px solid var(--brand-red);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

.fullpage-progress {
  position: absolute;
  top: 28%;
  right: clamp(10px, 1.25vw, 20px);
  z-index: 39;
  width: 1px;
  height: 44%;
  background: rgb(40 43 37 / 14%);
  overflow: hidden;
}

.fullpage-progress span {
  display: block;
  width: 100%;
  background: linear-gradient(180deg, var(--brand-red), var(--brand-gold));
  transition: height 0.88s cubic-bezier(0.76, 0, 0.24, 1);
}
.fullpage-nav--night .fullpage-nav-item {
  color: rgb(240 231 212 / 58%);
}
.fullpage-nav--night .fullpage-nav-item.active {
  color: #f3c168;
}
.fullpage-nav--night .fullpage-nav-item.active .fullpage-nav-dot {
  background: #f3c168;
  box-shadow: 0 0 0 4px rgb(243 193 104 / 24%);
}
.fullpage-progress--night {
  background: rgb(240 231 212 / 18%);
}
.fullpage-progress--night span {
  background: linear-gradient(180deg, #f3c168, #d4963f);
}

@media (max-width: 767px) {
  .fullpage-nav { right: 8px; }
  .fullpage-nav-item { width: 44px; height: 44px; }
  .fullpage-nav-number,
  .fullpage-nav-label,
  .fullpage-progress { display: none; }
  .home-page:not(.carousel-section) {
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
}

@media (prefers-reduced-motion: reduce) {
  .fullpage-track,
  .fullpage-progress span,
  .fullpage-nav-item,
  .fullpage-nav-number,
  .fullpage-nav-dot,
  .fullpage-nav-label {
    transition-duration: 0.01ms;
  }
}
</style>

<style>
body.atlas-home-open { overflow: hidden; }
body.atlas-home-open .page-footer { display: none; }
</style>
