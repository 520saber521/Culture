<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  pavilion: { type: Object, required: true },
  active: { type: Boolean, default: true },
  startAt: { type: Number, default: 0 },
})
const frame = ref(null)
const video = ref(null)
const visible = ref(false)
const foreground = ref(!document.hidden)
const canPlay = computed(() => props.active && visible.value && foreground.value)
const failed = ref(false)
const blocked = ref(false)
let observer
let userPaused = false

function updateVisibility() {
  foreground.value = !document.hidden
}
onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    visible.value = entry.isIntersecting && entry.intersectionRatio >= 0.2
  }, { threshold: 0.2 })
  observer.observe(frame.value)
  document.addEventListener('visibilitychange', updateVisibility)
})
onBeforeUnmount(() => {
  observer.disconnect()
  document.removeEventListener('visibilitychange', updateVisibility)
  video.value?.pause()
})

async function play() {
  const player = video.value
  if (failed.value) {
    failed.value = false
    player.load()
  }
  try {
    await player.play()
  } catch (error) {
    if (error.name === 'NotAllowedError') blocked.value = true
  }
}
watch(canPlay, enabled => {
  const player = video.value
  if (!enabled) {
    player.pause()
    return
  }
  if (!player.hasAttribute('src')) {
    player.muted = true
    player.src = props.pavilion.video
    if (props.startAt > 0) player.currentTime = props.startAt
  }
  if (!userPaused && !failed.value) play()
})

function onPlay() {
  blocked.value = false
  userPaused = false
  if (!canPlay.value) video.value.pause()
}
function onPause() {
  if (canPlay.value && !video.value.error) userPaused = true
}
defineExpose({ currentTime: () => video.value?.currentTime || 0 })
</script>

<template>
  <div ref="frame" class="film">
    <video ref="video" muted loop playsinline controls preload="none"
      :poster="'/images/atlas/' + pavilion.id + '-hero.webp'" :aria-label="'城市短片《' + pavilion.filmTitle + '》'"
      @play="onPlay" @pause="onPause" @error="failed = true"></video>
    <div v-if="failed || blocked" class="fallback">
      <span v-if="failed" role="status">短片暂时无法播放</span>
      <button type="button" @click="play">{{ failed ? '重新加载' : '播放短片' }}</button>
      <a v-if="failed" :href="pavilion.video" download>下载短片</a>
    </div>
  </div>
</template>

<style scoped>
.film { position: relative; aspect-ratio: 16 / 9; background: #070e12; width: 100%; }
video { display: block; width: 100%; height: 100%; object-fit: contain; }
.fallback {
  position: absolute; inset: 0; display: flex; flex-wrap: wrap; align-content: center;
  justify-content: center; gap: 16px; align-items: center; background: #070e12b8;
  color: #fff8e9; font: 16px/1.5 var(--brand-serif);
}
.fallback span { width: 100%; text-align: center; }
.fallback button { border: 1px solid; color: inherit; background: transparent; padding: 8px 16px; cursor: pointer; }
.fallback a { color: inherit; text-underline-offset: 4px; }
</style>
