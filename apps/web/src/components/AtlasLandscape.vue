<template>
  <div
    class="atlas-landscape"
    :class="[`mood-${activeMood.id}`, { 'is-night': activeMood.isDark, 'is-reduced': reduced }]"
    :style="{ '--atlas-bg': activeMood.paper, '--sweep-color': activeMood.sweepColor }"
    aria-hidden="true"
  >
    <!-- Ambient sky light wash tailored to each mood -->
    <div class="sky-wash"></div>

    <!-- Dawn: drifting pearl-celadon morning mist bands -->
    <div class="dawn-mist">
      <span class="mist-band mist-band--a"></span>
      <span class="mist-band mist-band--b"></span>
    </div>

    <!-- Dusk: warm sunset western horizon breathing glow -->
    <div class="dusk-glow"></div>

    <!-- Night: restrained mineral-silk starlight pinpricks -->
    <div class="night-stars">
      <span
        v-for="(star, idx) in stars"
        :key="idx"
        class="star-dot"
        :style="{ left: `${star[0]}%`, top: `${star[1]}%`, width: `${star[2]}px`, height: `${star[2]}px`, animationDelay: `${star[3]}s` }"
      ></span>
    </div>

    <!-- Brief atmospheric light-sweep when switching time of day -->
    <div v-if="sweepKey" :key="sweepKey" class="mood-sweep"></div>

    <svg class="distant-shore" viewBox="0 0 620 440" fill="none">
      <path d="M-20 315L32 264L62 277L110 207L137 226L173 165L203 207L229 192L274 246L310 230L348 269L391 259L439 307L494 293L548 335L620 351V440H-20Z" :fill="activeMood.shoreFill" :opacity="activeMood.isDark ? '.28' : '.12'" />
      <path d="M-20 350L37 315L78 330L127 277L160 295L192 267L232 313L274 290L322 335L371 313L422 349L473 333L529 365L620 382" :stroke="activeMood.shoreStroke" :opacity="activeMood.isDark ? '.36' : '.24'" />
      <path d="M0 315L32 264L62 277L110 207L137 226L173 165L203 207L229 192L274 246L310 230L348 269M110 207L104 259L86 291M173 165L171 239L198 280M229 192L221 258L243 277M23 382Q133 356 228 378T440 396T620 411M0 403Q123 379 216 399T432 418" :stroke="activeMood.shoreStroke" :opacity="activeMood.isDark ? '.28' : '.18'" />
    </svg>
  </div>
</template>
<script setup>
import { computed, ref, watch } from 'vue'
import { resolveMood } from '@/data/atlas/lighting'

const props = defineProps({
  mood: { type: String, default: 'noon' },
  reduced: Boolean,
})
const activeMood = computed(() => resolveMood(props.mood))
const sweepKey = ref(0)
watch(() => props.mood, (next, prev) => {
  if (prev && next !== prev && !props.reduced) sweepKey.value += 1
})

