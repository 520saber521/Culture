<template>
  <canvas
    ref="canvasRef"
    class="atlas-season-effects"
    :class="{ 'is-visible': visible }"
    aria-hidden="true"
  />
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { resolveMood } from '@/data/atlas/lighting'

const props = defineProps({
  season: { type: String, default: 'none' },
  mood: { type: String, default: 'noon' },
  active: Boolean,
  reduced: Boolean,
})

const canvasRef = ref(null)
const visible = computed(() => props.active && !props.reduced && props.season !== 'none')

let ctx = null
let width = 0
let height = 0
let dpr = 1
let raf = 0
let lastTime = 0
let elapsed = 0
let observer = null
let particles = []
let ripples = []
let currentModeKey = ''

function rand(min, max) {
  return min + Math.random() * (max - min)
}

function activeParticleMode() {
  if (props.season === 'summer') {
    return props.mood === 'night' || props.mood === 'dusk' ? 'summer-firefly' : 'summer-rain'
  }
  return props.season
}

function createParticle(mode, randomY = true) {
  const w = Math.max(width, 360)
  const h = Math.max(height, 420)
  const depth = rand(0.45, 1.0)

  if (mode === 'spring') {
    const shapes = ['petal', 'petal', 'petal', 'wisp']
    return {
      kind: shapes[Math.floor(Math.random() * shapes.length)],
      x: rand(-40, w + 40),
      y: randomY ? rand(-20, h) : rand(-60, -12),
      vx: rand(10, 26) * depth,
      vy: rand(14, 30) * depth,
      size: rand(5.5, 10.5) * depth,
      angle: rand(0, Math.PI * 2),
      spin: rand(-1.4, 1.4),
      flip: rand(0, Math.PI * 2),
      flipSpeed: rand(1.1, 2.4),
      swayAmp: rand(12, 28) * depth,
      swayFreq: rand(0.65, 1.35),
      phase: rand(0, Math.PI * 2),
      tone: Math.floor(Math.random() * 3),
      alpha: rand(0.45, 0.85) * depth,
    }
  }

  if (mode === 'autumn') {
    const leaves = ['ginkgo', 'ginkgo', 'maple', 'maple', 'wutong']
    return {
      kind: leaves[Math.floor(Math.random() * leaves.length)],
      x: rand(-50, w + 60),
      y: randomY ? rand(-20, h) : rand(-70, -14),
      vx: rand(-28, -10) * depth,
      vy: rand(18, 36) * depth,
      size: rand(7.5, 14) * depth,
      angle: rand(0, Math.PI * 2),
      spin: rand(-1.6, 1.6),
      flip: rand(0, Math.PI * 2),
      flipSpeed: rand(0.9, 2.0),
      swayAmp: rand(16, 36) * depth,
      swayFreq: rand(0.55, 1.2),
      phase: rand(0, Math.PI * 2),
      tone: Math.floor(Math.random() * 4),
      alpha: rand(0.55, 0.9) * (0.65 + 0.35 * depth),
    }
  }

  if (mode === 'winter') {
    const isCrystal = Math.random() < 0.35
    return {
      kind: isCrystal ? 'crystal' : 'flake',
      x: rand(-20, w + 20),
      y: randomY ? rand(-10, h) : rand(-40, -8),
      vx: rand(-12, 8) * depth,
      vy: rand(16, 38) * depth,
      size: (isCrystal ? rand(4.5, 7.8) : rand(2.1, 4.8)) * depth,
      angle: rand(0, Math.PI * 2),
      spin: rand(-0.6, 0.6),
      swayAmp: rand(8, 22) * depth,
      swayFreq: rand(0.5, 1.15),
      phase: rand(0, Math.PI * 2),
      alpha: rand(0.42, 0.86) * depth,
    }
  }

  if (mode === 'summer-rain') {
    return {
      kind: 'rain',
      x: rand(-60, w + 60),
      y: randomY ? rand(0, h) : rand(-90, -10),
      vx: -rand(26, 44) * depth,
      vy: rand(220, 340) * depth,
      len: rand(18, 36) * depth,
      alpha: rand(0.14, 0.34) * depth,
    }
  }

  // summer-firefly
  return {
    kind: 'firefly',
    x: rand(w * 0.08, w * 0.92),
    y: rand(h * 0.14, h * 0.86),
    vx: rand(-11, 11),
    vy: rand(-9, 9),
    size: rand(3.5, 7.5) * depth,
    phase: rand(0, Math.PI * 2),
    pulseSpeed: rand(1.1, 2.3),
    wanderFreq: rand(0.4, 0.9),
    alpha: rand(0.5, 0.95),
  }
}

