<template>
  <div ref="field" class="atlas-clouds" :class="[{ 'clouds-visible': active, 'clouds-static': reduced }, `clouds-${mood}`]" aria-hidden="true">
    <div v-for="(cloud, index) in clouds" :key="index" class="cloud-position" :style="{
      left: `${cloud.x}%`, top: `${cloud.y}%`, '--span': cloud.width, opacity: cloud.opacity,
      '--tilt': `${cloud.tilt}deg`, '--period': `${14 + index % 5 * 3}s`, '--delay': `${-index * 5.7}s`,
    }">
      <img loading="lazy" :src="`/images/atlas/clouds/relief-${cloud.form}.webp`" alt="" decoding="async" draggable="false" @error="$event.target.hidden = true" />
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps({ active: Boolean, reduced: Boolean, mood: { type: String, default: 'noon' } })
const field = ref(null)
const narrow = window.matchMedia('(max-width: 720px)')
const compact = ref(narrow.matches)
function resize() {
  settle()
  compact.value = narrow.matches
}
narrow.addEventListener('change', resize)
onBeforeUnmount(() => narrow.removeEventListener('change', resize))

// The land fills more of the frame on phones. Keep the densest banks offshore.
// Each placement gives the centre and width as percentages of the map, then opacity.
const banks = [
  // form, tilt, desktop [x, y, width, opacity], phone [x, y, width, opacity]
  [4, -3, [10,  5, 25, .32], [ 7,  6, 52, .26]],
  [5,  5, [32, 13, 21, .72], [27, 18, 46, .59]],
  [2, -4, [53,  7, 23, .44], [55,  4, 55, .45]],
  [6,  2, [78, 10, 22, .43], [85, 12, 54, .52]],
  [3, -6, [98, 17, 22, .60], [99, 24, 39, .55]],
  [3,  3, [ 4, 33, 24, .23], [ 1, 30, 40, .45]],
  [2, -5, [36, 30, 23, .73], [27, 32, 40, .21]],
  [4,  3, [56, 24, 18, .22], [54, 28, 42, .22]],
  [5, -4, [74, 32, 20, .24], [73, 36, 44, .32]],
  [1,  4, [88, 29, 23, .47], [97, 43, 46, .60]],
  [6, -5, [16, 50, 26, .30], [ 1, 45, 51, .64]],
  [3,  4, [39, 46, 25, .68], [34, 46, 46, .22]],
  [6, -3, [59, 48, 21, .20], [59, 52, 43, .19]],
  [2,  3, [76, 57, 19, .22], [84, 57, 42, .26]],
  [4, -4, [98, 61, 23, .52], [99, 67, 41, .49]],
  [1, -3, [40, 65, 29, .86], [ 9, 60, 54, .72]],
  [5,  5, [60, 70, 20, .20], [43, 67, 44, .21]],
  [3, -5, [85, 78, 24, .47], [74, 73, 43, .23]],
  [2, -6, [ 6, 87, 26, .48], [ 5, 79, 50, .52]],
  [4,  3, [33, 88, 27, .67], [31, 87, 49, .50]],
  [6, -2, [54, 92, 24, .57], [60, 92, 49, .33]],
  [5,  4, [72, 89, 21, .26], [83, 84, 47, .40]],
  [2, -3, [98, 94, 28, .49], [99, 96, 56, .53]],
]
const clouds = computed(() => banks.map(([form, tilt, wide, phone]) => {
  const [x, y, width, opacity] = compact.value ? phone : wide
  return { form, tilt, x, y, width, opacity }
}))

const displaced = new Set()
function resetCloud(layer) {
  layer.style.removeProperty('--shift-x')
  layer.style.removeProperty('--shift-y')
  displaced.delete(layer)
}
function settle() {
  displaced.forEach(resetCloud)
}

function scatter(event) {
  if (!props.active || props.reduced || event.pointerType === 'touch' || !field.value) return
  const { left, top, width, height } = field.value.getBoundingClientRect()
  const px = event.clientX - left, py = event.clientY - top
  if (px < -24 || py < -24 || px > width + 24 || py > height + 24) { settle(); return }

  const reach = Math.min(165, width * .36)
  clouds.value.forEach((cloud, i) => {
    const dx = cloud.x * width / 100 - px, dy = cloud.y * height / 100 - py
    const distance = Math.hypot(dx, dy)
    const layer = field.value.children[i]
    if (distance >= reach) {
      if (displaced.has(layer)) resetCloud(layer)
      return
    }
    displaced.add(layer)
    const angle = distance > 1 ? Math.atan2(dy, dx) : -.85 + i * 1.1
    const travel = (1 - distance / reach) ** 2 * 28
    layer.style.setProperty('--shift-x', `${(Math.cos(angle) * travel).toFixed(2)}px`)
    layer.style.setProperty('--shift-y', `${(Math.sin(angle) * travel * .60).toFixed(2)}px`)
  })
}

watch(() => props.active && !props.reduced, enabled => { if (!enabled) settle() })
defineExpose({ scatter, settle })
</script>

<style scoped>
.atlas-clouds {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0;
  transition: opacity .38s ease;
}
.clouds-visible { opacity: 1; }
.clouds-visible.clouds-dawn { opacity: 1; filter: brightness(1.03) saturate(.92); }
.clouds-visible.clouds-dusk { opacity: .88; filter: sepia(.32) hue-rotate(-14deg) saturate(1.12) brightness(.97); }
.clouds-visible.clouds-night { opacity: .36; filter: brightness(.38) saturate(.6) hue-rotate(18deg); }
.cloud-position {
  position: absolute;
  width: calc(var(--span) * 1%);
  transform: translate(-50%, -50%) translate(var(--shift-x, 0px), var(--shift-y, 0px));
  transition: transform 1.15s cubic-bezier(.2,.75,.25,1);
}
.cloud-position img {
  display: block;
  width: 100%;
  height: auto;
  transform: rotate(var(--tilt));
  animation: cloud-sway var(--period) ease-in-out var(--delay) infinite alternate paused;
}
.cloud-position img[hidden] { display: none; }
.clouds-visible img { animation-play-state: running; }
@keyframes cloud-sway {
  from { transform: translate(-12%, 5%) rotate(var(--tilt)); }
  to { transform: translate(12%, -5%) rotate(var(--tilt)); }
}
.clouds-static img { animation: none; }
@media (max-width: 720px) and (max-height: 780px) {
  .cloud-position { width: calc(var(--span) * .8%); }
  .clouds-visible { opacity: .8; }
}
@media (prefers-reduced-motion: reduce) {
  .atlas-clouds, .cloud-position { transition: none; }
  .cloud-position img { animation: none; }
}
</style>