// Sparse, quiet star coordinates placed along upper/outer margins so they never clutter city labels.
const stars = [
  [8, 14, 2, 0.2], [17, 21, 1.5, 1.8], [26, 12, 2, 3.1], [34, 18, 1.5, 0.9],
  [46, 13, 1.5, 2.4], [84, 20, 2, 1.1], [91, 28, 1.5, 2.7], [88, 43, 2, 0.5],
  [94, 52, 1.5, 3.6], [12, 42, 1.5, 2.1], [21, 56, 2, 1.4], [92, 72, 1.5, 2.9],
  [79, 15, 1.5, 0.7], [68, 11, 2, 3.4],
]
</script>
<style scoped>
.atlas-landscape{position:absolute;inset:0;pointer-events:none;overflow:hidden;background:var(--atlas-bg, #e9eee6);transition:background-color .9s cubic-bezier(.22,1,.36,1)}
.atlas-landscape:after{content:'';position:absolute;inset:0;background:url('/paper-grain.svg');opacity:.13;transition:opacity .9s ease}
.atlas-landscape.is-night:after{opacity:.055}

.sky-wash{position:absolute;inset:0;transition:opacity .95s ease,background .95s ease;opacity:.9}
.mood-dawn .sky-wash{background:radial-gradient(ellipse 75% 58% at 78% 18%, rgb(255 247 232 / 55%), rgb(206 230 236 / 26%) 46%, transparent 78%)}
.mood-noon .sky-wash{background:radial-gradient(ellipse 68% 54% at 28% 16%, rgb(255 253 242 / 46%), transparent 72%)}
.mood-dusk .sky-wash{background:radial-gradient(ellipse 84% 68% at 14% 24%, rgb(255 186 118 / 44%), rgb(235 164 128 / 18%) 48%, transparent 80%)}
.mood-night .sky-wash{background:radial-gradient(ellipse 72% 58% at 82% 20%, rgb(62 118 142 / 26%), rgb(14 36 49 / 22%) 52%, transparent 82%)}

/* Dawn drifting mist */
.dawn-mist{position:absolute;inset:0;opacity:0;transition:opacity 1s ease}
.mood-dawn .dawn-mist{opacity:1}
.mist-band{position:absolute;inset-inline:-18%;height:34%;border-radius:50%;filter:blur(26px);background:linear-gradient(90deg,transparent,rgb(245 252 254 / 52%) 35%,rgb(232 246 248 / 64%) 62%,transparent)}
.mist-band--a{top:14%;animation:mist-drift-a 24s ease-in-out infinite alternate}
.mist-band--b{bottom:20%;height:30%;opacity:.75;animation:mist-drift-b 31s ease-in-out infinite alternate}
@keyframes mist-drift-a{from{transform:translate3d(-4%,0,0)}to{transform:translate3d(5%,2%,0)}}
@keyframes mist-drift-b{from{transform:translate3d(4%,1%,0)}to{transform:translate3d(-5%,-2%,0)}}

/* Dusk breathing amber sunset glow */
.dusk-glow{position:absolute;inset:-10% 35% 15% -15%;opacity:0;border-radius:50%;filter:blur(34px);background:radial-gradient(circle at 38% 42%,rgb(255 170 92 / 44%),rgb(228 124 88 / 16%) 55%,transparent 76%);transition:opacity 1s ease}
.mood-dusk .dusk-glow{opacity:1;animation:dusk-breathe 9s ease-in-out infinite alternate}
@keyframes dusk-breathe{from{transform:scale(1);opacity:.78}to{transform:scale(1.07);opacity:1}}

/* Night subtle starlight */
.night-stars{position:absolute;inset:0;opacity:0;transition:opacity 1.1s ease}
.mood-night .night-stars{opacity:1}
.star-dot{position:absolute;border-radius:50%;background:#eef6fa;box-shadow:0 0 6px rgb(190 228 245 / 70%);opacity:.22;animation:star-twinkle 4.8s ease-in-out infinite alternate}
@keyframes star-twinkle{from{opacity:.14;transform:scale(.85)}to{opacity:.52;transform:scale(1.15)}}

/* One-shot atmospheric veil sweep on mood change */
.mood-sweep{position:absolute;inset:0;background:radial-gradient(circle at 75% 16%,var(--sweep-color),transparent 72%);animation:mood-sweep .92s cubic-bezier(.22,1,.36,1) forwards}
@keyframes mood-sweep{0%{opacity:0;transform:scale(.88)}32%{opacity:.85}100%{opacity:0;transform:scale(1.16)}}

.distant-shore{position:absolute;bottom:8%;left:-5%;width:40%;max-width:620px}
.distant-shore path{transition:fill .85s ease,stroke .85s ease,opacity .85s ease}
@media(max-width:720px){.distant-shore{width:78%;left:-35%;bottom:28%;opacity:.6}}
.is-reduced .mist-band,.is-reduced .dusk-glow,.is-reduced .star-dot,.is-reduced .mood-sweep{animation:none!important}
@media(prefers-reduced-motion:reduce){.atlas-landscape,.atlas-landscape:after,.sky-wash,.dawn-mist,.dusk-glow,.night-stars,.distant-shore path{transition:none}.mist-band,.dusk-glow,.star-dot,.mood-sweep{animation:none!important}}
</style>