function createRipple() {
  const w = Math.max(width, 360)
  const h = Math.max(height, 420)
  return {
    x: rand(w * 0.14, w * 0.88),
    y: rand(h * 0.16, h * 0.82),
    age: rand(0, 2.4),
    life: rand(2.4, 3.6),
    maxR: rand(18, 34),
  }
}

function seedParticles() {
  const mode = activeParticleMode()
  currentModeKey = mode
  const compact = width <= 720
  const counts = {
    spring: compact ? 15 : 26,
    autumn: compact ? 15 : 26,
    winter: compact ? 22 : 38,
    'summer-rain': compact ? 16 : 26,
    'summer-firefly': compact ? 14 : 24,
  }
  const n = counts[mode] || 0
  particles = Array.from({ length: n }, () => createParticle(mode, true))
  ripples = mode === 'summer-rain'
    ? Array.from({ length: compact ? 4 : 7 }, () => createRipple())
    : []
}

function drawPetal(p, isNight, isDusk) {
  const dayTones = ['#f2c2ca', '#fbf4e8', '#e8b4c0']
  const duskTones = ['#f0bfa7', '#fae8d4', '#dfa394']
  const nightTones = ['#d8ccd6', '#ece6e0', '#bfaebe']
  const palette = isNight ? nightTones : isDusk ? duskTones : dayTones
  const scaleY = 0.35 + 0.65 * Math.abs(Math.cos(p.flip))

  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(p.angle)
  ctx.scale(1, scaleY)
  ctx.globalAlpha = p.alpha * (isNight ? 0.72 : 0.88)

  if (p.kind === 'wisp') {
    ctx.fillStyle = isNight ? '#d7e3e4' : '#fdfbf5'
    ctx.beginPath()
    ctx.ellipse(0, 0, p.size * 0.52, p.size * 0.24, 0, 0, Math.PI * 2)
    ctx.fill()
  } else {
    const s = p.size
    ctx.fillStyle = palette[p.tone % palette.length]
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.65)
    ctx.bezierCurveTo(s * 0.68, -s * 0.42, s * 0.58, s * 0.45, 0, s * 0.7)
    ctx.bezierCurveTo(-s * 0.58, s * 0.45, -s * 0.68, -s * 0.42, 0, -s * 0.65)
    ctx.fill()
    ctx.strokeStyle = isNight ? 'rgba(255,250,240,0.22)' : 'rgba(173,36,64,0.16)'
    ctx.lineWidth = 0.6
    ctx.stroke()
  }
  ctx.restore()
}

