<template>
  <div class="film-stage" role="region" aria-label="首页影像">
    <video v-media-guard loading="lazy"
      v-if="visited && videoEnabled && !failed && (active || !posterFirst)"
      :key="film.file"
      ref="player"
      class="film-frame"
      :src="film.src"
      :poster="poster"
      :style="{ '--focus': film.focus }"
      :aria-label="film.name"
      :alt="film.name"
      muted playsinline preload="none"
      @ended="advance"
      @error="onVideoError"
    />
    <img v-media-guard loading="lazy" v-else-if="visited" class="film-frame" :src="poster" :alt="film.name" :style="{ '--focus': film.focus }" fetchpriority="high">
    <SolarTermSlip v-if="active" variant="bookmark" />
    <div class="film-tools">
      <div class="film-controls" role="group" aria-label="影像切换">
        <button v-for="(clip, i) in films" :key="clip.file" class="film-selector" type="button"
          :aria-current="index === i ? 'true' : undefined" :aria-label="`第${i + 1}段，${clip.name}`"
          @click="select(i)"><span aria-hidden="true"></span></button>
        <button v-if="!reduced" class="film-toggle" type="button"
          :aria-label="playbackLabel" :title="playbackLabel"
          @click="togglePlayback">
          <span :class="!videoEnabled || paused ? 'play-symbol' : 'pause-symbol'" aria-hidden="true"></span>
        </button>
      </div>
      <BrandButton class="map-entry" @click="$emit('enter-map')">进入文化地图</BrandButton>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import BrandButton from './BrandButton.vue'
import SolarTermSlip from './SolarTermSlip.vue'
import { homeFilms as films } from '@/data/assets.config'

const props = defineProps({ active: Boolean })
defineEmits(['enter-map'])
const index = ref(0)
const film = computed(() => films[index.value])
const poster = computed(() => film.value.poster)
const player = ref(null)
const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
const mobile = window.matchMedia('(max-width: 720px), (max-width: 1024px) and (pointer: coarse)')
const connection = navigator.connection
const reduced = ref(preference.matches)
const posterFirst = ref(shouldStartWithPoster())
const requestedVideo = ref(false)
const visible = ref(!document.hidden)
const paused = ref(false)
const failed = ref(false)
const visited = ref(props.active)
const videoEnabled = computed(() => !reduced.value && (!posterFirst.value || requestedVideo.value))
const playing = computed(() => props.active && visible.value && !paused.value && videoEnabled.value)
const playbackLabel = computed(() => !videoEnabled.value ? '播放影像' : paused.value ? '继续播放' : '暂停播放')

function shouldStartWithPoster() {
  return mobile.matches || connection?.saveData === true || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType)
}
function updateNetworkPreference() { posterFirst.value = shouldStartWithPoster() }

function togglePlayback() {
  if (!videoEnabled.value) {
    requestedVideo.value = true
    paused.value = false
  } else paused.value = !paused.value
}

function select(i) {
  if (index.value === i) return
  failed.value = false
  index.value = i
}
function advance() {
  if (playing.value) select((index.value + 1) % films.length)
}
function onVideoError(event) {
  if (event.currentTarget === player.value) failed.value = true
}
function updateMotion() { reduced.value = preference.matches }
function updateVisibility() { visible.value = !document.hidden }

watch(() => props.active, active => { if (active) visited.value = true })
watch([player, playing, failed], ([video, shouldPlay, showPoster], _, onCleanup) => {
  if (!shouldPlay) {
    video?.pause()
    return
  }
  if (showPoster) {
    const timer = window.setTimeout(advance, 5000)
    onCleanup(() => window.clearTimeout(timer))
  } else if (video) {
    video.play().catch(error => {
      if (video !== player.value || !playing.value || error.name === 'AbortError') return
      if (error.name === 'NotAllowedError') paused.value = true
      else failed.value = true
    })
  }
}, { flush: 'post' })
onMounted(() => {
  document.addEventListener('visibilitychange', updateVisibility)
  preference.addEventListener('change', updateMotion)
  mobile.addEventListener('change', updateNetworkPreference)
  connection?.addEventListener('change', updateNetworkPreference)
})
onBeforeUnmount(() => {
  player.value?.pause()
  document.removeEventListener('visibilitychange', updateVisibility)
  preference.removeEventListener('change', updateMotion)
  mobile.removeEventListener('change', updateNetworkPreference)
  connection?.removeEventListener('change', updateNetworkPreference)
})
</script>

<style scoped>
.film-stage { position: relative; height: 100%; overflow: hidden; background: #292d29; }
.film-frame { display: block; width: 100%; height: 100%; object-fit: cover; object-position: var(--focus) center; transform: scale(1.14); transform-origin: 24% 70%; }
.film-stage::before, .film-stage::after { content: ''; position: absolute; z-index: 1; inset-inline: 0; pointer-events: none; }
.film-stage::before { top: 0; height: calc(var(--brand-nav-height) + 56px); background: linear-gradient(to bottom, #141612d6, #14161280 58%, transparent); }
.film-stage::after { bottom: 0; height: 130px; background: linear-gradient(to top, #181915a6, transparent); }
.film-tools { position: absolute; z-index: 2; inset-inline: var(--brand-gutter); bottom: max(24px, env(safe-area-inset-bottom)); display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.film-controls { display: flex; align-items: center; }
.film-controls button { display: grid; place-items: center; height: 44px; padding: 0; color: white; background: none; border: 0; cursor: pointer; }
.film-selector { width: 38px; }
.film-selector span { width: 15px; height: 2px; background: currentColor; opacity: .68; transition: width .18s, opacity .18s; }
.film-selector[aria-current] span { width: 30px; height: 3px; opacity: 1; }
.film-toggle { width: 44px; }
.pause-symbol { width: 10px; height: 13px; border-inline: 3px solid currentColor; box-sizing: border-box; }
.play-symbol { border-block: 7px solid transparent; border-left: 10px solid currentColor; }
.map-entry { min-height: 44px; }
.film-tools button:focus-visible { outline: 2px solid white; outline-offset: 2px; }
@media (max-width: 600px) {
  .film-tools { inset-inline: 14px; bottom: max(18px, env(safe-area-inset-bottom)); }
  .film-selector { width: clamp(24px, calc(10vw - 8px), 28px); }
  .film-selector[aria-current] span { width: 24px; }
  .film-toggle { width: 32px; }
  .map-entry { padding-inline: 10px; gap: 6px; }
  .map-entry :deep(.brand-button__label) { font-size: 18px; letter-spacing: 0; white-space: nowrap; }
  .map-entry :deep(.brand-button__end) { width: 18px; }
}
@media (prefers-reduced-motion: reduce) { .film-selector span { transition: none; } }
</style>
