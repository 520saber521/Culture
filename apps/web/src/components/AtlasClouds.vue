<template>
  <div ref="field" class="atlas-clouds" :class="{ 'clouds-visible': active }" aria-hidden="true">
    <div v-for="(cloud, index) in clouds" :key="index" class="cloud-position" :style="{
      left: `${cloud.x * 100}%`, top: `${cloud.y * 100}%`, width: `${cloud.width * 100}%`,
      opacity: cloud.opacity, '--sway': `${cloud.sway}px`, '--tilt': `${cloud.tilt}deg`,
      '--period': `${26 + index % 4 * 4}s`, '--delay': `${-index * 3.7}s`,
    }">
      <img v-media-guard loading="lazy" :src="`/images/atlas/clouds/relief-${cloud.form}.webp`" alt="" decoding="async" draggable="false" />
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({ active: Boolean, reduced: Boolean })
const field = ref(null)
const clouds = [
  { form: 5, x: .28, y: .11, width: .53, opacity: .63, sway: 10, tilt: 6 },
  { form: 4, x: .66, y: .16, width: .57, opacity: .58, sway: -9, tilt: -4 },
  { form: 2, x: .39, y: .29, width: .62, opacity: .86, sway: 12, tilt: 2 },
  { form: 6, x: .69, y: .42, width: .73, opacity: .81, sway: 7, tilt: -5 },
  { form: 3, x: .34, y: .46, width: .57, opacity: .70, sway: -8, tilt: 6 },
  { form: 1, x: .59, y: .57, width: .83, opacity: .94, sway: 12, tilt: -2 },
  { form: 2, x: .48, y: .70, width: .60, opacity: .61, sway: -10, tilt: -8 },
  { form: 4, x: .66, y: .80, width: .68, opacity: .73, sway: 9, tilt: 3 },
  { form: 5, x: .40, y: .86, width: .66, opacity: .53, sway: 16, tilt: -3 },
]
let displaced = false

function settle() {
  if (!displaced || !field.value) return
  displaced = false
  for (const cloud of field.value.children) {
    cloud.style.removeProperty('--shift-x')
    cloud.style.removeProperty('--shift-y')
  }
}

function scatter(event) {
  if (!props.active || props.reduced || event.pointerType === 'touch' || !field.value) return
  const { left, top, width, height } = field.value.getBoundingClientRect()
  const px = event.clientX - left, py = event.clientY - top
  if (px < -24 || py < -24 || px > width + 24 || py > height + 24) { settle(); return }

  displaced = true
  const reach = Math.min(145, width * .58)
  clouds.forEach((cloud, i) => {
    const dx = cloud.x * width - px, dy = cloud.y * height - py
    const distance = Math.hypot(dx, dy)
    const strength = Math.max(0, 1 - distance / reach) ** 2
    const angle = distance > 1 ? Math.atan2(dy, dx) : -.85 + i * 1.1
    const travel = strength * (36 - 16 * cloud.width)
    const layer = field.value.children[i]
    layer.style.setProperty('--shift-x', `${(Math.cos(angle) * travel).toFixed(2)}px`)
    layer.style.setProperty('--shift-y', `${(Math.sin(angle) * travel * .60).toFixed(2)}px`)
  })
}

watch(() => props.active && !props.reduced, enabled => { if (!enabled) settle() })
defineExpose({ scatter, settle })
</script>

<style scoped>
.atlas-clouds{position:absolute;left:24%;top:14%;bottom:9%;width:clamp(260px,30vw,540px);pointer-events:none;opacity:0;transition:opacity .38s ease}
.clouds-visible{opacity:1}
.cloud-position{position:absolute;transform:translate(-50%,-50%) translate(var(--shift-x,0px),var(--shift-y,0px));transition:transform 1.15s cubic-bezier(.2,.75,.25,1)}
.cloud-position img{display:block;width:100%;height:auto;transform:rotate(var(--tilt));animation:cloud-sway var(--period) ease-in-out var(--delay) infinite alternate;animation-play-state:paused}
.clouds-visible img{animation-play-state:running}
@keyframes cloud-sway{from{transform:translate(0,4px) rotate(var(--tilt))}to{transform:translate(var(--sway),-5px) rotate(var(--tilt))}}
@media(max-width:720px){.atlas-clouds{left:-11%;top:26%;bottom:24%;width:62%}.clouds-visible{opacity:.77}}
@media(prefers-reduced-motion:reduce){.atlas-clouds,.cloud-position{transition:none}.cloud-position img{animation:none}}
</style>