function drawAutumnLeaf(p, isNight, isDusk) {
  const dayGinkgo = ['#ddb04e', '#cfa03e', '#e5be63', '#c88c38']
  const dayMaple = ['#ba4a34', '#c96839', '#a63b2d', '#d27c3e']
  const duskGinkgo = ['#e5b450', '#d89a3b', '#ecbe61', '#c77f34']
  const duskMaple = ['#b83e2b', '#cd5e33', '#9d3124', '#d87638']
  const nightGinkgo = ['#c8a358', '#b58d46', '#d4b36a', '#a97f3e']
  const nightMaple = ['#a84f3d', '#ba6642', '#944033', '#c07447']

  const ginkgoPalette = isNight ? nightGinkgo : isDusk ? duskGinkgo : dayGinkgo
  const maplePalette = isNight ? nightMaple : isDusk ? duskMaple : dayMaple
  const scaleY = 0.34 + 0.66 * Math.abs(Math.cos(p.flip))
  const s = p.size

  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(p.angle)
  ctx.scale(1, scaleY)
  ctx.globalAlpha = p.alpha * (isNight ? 0.78 : 0.92)

  if (p.kind === 'ginkgo') {
    ctx.fillStyle = ginkgoPalette[p.tone % ginkgoPalette.length]
    ctx.beginPath()
    ctx.moveTo(0, s * 0.62)
    ctx.quadraticCurveTo(-s * 0.95, s * 0.05, -s * 0.65, -s * 0.62)
    ctx.quadraticCurveTo(-s * 0.22, -s * 0.85, -s * 0.06, -s * 0.42)
    ctx.quadraticCurveTo(0, -s * 0.32, s * 0.06, -s * 0.42)
    ctx.quadraticCurveTo(s * 0.22, -s * 0.85, s * 0.65, -s * 0.62)
    ctx.quadraticCurveTo(s * 0.95, s * 0.05, 0, s * 0.62)
    ctx.closePath()
    ctx.fill()
    // Stem
    ctx.strokeStyle = isNight ? 'rgba(232,208,150,0.45)' : 'rgba(110,72,30,0.5)'
    ctx.lineWidth = 0.85
    ctx.beginPath()
    ctx.moveTo(0, s * 0.56)
    ctx.lineTo(0, s * 0.95)
    ctx.stroke()
  } else if (p.kind === 'maple') {
    ctx.fillStyle = maplePalette[p.tone % maplePalette.length]
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.85)
    ctx.lineTo(s * 0.22, -s * 0.32)
    ctx.lineTo(s * 0.78, -s * 0.42)
    ctx.lineTo(s * 0.42, s * 0.02)
    ctx.lineTo(s * 0.68, s * 0.42)
    ctx.lineTo(s * 0.14, s * 0.34)
    ctx.lineTo(0, s * 0.62)
    ctx.lineTo(-s * 0.14, s * 0.34)
    ctx.lineTo(-s * 0.68, s * 0.42)
    ctx.lineTo(-s * 0.42, s * 0.02)
    ctx.lineTo(-s * 0.78, -s * 0.42)
    ctx.lineTo(-s * 0.22, -s * 0.32)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = isNight ? 'rgba(255,222,180,0.28)' : 'rgba(92,32,22,0.3)'
    ctx.lineWidth = 0.65
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.55)
    ctx.lineTo(0, s * 0.92)
    ctx.stroke()
  } else {
    // Slender curved autumn leaf
    ctx.fillStyle = maplePalette[(p.tone + 1) % maplePalette.length]
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.82)
    ctx.quadraticCurveTo(s * 0.56, 0, 0, s * 0.82)
    ctx.quadraticCurveTo(-s * 0.56, 0, 0, -s * 0.82)
    ctx.fill()
    ctx.strokeStyle = isNight ? 'rgba(255,226,182,0.3)' : 'rgba(98,52,26,0.34)'
    ctx.lineWidth = 0.6
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.68)
    ctx.lineTo(0, s * 0.92)
    ctx.stroke()
  }
  ctx.restore()
}

