<template>
  <Transition name="atlas-scroll" @after-leave="$emit('revealed')">
    <div v-if="!ready" class="atlas-scroll" :class="{ 'atlas-scroll--unrolling': unrolling, 'atlas-scroll--failed': failed }">
      <div class="atlas-scroll__backing" aria-hidden="true">
        <img class="atlas-scroll__painting" :class="{ 'is-loaded': paintingLoaded }" src="/images/atlas/scroll-shanshui.webp" alt="" decoding="async" @load="paintingLoaded = true" />
      </div>
      <div class="atlas-scroll__leaf atlas-scroll__leaf--left" aria-hidden="true"><i class="atlas-scroll__spindle"></i></div>
      <div class="atlas-scroll__leaf atlas-scroll__leaf--right" aria-hidden="true"><i class="atlas-scroll__spindle"></i></div>
      <div class="atlas-scroll__caption">
        <span role="status">{{ failed ? '地图暂时无法加载' : waiting ? '山水将启，请稍候' : '正在展开地图' }}</span>
        <button v-if="failed" type="button" @click="$emit('retry')">重新加载</button>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({ ready: Boolean, failed: Boolean })
const emit = defineEmits(['retry', 'revealed'])

const unrolling = ref(false)
const paintingLoaded = ref(false)
const waiting = ref(false)
let frame
let waitingTimer

onMounted(() => {
  // Returning to an already rendered map should never replay the entrance.
  if (props.ready) { emit('revealed'); return }
  waitingTimer = window.setTimeout(() => { waiting.value = true }, 12000)
  // Paint the closed seam before the two rolls begin moving apart.
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => { unrolling.value = true })
  })
})
watch(() => props.ready || props.failed, (settled) => {
  if (settled) window.clearTimeout(waitingTimer)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.clearTimeout(waitingTimer)
})
</script>

<style scoped>
.atlas-scroll {
  position: absolute;
  z-index: 60;
  inset: var(--brand-nav-height) 0 0;
  isolation: isolate;
  overflow: hidden;
  --scroll-paper: #f1eddf;
  --scroll-ink: #8f8467;
  --scroll-ease: cubic-bezier(.22,.61,.24,1);
}
.atlas-scroll__backing,
.atlas-scroll__leaf {
  position: absolute;
  inset: 0;
  background: var(--scroll-paper);
}
.atlas-scroll__backing {
  background: #e8d5af;
}
.atlas-scroll__painting {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  opacity: 0;
  transition: opacity .5s ease-out;
}
.atlas-scroll__painting.is-loaded { opacity: 1; }
.atlas-scroll__leaf {
  width: 50%;
  background: url('/paper-grain.svg') repeat, var(--scroll-paper);
  transition: transform 2.6s var(--scroll-ease);
  will-change: transform;
}
.atlas-scroll__leaf--left { right: auto; --curl-direction: to left; }
.atlas-scroll__leaf--right { left: auto; --curl-direction: to right; }
.atlas-scroll__leaf::after {
  content: '';
  position: absolute;
  inset-block: 22px;
  width: clamp(20px, 4vw, 42px);
  background: linear-gradient(var(--curl-direction), #a28d6538, #fff9e980 35%, transparent);
}
.atlas-scroll__leaf--left::after { right: 10px; }
.atlas-scroll__leaf--right::after { left: 10px; }
.atlas-scroll__spindle {
  position: absolute;
  z-index: 1;
  inset-block: 20px;
  width: clamp(9px, 2.5vw, 15px);
  border: 1px solid #7b6749;
  border-radius: 3px;
  background: linear-gradient(90deg, #8e7856, #c8b38b 32%, #dbc8a4 46%, #a18b64 80%, #786346);
  box-shadow: 0 0 8px #57482d24;
}
.atlas-scroll__leaf--left .atlas-scroll__spindle { right: 0; }
.atlas-scroll__leaf--right .atlas-scroll__spindle { left: 0; }
.atlas-scroll__spindle::before,
.atlas-scroll__spindle::after {
  content: '';
  position: absolute;
  inset-inline: -3px;
  height: 9px;
  border: 1px solid #665a44;
  border-radius: 3px;
  background: linear-gradient(90deg, #796345, #b6a17b 45%, #88704e);
}
.atlas-scroll__spindle::before { top: -5px; }
.atlas-scroll__spindle::after { bottom: -5px; }
.atlas-scroll--unrolling .atlas-scroll__leaf--left { transform: translateX(-68%); }
.atlas-scroll--unrolling .atlas-scroll__leaf--right { transform: translateX(68%); }
.atlas-scroll__caption {
  position: absolute;
  inset: auto auto max(28px, env(safe-area-inset-bottom)) 50%;
  transform: translateX(-50%);
  display: grid;
  gap: 12px;
  min-width: max-content;
  padding: 10px 16px;
  background: #f1eddfed;
  color: var(--brand-deep-green);
  text-align: center;
  font: 13px/1.6 var(--brand-serif);
  letter-spacing: .14em;
}
.atlas-scroll__caption::after {
  content: '';
  width: 32px;
  height: 1px;
  margin: 0 auto;
  background: var(--scroll-ink);
  animation: scroll-breath 2.4s ease-in-out infinite;
}
.atlas-scroll--failed .atlas-scroll__caption::after { animation: none; }
@keyframes scroll-breath {
  0%, 100% { opacity: .35; transform: scaleX(.65); }
  50% { opacity: .85; transform: scaleX(1); }
}
.atlas-scroll__caption button {
  min-height: 44px;
  border: 0;
  background: none;
  color: var(--brand-red);
  text-decoration: underline;
  cursor: pointer;
}
.atlas-scroll__caption button:focus-visible { outline: 2px solid var(--brand-red); outline-offset: 3px; }
.atlas-scroll-leave-active {
  transition: visibility 1.1s step-end;
}
.atlas-scroll-leave-active .atlas-scroll__backing { transition: opacity .85s .15s ease-in-out; }
.atlas-scroll-leave-active .atlas-scroll__caption { transition: opacity .2s ease-out; }
.atlas-scroll-leave-active .atlas-scroll__leaf { transition-duration: 1.1s; }
.atlas-scroll-leave-to :is(.atlas-scroll__backing, .atlas-scroll__caption) { opacity: 0; }
.atlas-scroll-leave-to .atlas-scroll__leaf--left { transform: translateX(-101%); }
.atlas-scroll-leave-to .atlas-scroll__leaf--right { transform: translateX(101%); }
.atlas-scroll-leave-to { visibility: hidden; }
@media (prefers-reduced-motion: reduce) {
  .atlas-scroll .atlas-scroll__leaf,
  .atlas-scroll .atlas-scroll__painting,
  .atlas-scroll-leave-active,
  .atlas-scroll-leave-active :is(.atlas-scroll__backing, .atlas-scroll__caption) { transition: none; }
  .atlas-scroll__caption::after { animation: none; }
}
</style>