function drawSnow(p, isNight, isDusk) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(p.angle)
  const color = isNight ? '#eef7fc' : isDusk ? '#fff3e4' : '#ffffff'
  const stroke = isNight ? 'rgba(222,242,252,0.88)' : isDusk ? 'rgba(255,240,224,0.78)' : 'rgba(116,146,154,0.48)'
  ctx.globalAlpha = p.alpha * (isNight ? 0.92 : 0.82)

  if (p.kind === 'crystal') {
    ctx.strokeStyle = isNight ? color : stroke
    ctx.lineWidth = 0.95
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3
      const dx = Math.cos(a) * p.size
      const dy = Math.sin(a) * p.size
      ctx.beginPath()
      ctx.moveTo(-dx, -dy)
      ctx.lineTo(dx, dy)
      ctx.stroke()
    }
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(0, 0, p.size * 0.24, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(0, 0, p.size, 0, Math.PI * 2)
    ctx.fill()
    if (!isNight) {
      ctx.strokeStyle = 'rgba(104, 134, 142, 0.24)'
      ctx.lineWidth = 0.6
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawRainAndRipples(dt, isDawn) {
  const stroke = isDawn ? 'rgba(102, 144, 156, 0.55)' : 'rgba(92, 128, 122, 0.45)'
  ctx.save()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 0.95
  ctx.lineCap = 'round'
  for (const p of particles) {
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.y > height + 30 || p.x < -80) {
      Object.assign(p, createParticle('summer-rain', false))
    }
    ctx.globalAlpha = p.alpha
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(p.x + p.vx * 0.055, p.y + p.len)
    ctx.stroke()
  }

  for (const r of ripples) {
    r.age += dt
    if (r.age >= r.life) {
      Object.assign(r, createRipple(), { age: 0 })
    }
    const progress = r.age / r.life
    const radius = r.maxR * progress
    const alpha = Math.sin(progress * Math.PI) * 0.26
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.ellipse(r.x, r.y, radius, radius * 0.44, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

function drawFireflies(dt, isNight) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (const p of particles) {
    const wanderX = Math.sin(elapsed * p.wanderFreq + p.phase) * 14
    const wanderY = Math.cos(elapsed * (p.wanderFreq * 0.85) + p.phase) * 10
    p.x += (p.vx + wanderX) * dt
    p.y += (p.vy + wanderY) * dt
    if (p.x < -30) p.x = width + 20
    if (p.x > width + 30) p.x = -20
    if (p.y < -30) p.y = height + 20
    if (p.y > height + 30) p.y = -20

    const blink = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * p.pulseSpeed + p.phase), 1.6)
    const r = p.size * (1.2 + 0.5 * blink)
    const grad = ctx.createRadialGradient(p.x, p.y, 0.2, p.x, p.y, r * 2.2)
    if (isNight) {
      grad.addColorStop(0, 'rgba(255, 250, 196, 0.96)')
      grad.addColorStop(0.35, 'rgba(238, 224, 122, 0.52)')
      grad.addColorStop(1, 'rgba(218, 198, 92, 0)')
    } else {
      grad.addColorStop(0, 'rgba(255, 240, 168, 0.82)')
      grad.addColorStop(0.4, 'rgba(244, 190, 92, 0.36)')
      grad.addColorStop(1, 'rgba(244, 190, 92, 0)')
    }
    ctx.globalAlpha = p.alpha * blink * (isNight ? 0.95 : 0.72)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function step(now) {
  raf = 0
  if (!visible.value || !ctx || document.hidden) return
  const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.08) : 0.016
  lastTime = now
  elapsed += dt

  const mode = activeParticleMode()
  if (mode !== currentModeKey) seedParticles()

  ctx.clearRect(0, 0, width, height)
  const moodObj = resolveMood(props.mood)
  const isNight = moodObj.isDark
  const isDusk = props.mood === 'dusk'
  const isDawn = props.mood === 'dawn'

  if (mode === 'summer-rain') {
    drawRainAndRipples(dt, isDawn)
  } else if (mode === 'summer-firefly') {
    drawFireflies(dt, isNight)
  } else {
    const gust = Math.sin(elapsed * 0.42) * 10
    for (const p of particles) {
      const sway = Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp
      p.x += (p.vx + gust * 0.45 + sway * 0.42) * dt
      p.y += p.vy * dt
      p.angle += p.spin * dt
      if (p.flip !== undefined) p.flip += p.flipSpeed * dt

      const outBottom = p.y > height + 36
      const outLeft = p.x < -70
      const outRight = p.x > width + 70
      if (outBottom || outLeft || outRight) {
        const fresh = createParticle(mode, false)
        if (!outBottom) {
          fresh.y = rand(0, height * 0.7)
          fresh.x = outLeft ? width + 24 : -24
        }
        Object.assign(p, fresh)
      }

      if (mode === 'spring') drawPetal(p, isNight, isDusk)
      else if (mode === 'autumn') drawAutumnLeaf(p, isNight, isDusk)
      else if (mode === 'winter') drawSnow(p, isNight, isDusk)
    }
  }

  raf = requestAnimationFrame(step)
}

function start() {
  if (!visible.value || raf || document.hidden || !ctx) return
  lastTime = 0
  raf = requestAnimationFrame(step)
}

function stop() {
  if (raf) {
    cancelAnimationFrame(raf)
    raf = 0
  }
  if (ctx) ctx.clearRect(0, 0, width, height)
}

function resize() {
  const el = canvasRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  width = Math.max(1, Math.round(rect.width))
  height = Math.max(1, Math.round(rect.height))
  dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  el.width = Math.round(width * dpr)
  el.height = Math.round(height * dpr)
  ctx = el.getContext('2d')
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (visible.value) {
    seedParticles()
    start()
  }
}

function onVisibility() {
  if (document.hidden) stop()
  else if (visible.value) start()
}

watch(visible, (on) => {
  if (on) {
    seedParticles()
    start()
  } else {
    stop()
  }
})
watch(() => [props.season, props.mood], () => {
  if (!visible.value) return
  const mode = activeParticleMode()
  if (mode !== currentModeKey) seedParticles()
})

onMounted(() => {
  resize()
  observer = new ResizeObserver(resize)
  if (canvasRef.value) observer.observe(canvasRef.value)
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  stop()
  observer?.disconnect()
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>

<style scoped>
.atlas-season-effects {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.6s ease;
}
.atlas-season-effects.is-visible {
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  .atlas-season-effects {
    display: none;
  }
}
</style>
