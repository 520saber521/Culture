<script setup>
import { computed, ref, watch } from 'vue'
import { ElDialog, ElMessage } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/message/style/css'
import { buildDesignBrief } from '@/data/creativeWorkbench'

const props = defineProps({
  modelValue: Boolean,
  src: { type: String, default: '' },
  title: { type: String, default: '江苏文创作品' },
  city: { type: String, default: '' },
  prompt: { type: String, default: '' },
  elementId: { type: String, default: '' },
  initialCarrier: { type: String, default: 'fan' },
})
const emit = defineEmits(['update:modelValue'])

const open = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const carriers = [
  { id: 'fan', name: '江南折扇', note: '竹骨宣纸扇面 · 适合花鸟山水与纹样' },
  { id: 'tote', name: '棉麻托特包', note: '本白帆布印制 · 适合方正构图与印染' },
  { id: 'bookmark', name: '宣纸书签', note: '竖版流苏题签 · 适合局部细景与题字' },
  { id: 'frame', name: '实木装裱画框', note: '暖白卡纸装裱 · 保留原作完整比例' },
  { id: 'magnet', name: '国风冰箱贴', note: '鎏金描边珐琅磁贴 · 适合石刻与印记' },
  { id: 'postcard', name: '江南明信片', note: '经典邮票邮戳版式 · 适合城市风物' },
  { id: 'phonecase', name: '文创手机壳', note: '磨砂护壳满版印制 · 适合竖构图插画' },
  { id: 'badge', name: '釉面金属徽章', note: '圆形烤漆胸章 · 适合中心对称纹样' },
  { id: 'scarf', name: '苏韵方丝巾', note: '双层回纹真丝方巾 · 适合云锦与苏绣' },
  { id: 'giftbox', name: '伴手礼包装盒', note: '天地盖腰封礼盒 · 适合茶礼与非遗礼盒' },
]

const activeCarrier = ref(props.initialCarrier || 'fan')
const fitMode = ref('cover')
const naturalRatio = ref(null)
const scale = ref(100)
const offsetX = ref(0)
const offsetY = ref(0)
const exporting = ref('')

const carrierTargetRatio = {
  fan: 1.74,
  tote: 1,
  bookmark: 0.58,
  frame: null,
  magnet: 1.33,
  postcard: 1.33,
  phonecase: 0.52,
  badge: 1,
  scarf: 1,
  giftbox: 1.33,
}
const currentCarrier = computed(() => carriers.find(c => c.id === activeCarrier.value) || carriers[0])
const designBrief = computed(() => buildDesignBrief({
  title: props.title,
  prompt: props.prompt,
  city: props.city,
  elementId: props.elementId,
  carrier: activeCarrier.value,
}))
const frameAspect = computed(() => {
  const r = naturalRatio.value
  if (!r) return '4 / 3'
  if (r >= 1.55) return '16 / 9'
  if (r >= 1.12) return '4 / 3'
  if (r <= 0.65) return '9 / 16'
  if (r <= 0.88) return '3 / 4'
  return '1 / 1'
})
const framePortrait = computed(() => Boolean(naturalRatio.value && naturalRatio.value < 0.9))
const ratioMismatch = computed(() => {
  const target = carrierTargetRatio[activeCarrier.value]
  if (!target || !naturalRatio.value) return false
  const factor = Math.max(naturalRatio.value / target, target / naturalRatio.value)
  return factor >= 1.42
})
const artStyle = computed(() => ({
  objectFit: fitMode.value,
  transform: `translate(${offsetX.value}%, ${offsetY.value}%) scale(${scale.value / 100})`,
}))

function onImageLoad(event) {
  const { naturalWidth, naturalHeight } = event.currentTarget || {}
  if (naturalWidth && naturalHeight) naturalRatio.value = naturalWidth / naturalHeight
}

function resetTransform() {
  scale.value = 100
  offsetX.value = 0
  offsetY.value = 0
  fitMode.value = 'cover'
}

watch(() => props.src, () => {
  naturalRatio.value = null
  resetTransform()
})
watch(() => props.initialCarrier, (val) => {
  if (val && carriers.some(c => c.id === val)) activeCarrier.value = val
})

async function loadExportImage(url) {
  if (!url) throw new Error('暂无可导出的画面')
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error('fetch failed')
    const blob = await res.blob()
    const blobUrl = URL.createObjectURL(blob)
    try {
      return await new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = reject
        img.src = blobUrl
      })
    } finally {
      URL.revokeObjectURL(blobUrl)
    }
  } catch {
    return await new Promise((resolve, reject) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('图片跨域受限，建议先下载原图'))
      img.src = url
    })
  }
}

function drawCoverArt(ctx, img, x, y, w, h) {
  const imgRatio = img.width / img.height
  const boxRatio = w / h
  let dw = w
  let dh = h
  const fitContain = fitMode.value === 'contain'
  if (fitContain ? imgRatio > boxRatio : imgRatio < boxRatio) {
    dw = w
    dh = w / imgRatio
  } else {
    dh = h
    dw = h * imgRatio
  }
  const factor = scale.value / 100
  dw *= factor
  dh *= factor
  const dx = x + (w - dw) / 2 + (offsetX.value / 100) * w
  const dy = y + (h - dh) / 2 + (offsetY.value / 100) * h
  ctx.drawImage(img, dx, dy, dw, dh)
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
}

function drawCarrierOnCanvas(ctx, img, cx, cy, boxW, boxH, carrierId) {
  ctx.save()
  if (carrierId === 'fan') {
    const ox = cx
    const oy = cy + boxH * 0.42
    const outerR = Math.min(boxW * 0.48, boxH * 0.72)
    const innerR = outerR * 0.46
    const startA = -Math.PI * 0.84
    const endA = -Math.PI * 0.16

    // Bamboo ribs
    ctx.strokeStyle = '#B38F5A'
    ctx.lineWidth = 6
    ctx.lineCap = 'round'
    for (let i = 0; i <= 6; i++) {
      const a = startA + ((endA - startA) * i) / 6
      ctx.beginPath()
      ctx.moveTo(ox, oy)
      ctx.lineTo(ox + Math.cos(a) * innerR, oy + Math.sin(a) * innerR)
      ctx.stroke()
    }
    ctx.strokeStyle = '#8F6A3B'
    ctx.lineWidth = 11
    for (const a of [startA, endA]) {
      ctx.beginPath()
      ctx.moveTo(ox, oy)
      ctx.lineTo(ox + Math.cos(a) * outerR, oy + Math.sin(a) * outerR)
      ctx.stroke()
    }

    // Fan leaf clip
    ctx.beginPath()
    ctx.arc(ox, oy, outerR, startA, endA)
    ctx.arc(ox, oy, innerR, endA, startA, true)
    ctx.closePath()
    ctx.save()
    ctx.clip()
    ctx.fillStyle = '#FAF6EB'
    ctx.fillRect(ox - outerR, oy - outerR, outerR * 2, outerR)
    drawCoverArt(ctx, img, ox - outerR, oy - outerR, outerR * 2, outerR * 0.86)
    ctx.restore()
    ctx.strokeStyle = '#C8B698'
    ctx.lineWidth = 3
    ctx.stroke()

    ctx.fillStyle = '#6F4E29'
    ctx.beginPath()
    ctx.arc(ox, oy, 11, 0, Math.PI * 2)
    ctx.fill()
  } else if (carrierId === 'badge') {
    const r = Math.min(boxW, boxH) * 0.34
    ctx.shadowColor = 'rgba(40,43,37,0.22)'
    ctx.shadowBlur = 28
    ctx.shadowOffsetY = 12
    ctx.fillStyle = '#C8A464'
    ctx.beginPath()
    ctx.arc(cx, cy, r + 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.save()
    ctx.clip()
    drawCoverArt(ctx, img, cx - r, cy - r, r * 2, r * 2)
    ctx.restore()
    ctx.strokeStyle = '#F7EFE0'
    ctx.lineWidth = 4
    ctx.stroke()
  } else if (carrierId === 'phonecase') {
    const cw = Math.min(boxW * 0.44, 300)
    const ch = cw * 1.92
    const x = cx - cw / 2
    const y = cy - ch / 2
    ctx.shadowColor = 'rgba(40,43,37,0.2)'
    ctx.shadowBlur = 28
    ctx.shadowOffsetY = 12
    drawRoundedRect(ctx, x - 8, y - 8, cw + 16, ch + 16, 42)
    ctx.fillStyle = '#3B3630'
    ctx.fill()
    ctx.shadowColor = 'transparent'
    drawRoundedRect(ctx, x, y, cw, ch, 34)
    ctx.save()
    ctx.clip()
    drawCoverArt(ctx, img, x, y, cw, ch)
    ctx.restore()
    // Camera island
    drawRoundedRect(ctx, x + 20, y + 20, 86, 86, 20)
    ctx.fillStyle = '#262421'
    ctx.fill()
    for (const [lx, ly] of [[44, 44], [44, 82], [82, 63]]) {
      ctx.fillStyle = '#141312'
      ctx.beginPath()
      ctx.arc(x + lx, y + ly, 13, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#6A655D'
      ctx.lineWidth = 2
      ctx.stroke()
    }
  } else if (carrierId === 'bookmark') {
    const bw = Math.min(boxW * 0.32, 220)
    const bh = bw * 2.25
    const x = cx - bw / 2
    const y = cy - bh / 2 + 12
    ctx.shadowColor = 'rgba(40,43,37,0.18)'
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 10
    drawRoundedRect(ctx, x, y, bw, bh, 6)
    ctx.fillStyle = '#FDF9EF'
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = '#C9BA9E'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.save()
    ctx.beginPath()
    ctx.rect(x + 14, y + 48, bw - 28, bh - 118)
    ctx.clip()
    drawCoverArt(ctx, img, x + 14, y + 48, bw - 28, bh - 118)
    ctx.restore()
    ctx.fillStyle = '#AD2440'
    ctx.fillRect(x + bw - 48, y + bh - 54, 32, 34)
    ctx.fillStyle = '#FFF8E9'
    ctx.font = '600 13px serif'
    ctx.textAlign = 'center'
    ctx.fillText('造物', x + bw - 32, y + bh - 33)
  } else if (carrierId === 'postcard') {
    const pw = Math.min(boxW * 0.78, 620)
    const ph = pw * 0.66
    const x = cx - pw / 2
    const y = cy - ph / 2
    ctx.shadowColor = 'rgba(40,43,37,0.18)'
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 10
    ctx.fillStyle = '#FFFDF7'
    ctx.fillRect(x, y, pw, ph)
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = '#D5C9B6'
    ctx.lineWidth = 2
    ctx.strokeRect(x, y, pw, ph)
    ctx.save()
    ctx.beginPath()
    ctx.rect(x + 22, y + 22, pw * 0.68, ph - 44)
    ctx.clip()
    drawCoverArt(ctx, img, x + 22, y + 22, pw * 0.68, ph - 44)
    ctx.restore()
    // Stamp & lines on right
    const rx = x + pw * 0.74
    ctx.strokeStyle = '#B8A890'
    ctx.strokeRect(rx + 42, y + 28, 72, 86)
    ctx.fillStyle = '#AD2440'
    ctx.font = '500 14px serif'
    ctx.textAlign = 'center'
    ctx.fillText('江苏', rx + 78, y + 76)
    ctx.strokeStyle = '#D5C9B6'
    for (let i = 0; i < 4; i++) {
      const ly = y + ph - 120 + i * 26
      ctx.beginPath()
      ctx.moveTo(rx, ly)
      ctx.lineTo(x + pw - 22, ly)
      ctx.stroke()
    }
  } else if (carrierId === 'scarf') {
    const sw = Math.min(boxW, boxH) * 0.74
    const x = cx - sw / 2
    const y = cy - sw / 2
    ctx.shadowColor = 'rgba(40,43,37,0.18)'
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 10
    ctx.fillStyle = '#FAF5E8'
    ctx.fillRect(x, y, sw, sw)
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = '#8E1932'
    ctx.lineWidth = 10
    ctx.strokeRect(x + 14, y + 14, sw - 28, sw - 28)
    ctx.strokeStyle = '#C8A464'
    ctx.lineWidth = 2
    ctx.strokeRect(x + 28, y + 28, sw - 56, sw - 56)
    ctx.save()
    ctx.beginPath()
    ctx.rect(x + 36, y + 36, sw - 72, sw - 72)
    ctx.clip()
    drawCoverArt(ctx, img, x + 36, y + 36, sw - 72, sw - 72)
    ctx.restore()
  } else if (carrierId === 'magnet') {
    const mw = Math.min(boxW, boxH) * 0.62
    const mh = mw * 0.78
    const x = cx - mw / 2
    const y = cy - mh / 2
    ctx.shadowColor = 'rgba(40,43,37,0.22)'
    ctx.shadowBlur = 26
    ctx.shadowOffsetY = 12
    drawRoundedRect(ctx, x - 10, y - 10, mw + 20, mh + 20, 22)
    ctx.fillStyle = '#C7A25E'
    ctx.fill()
    ctx.shadowColor = 'transparent'
    drawRoundedRect(ctx, x, y, mw, mh, 16)
    ctx.save()
    ctx.clip()
    drawCoverArt(ctx, img, x, y, mw, mh)
    ctx.restore()
  } else if (carrierId === 'giftbox') {
    const gw = Math.min(boxW * 0.68, 520)
    const gh = gw * 0.84
    const x = cx - gw / 2
    const y = cy - gh / 2
    ctx.shadowColor = 'rgba(40,43,37,0.2)'
    ctx.shadowBlur = 28
    ctx.shadowOffsetY = 14
    ctx.fillStyle = '#F2E7D3'
    ctx.fillRect(x, y, gw, gh)
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = '#B89A67'
    ctx.lineWidth = 3
    ctx.strokeRect(x, y, gw, gh)
    ctx.save()
    ctx.beginPath()
    ctx.rect(x + 24, y + 24, gw - 48, gh - 108)
    ctx.clip()
    drawCoverArt(ctx, img, x + 24, y + 24, gw - 48, gh - 108)
    ctx.restore()
    // Crimson waist band
    ctx.fillStyle = '#AD2440'
    ctx.fillRect(x, y + gh - 72, gw, 44)
    ctx.fillStyle = '#FFF8E9'
    ctx.font = '600 18px serif'
    ctx.textAlign = 'center'
    ctx.fillText(`江苏文创 · ${props.title.slice(0, 14)}`, cx, y + gh - 43)
  } else if (carrierId === 'tote') {
    const tw = Math.min(boxW * 0.54, 400)
    const th = tw * 1.15
    const x = cx - tw / 2
    const y = cy - th / 2 + 28
    // Handle
    ctx.strokeStyle = '#D9CFB8'
    ctx.lineWidth = 14
    ctx.beginPath()
    ctx.arc(cx, y + 4, tw * 0.24, Math.PI, 0)
    ctx.stroke()
    ctx.shadowColor = 'rgba(40,43,37,0.16)'
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 10
    drawRoundedRect(ctx, x, y, tw, th, 10)
    ctx.fillStyle = '#F3ECDC'
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = '#D3C6AE'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.save()
    ctx.beginPath()
    ctx.rect(x + 28, y + 32, tw - 56, tw - 56)
    ctx.clip()
    drawCoverArt(ctx, img, x + 28, y + 32, tw - 56, tw - 56)
    ctx.restore()
  } else {
    // Framed print adapts frame orientation to the artwork's aspect ratio.
    const ratio = img.width && img.height ? Math.max(0.56, Math.min(1.78, img.width / img.height)) : 4 / 3
    let fw = Math.min(boxW * 0.72, 560)
    let fh = fw / ratio + 32
    const maxH = Math.min(boxH * 0.86, 620)
    if (fh > maxH) {
      fh = maxH
      fw = (fh - 32) * ratio
    }
    const x = cx - fw / 2
    const y = cy - fh / 2
    ctx.shadowColor = 'rgba(40,43,37,0.22)'
    ctx.shadowBlur = 28
    ctx.shadowOffsetY = 12
    ctx.fillStyle = '#4B3623'
    ctx.fillRect(x, y, fw, fh)
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = '#FBF8EF'
    ctx.fillRect(x + 20, y + 20, fw - 40, fh - 40)
    ctx.save()
    ctx.beginPath()
    ctx.rect(x + 42, y + 40, fw - 84, fh - 96)
    ctx.clip()
    ctx.fillStyle = '#FAF6EB'
    ctx.fillRect(x + 42, y + 40, fw - 84, fh - 96)
    drawCoverArt(ctx, img, x + 42, y + 40, fw - 84, fh - 96)
    ctx.restore()
  }
  ctx.restore()
}

function wrapLines(ctx, text, maxWidth, maxLines = 4) {
  const chars = [...String(text || '')]
  const lines = []
  let line = ''
  for (const ch of chars) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line)
      line = ch
      if (lines.length >= maxLines) break
    } else {
      line += ch
    }
  }
  if (line && lines.length < maxLines) lines.push(line)
  return lines
}

function triggerDownload(canvas, filename) {
  const link = document.createElement('a')
  link.download = filename
  link.href = canvas.toDataURL('image/png')
  link.click()
}

async function exportMockupPng() {
  if (exporting.value) return
  exporting.value = 'mockup'
  try {
    const img = await loadExportImage(props.src)
    const canvas = document.createElement('canvas')
    canvas.width = 1600
    canvas.height = 1200
    const ctx = canvas.getContext('2d')

    ctx.fillStyle = '#F7F3E9'
    ctx.fillRect(0, 0, 1600, 1200)
    ctx.strokeStyle = '#D5C9B6'
    ctx.lineWidth = 2
    ctx.strokeRect(36, 36, 1528, 1128)

    drawCarrierOnCanvas(ctx, img, 800, 560, 1080, 780, activeCarrier.value)

    // Footer title & red seal
    ctx.fillStyle = '#282B25'
    ctx.font = '600 32px "Noto Serif SC", serif'
    ctx.textAlign = 'left'
    ctx.fillText(props.title || '江苏文创作品', 76, 1098)

    ctx.fillStyle = '#64665C'
    ctx.font = '400 20px sans-serif'
    ctx.fillText(`${currentCarrier.value.name} · ${currentCarrier.value.note}`, 76, 1134)

    ctx.fillStyle = '#AD2440'
    ctx.fillRect(1454, 1068, 70, 70)
    ctx.fillStyle = '#FFF8E9'
    ctx.font = '600 22px serif'
    ctx.textAlign = 'center'
    ctx.fillText('江苏', 1489, 1098)
    ctx.fillText('造物', 1489, 1126)

    const safe = (props.title || 'jiangsu-mockup').replace(/[^\w\u4e00-\u9fa5-]+/g, '_').slice(0, 24)
    triggerDownload(canvas, `${safe}-${currentCarrier.value.name}.png`)
    ElMessage.success('高清样机效果图已导出')
  } catch (err) {
    ElMessage.error(err.message || '导出失败，请稍后重试')
  } finally {
    exporting.value = ''
  }
}

async function exportPresentationBoardPng() {
  if (exporting.value) return
  exporting.value = 'board'
  try {
    const img = await loadExportImage(props.src)
    const brief = designBrief.value
    const canvas = document.createElement('canvas')
    canvas.width = 1600
    canvas.height = 1000
    const ctx = canvas.getContext('2d')

    ctx.fillStyle = '#F7F3E9'
    ctx.fillRect(0, 0, 1600, 1000)
    ctx.strokeStyle = '#D5C9B6'
    ctx.lineWidth = 2
    ctx.strokeRect(32, 32, 1536, 936)

    // Left: carrier mockup preview
    ctx.fillStyle = '#EEE7D9'
    ctx.fillRect(64, 68, 860, 864)
    drawCarrierOnCanvas(ctx, img, 494, 496, 760, 740, activeCarrier.value)

    // Right: editorial design specification board
    const rx = 972
    ctx.fillStyle = '#AD2440'
    ctx.font = '600 18px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('JIANGSU CREATIVE DESIGN BOARD · 文创方案展板', rx, 116)

    ctx.fillStyle = '#282B25'
    ctx.font = '600 42px "Noto Serif SC", serif'
    ctx.fillText(brief.title.slice(0, 14), rx, 178)

    ctx.fillStyle = '#64665C'
    ctx.font = '400 20px sans-serif'
    ctx.fillText(`所属地域：${brief.city} · 文化脉络：${brief.elementName}`, rx, 222)
    ctx.fillText(`应用载体：${brief.carrierName}`, rx, 256)

    ctx.strokeStyle = '#D5C9B6'
    ctx.beginPath()
    ctx.moveTo(rx, 286)
    ctx.lineTo(1532, 286)
    ctx.stroke()

    // Palette swatches
    ctx.fillStyle = '#4E5149'
    ctx.font = '600 20px "Noto Serif SC", serif'
    ctx.fillText('东方配色体系', rx, 330)
    brief.palette.forEach((swatch, i) => {
      const sx = rx + i * 136
      ctx.fillStyle = swatch.hex
      ctx.fillRect(sx, 350, 116, 56)
      ctx.strokeStyle = '#C9BDA7'
      ctx.strokeRect(sx, 350, 116, 56)
      ctx.fillStyle = '#282B25'
      ctx.font = '500 16px sans-serif'
      ctx.fillText(swatch.name, sx, 430)
      ctx.fillStyle = '#64665C'
      ctx.font = '400 14px monospace'
      ctx.fillText(swatch.hex, sx, 452)
    })

    // Meaning & Concept
    ctx.fillStyle = '#4E5149'
    ctx.font = '600 20px "Noto Serif SC", serif'
    ctx.fillText('文化寓意', rx, 514)
    ctx.fillStyle = '#282B25'
    ctx.font = '400 19px sans-serif'
    wrapLines(ctx, brief.meaning, 540, 3).forEach((line, idx) => {
      ctx.fillText(line, rx, 548 + idx * 32)
    })

    ctx.fillStyle = '#4E5149'
    ctx.font = '600 20px "Noto Serif SC", serif'
    ctx.fillText('设计理念与工艺适配', rx, 676)
    ctx.fillStyle = '#282B25'
    ctx.font = '400 19px sans-serif'
    wrapLines(ctx, brief.concept, 540, 4).forEach((line, idx) => {
      ctx.fillText(line, rx, 710 + idx * 32)
    })

    // Seal at bottom right
    ctx.fillStyle = '#AD2440'
    ctx.fillRect(1462, 862, 68, 68)
    ctx.fillStyle = '#FFF8E9'
    ctx.font = '600 21px serif'
    ctx.textAlign = 'center'
    ctx.fillText('江苏', 1496, 892)
    ctx.fillText('文创', 1496, 920)

    ctx.fillStyle = '#64665C'
    ctx.font = '400 16px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('江苏文化传承与创新平台 · AI 文创设计工作台生成', rx, 916)

    const safe = (brief.title || 'jiangsu-board').replace(/[^\w\u4e00-\u9fa5-]+/g, '_').slice(0, 24)
    triggerDownload(canvas, `${safe}-设计展示板.png`)
    ElMessage.success('高清设计展示板已导出')
  } catch (err) {
    ElMessage.error(err.message || '导出失败，请稍后重试')
  } finally {
    exporting.value = ''
  }
}
</script>

<template>
  <el-dialog v-model="open" title="文创实物预览与高清导出（10 款载体）" width="min(980px, calc(100vw - 24px))" destroy-on-close>
    <div class="mockup-layout">
      <div class="mockup-stage" :class="`carrier-${activeCarrier}`">
        <!-- 1. 江南折扇 -->
        <div v-if="activeCarrier === 'fan'" class="fan-stage">
          <svg viewBox="0 0 460 320" class="fan-svg" role="img" :aria-label="`${title}折扇样机预览`">
            <defs>
              <clipPath id="js-fan-leaf">
                <path d="M 42 152 A 210 210 0 0 1 418 152 L 326 238 A 104 104 0 0 0 134 238 Z" />
              </clipPath>
              <linearGradient id="js-fan-pleat" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#282B25" stop-opacity="0.16" />
                <stop offset="16%" stop-color="#282B25" stop-opacity="0.10" />
                <stop offset="33%" stop-color="#FFFFFF" stop-opacity="0.12" />
                <stop offset="50%" stop-color="#282B25" stop-opacity="0.10" />
                <stop offset="67%" stop-color="#FFFFFF" stop-opacity="0.10" />
                <stop offset="84%" stop-color="#282B25" stop-opacity="0.10" />
                <stop offset="100%" stop-color="#282B25" stop-opacity="0.16" />
              </linearGradient>
            </defs>
            <g stroke="#B38F5A" stroke-width="4" stroke-linecap="round" opacity="0.9">
              <line x1="230" y1="292" x2="136" y2="236" />
              <line x1="230" y1="292" x2="162" y2="226" />
              <line x1="230" y1="292" x2="195" y2="220" />
              <line x1="230" y1="292" x2="230" y2="218" />
              <line x1="230" y1="292" x2="265" y2="220" />
              <line x1="230" y1="292" x2="298" y2="226" />
              <line x1="230" y1="292" x2="324" y2="236" />
            </g>
            <path d="M 230 294 L 40 152" stroke="#8F6A3B" stroke-width="7" stroke-linecap="round" />
            <path d="M 230 294 L 420 152" stroke="#8F6A3B" stroke-width="7" stroke-linecap="round" />
            <g clip-path="url(#js-fan-leaf)">
              <rect x="30" y="20" width="400" height="230" fill="#FAF6EB" />
              <foreignObject x="30" y="20" width="400" height="230">
                <div xmlns="http://www.w3.org/1999/xhtml" class="fan-art-wrap">
                  <img :src="src" :alt="title" :style="artStyle" @load="onImageLoad" />
                </div>
              </foreignObject>
              <rect x="30" y="20" width="400" height="230" fill="url(#js-fan-pleat)" />
            </g>
            <path d="M 42 152 A 210 210 0 0 1 418 152 L 326 238 A 104 104 0 0 0 134 238 Z" fill="none" stroke="#C8B698" stroke-width="1.5" />
            <circle cx="230" cy="292" r="7" fill="#6F4E29" stroke="#E0BCA1" stroke-width="2" />
            <line x1="230" y1="299" x2="230" y2="316" stroke="#AD2440" stroke-width="3" stroke-linecap="round" />
          </svg>
        </div>

        <!-- 2. 棉麻托特包 -->
        <div v-else-if="activeCarrier === 'tote'" class="tote-stage">
          <div class="tote-handles" aria-hidden="true"><span></span></div>
          <div class="tote-body">
            <div class="tote-print-area"><img :src="src" :alt="title" :style="artStyle" @load="onImageLoad" /></div>
            <div class="tote-footer"><span>江苏文创</span><small>{{ title.slice(0, 14) }}</small></div>
          </div>
        </div>

        <!-- 3. 宣纸书签 -->
        <div v-else-if="activeCarrier === 'bookmark'" class="bookmark-stage">
          <div class="bookmark-tassel" aria-hidden="true"><i></i><span></span></div>
          <div class="bookmark-card">
            <div class="bookmark-hole" aria-hidden="true"></div>
            <div class="bookmark-art"><img :src="src" :alt="title" :style="artStyle" @load="onImageLoad" /></div>
            <div class="bookmark-label"><strong>{{ title.slice(0, 8) }}</strong></div>
          </div>
        </div>

        <!-- 4. 实木装裱画框 -->
        <div v-else-if="activeCarrier === 'frame'" class="frame-stage" :class="{ 'is-portrait': framePortrait }">
          <div class="frame-outer">
            <div class="frame-mat">
              <div class="frame-window" :style="{ aspectRatio: frameAspect }"><img :src="src" :alt="title" :style="artStyle" @load="onImageLoad" /></div>
              <div class="frame-caption"><span>{{ title.slice(0, 16) }}</span></div>
            </div>
          </div>
        </div>

        <!-- 5. 国风冰箱贴 -->
        <div v-else-if="activeCarrier === 'magnet'" class="magnet-stage">
          <div class="magnet-rim">
            <div class="magnet-face">
              <img :src="src" :alt="title" :style="artStyle" @load="onImageLoad" />
              <span class="magnet-gloss" aria-hidden="true"></span>
            </div>
            <div class="magnet-tag">{{ city || '江苏' }} · {{ title.slice(0, 10) }}</div>
          </div>
        </div>

        <!-- 6. 江南明信片 -->
        <div v-else-if="activeCarrier === 'postcard'" class="postcard-stage">
          <div class="postcard-sheet">
            <div class="postcard-art"><img :src="src" :alt="title" :style="artStyle" @load="onImageLoad" /></div>
            <div class="postcard-right">
              <div class="postcard-stamp"><span>江苏</span><small>POST</small></div>
              <div class="postcard-lines" aria-hidden="true"><i></i><i></i><i></i></div>
              <p class="postcard-title">{{ title.slice(0, 10) }}</p>
            </div>
          </div>
        </div>

        <!-- 7. 文创手机壳 -->
        <div v-else-if="activeCarrier === 'phonecase'" class="phone-stage">
          <div class="phone-shell">
            <div class="phone-art"><img :src="src" :alt="title" :style="artStyle" @load="onImageLoad" /></div>
            <div class="phone-camera" aria-hidden="true"><i></i><i></i><i></i></div>
          </div>
        </div>

        <!-- 8. 釉面金属徽章 -->
        <div v-else-if="activeCarrier === 'badge'" class="badge-stage">
          <div class="badge-rim">
            <div class="badge-face">
              <img :src="src" :alt="title" :style="artStyle" @load="onImageLoad" />
              <span class="badge-gloss" aria-hidden="true"></span>
            </div>
          </div>
        </div>

        <!-- 9. 苏韵方丝巾 -->
        <div v-else-if="activeCarrier === 'scarf'" class="scarf-stage">
          <div class="scarf-outer">
            <div class="scarf-border">
              <div class="scarf-inner"><img :src="src" :alt="title" :style="artStyle" @load="onImageLoad" /></div>
            </div>
          </div>
        </div>

        <!-- 10. 伴手礼包装盒 -->
        <div v-else class="giftbox-stage">
          <div class="giftbox-body">
            <div class="giftbox-art"><img :src="src" :alt="title" :style="artStyle" @load="onImageLoad" /></div>
            <div class="giftbox-band">
              <span>江苏文创</span>
              <strong>{{ title.slice(0, 12) }}</strong>
            </div>
          </div>
        </div>

        <p class="stage-caption">{{ currentCarrier.name }} · {{ currentCarrier.note }}</p>
      </div>

      <aside class="mockup-controls">
        <div class="control-block">
          <h3>选择文创载体（10 款）</h3>
          <div class="carrier-grid" role="radiogroup" aria-label="文创产品载体">
            <button
              v-for="carrier in carriers"
              :key="carrier.id"
              type="button"
              role="radio"
              class="carrier-btn"
              :class="{ active: activeCarrier === carrier.id }"
              :aria-checked="activeCarrier === carrier.id"
              @click="activeCarrier = carrier.id"
            >
              <strong>{{ carrier.name }}</strong>
            </button>
          </div>
        </div>

        <div class="control-block">
          <div class="control-head">
            <h3>构图微调</h3>
            <button type="button" class="ui-btn-text" @click="resetTransform">重置</button>
          </div>
          <div class="fit-mode-row" role="group" aria-label="画面适配方式">
            <button type="button" class="fit-mode-btn" :class="{ active: fitMode === 'cover' }" :aria-pressed="fitMode === 'cover'" @click="fitMode = 'cover'">铺满版面</button>
            <button type="button" class="fit-mode-btn" :class="{ active: fitMode === 'contain' }" :aria-pressed="fitMode === 'contain'" @click="fitMode = 'contain'">完整适配（不裁切）</button>
          </div>
          <p v-if="ratioMismatch && fitMode === 'cover'" class="fit-mismatch-hint">
            原图比例与当前载体略有差异，可切到「完整适配」或生成前先选好对应载体。
          </p>
          <label class="range-field">
            <span>画面缩放 <b>{{ scale }}%</b></span>
            <input v-model.number="scale" type="range" min="80" max="160" step="2" />
          </label>
          <label class="range-field">
            <span>左右平移 <b>{{ offsetX }}%</b></span>
            <input v-model.number="offsetX" type="range" min="-25" max="25" step="1" />
          </label>
          <label class="range-field">
            <span>上下平移 <b>{{ offsetY }}%</b></span>
            <input v-model.number="offsetY" type="range" min="-25" max="25" step="1" />
          </label>
        </div>

        <div class="control-block export-block">
          <h3>高清方案导出</h3>
          <div class="export-actions">
            <button
              type="button"
              class="ui-btn-secondary export-btn"
              :disabled="Boolean(exporting)"
              @click="exportMockupPng"
            >
              {{ exporting === 'mockup' ? '正在合成…' : '导出样机高清图 PNG' }}
            </button>
            <button
              type="button"
              class="ui-btn-secondary export-btn export-btn--primary"
              :disabled="Boolean(exporting)"
              @click="exportPresentationBoardPng"
            >
              {{ exporting === 'board' ? '正在合成…' : '导出设计展示板 PNG ↗' }}
            </button>
          </div>
          <p class="mockup-tip">设计展示板自动附带东方色卡、文化寓意与工艺理念，适合汇报与社媒展示。</p>
        </div>
      </aside>
    </div>
  </el-dialog>
</template>

<style scoped>
.mockup-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.32fr) minmax(280px, 0.92fr);
  gap: var(--sp-6);
  align-items: start;
  font-family: var(--brand-sans);
  color: var(--ink-primary);
}
.mockup-stage {
  min-height: 440px;
  padding: var(--sp-6);
  background: var(--surface-paper-warm) url('/paper-grain.svg');
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.stage-caption {
  margin: var(--sp-4) 0 0;
  font-size: 12px;
  color: var(--ink-muted);
}

/* 1. Fan */
.fan-stage { width: 100%; max-width: 460px; }
.fan-svg { display: block; width: 100%; height: auto; filter: drop-shadow(0 10px 18px rgb(40 43 37 / 14%)); }
.fan-art-wrap { width: 100%; height: 100%; overflow: hidden; display: grid; place-items: center; }
.fan-art-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }

/* 2. Tote Bag */
.tote-stage { display: flex; flex-direction: column; align-items: center; padding: var(--sp-2) 0; }
.tote-handles { width: 112px; height: 54px; margin-bottom: -4px; }
.tote-handles span { display: block; width: 100%; height: 100%; border: 8px solid #d9cfb8; border-bottom: 0; border-radius: 56px 56px 0 0; }
.tote-body { width: 248px; padding: 24px 20px 18px; background: linear-gradient(180deg, #f6f1e4 0%, #ede4d1 100%); border: 1px solid #d3c6ae; border-radius: 2px 2px 10px 10px; box-shadow: 0 12px 24px rgb(40 43 37 / 12%); }
.tote-print-area { width: 100%; aspect-ratio: 1 / 1; overflow: hidden; border: 1px solid rgb(40 43 37 / 12%); background: #faf6ec; }
.tote-print-area img { width: 100%; height: 100%; object-fit: cover; display: block; mix-blend-mode: multiply; }
.tote-footer { display: flex; justify-content: space-between; align-items: baseline; margin-top: 12px; padding-top: 8px; border-top: 1px solid #d3c6ae; font: 500 12px/1.3 var(--brand-serif); color: var(--ink-secondary); }
.tote-footer small { font-family: var(--brand-sans); font-size: 12px; color: var(--ink-muted); }

/* 3. Bookmark */
.bookmark-stage { display: flex; flex-direction: column; align-items: center; }
.bookmark-tassel { display: flex; flex-direction: column; align-items: center; margin-bottom: -8px; z-index: 2; }
.bookmark-tassel i { display: block; width: 2px; height: 22px; background: var(--brand-red); }
.bookmark-tassel span { display: block; width: 10px; height: 10px; border-radius: 50%; background: var(--brand-red); border: 2px solid #e0bca1; }
.bookmark-card { width: 152px; padding: 16px 10px 12px; background: #fdf9ef; border: 1px solid #c9ba9e; border-radius: 3px; box-shadow: 0 12px 24px rgb(40 43 37 / 14%); display: flex; flex-direction: column; align-items: center; gap: 10px; }
.bookmark-hole { width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid #b8a686; background: var(--surface-paper-warm); }
.bookmark-art { width: 100%; height: 224px; overflow: hidden; border: 1px solid #dcd0ba; background: #eee7d9; }
.bookmark-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.bookmark-label { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 6px; border-top: 1px solid #dcd0ba; }
.bookmark-label strong { font: 500 13px/1.3 var(--brand-serif); color: var(--ink-primary); }
.bookmark-seal { width: 24px; height: 24px; display: grid; place-items: center; background: var(--brand-red); color: #fff8e9; font: 500 10px/1 var(--brand-serif); border-radius: 1px; flex-shrink: 0; }

/* 4. Framed Print */
.frame-stage { width: 100%; max-width: 380px; }
.frame-stage.is-portrait { max-width: 280px; }
.frame-outer { padding: 14px; background: linear-gradient(135deg, #5a432d 0%, #3d2c1c 100%); border-radius: 2px; box-shadow: 0 14px 28px rgb(40 43 37 / 18%); }
.frame-mat { padding: 20px 20px 14px; background: #fbf8ef; border: 1px solid #d5cab5; }
.frame-window { width: 100%; aspect-ratio: 4 / 3; overflow: hidden; border: 1px solid #cec2ab; background: #eee7d9; }
.frame-window img { width: 100%; height: 100%; object-fit: cover; display: block; }
.frame-caption { display: flex; justify-content: space-between; align-items: baseline; margin-top: 10px; font: 500 13px/1.3 var(--brand-serif); color: var(--ink-primary); }
.frame-caption small { font-family: var(--brand-sans); font-size: 12px; color: var(--ink-muted); }

/* 5. Magnet */
.magnet-stage { display: grid; place-items: center; }
.magnet-rim { width: 268px; padding: 8px; background: linear-gradient(135deg, #d6b672 0%, #a17e3e 100%); border-radius: 14px; box-shadow: 0 14px 28px rgb(40 43 37 / 20%); }
.magnet-face { position: relative; width: 100%; aspect-ratio: 4 / 3; border-radius: 9px; overflow: hidden; background: #faf6ec; }
.magnet-face img { width: 100%; height: 100%; object-fit: cover; display: block; }
.magnet-gloss { position: absolute; inset: 0; background: linear-gradient(125deg, rgb(255 255 255 / 26%) 0%, transparent 45%); pointer-events: none; }
.magnet-tag { margin-top: 8px; padding: 5px 10px; text-align: center; background: #3b2d1d; color: #f6e7c4; border-radius: 4px; font: 500 12px/1.2 var(--brand-serif); letter-spacing: 1px; }

/* 6. Postcard */
.postcard-stage { width: 100%; max-width: 440px; }
.postcard-sheet { display: grid; grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr); gap: 14px; padding: 14px; background: #fffdf7; border: 1px solid #d5c9b6; box-shadow: 0 12px 24px rgb(40 43 37 / 13%); }
.postcard-art { aspect-ratio: 4 / 3; overflow: hidden; background: #eee7d9; border: 1px solid #dfd4c2; }
.postcard-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.postcard-right { display: flex; flex-direction: column; justify-content: space-between; border-left: 1px dashed #d5c9b6; padding-left: 12px; }
.postcard-stamp { align-self: flex-end; width: 46px; height: 54px; border: 1.5px solid #ad2440; display: grid; place-items: center; color: #ad2440; font-family: var(--brand-serif); font-size: 13px; background: #fff8f5; }
.postcard-stamp small { font-family: var(--brand-sans); font-size: 10px; }
.postcard-lines { display: grid; gap: 12px; margin: 12px 0; }
.postcard-lines i { display: block; height: 1px; background: #d5c9b6; }
.postcard-title { margin: 0; font: 500 12px/1.4 var(--brand-serif); color: var(--ink-secondary); }

/* 7. Phone Case */
.phone-stage { display: grid; place-items: center; }
.phone-shell { position: relative; width: 174px; height: 336px; padding: 6px; background: #38332d; border-radius: 28px; box-shadow: 0 16px 32px rgb(40 43 37 / 24%); }
.phone-art { width: 100%; height: 100%; border-radius: 22px; overflow: hidden; background: #eee7d9; }
.phone-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.phone-camera { position: absolute; left: 16px; top: 16px; width: 54px; height: 54px; border-radius: 14px; background: #22201d; border: 1px solid #59534c; display: grid; grid-template-columns: repeat(2, 1fr); place-items: center; padding: 6px; gap: 4px; }
.phone-camera i { display: block; width: 15px; height: 15px; border-radius: 50%; background: #111; border: 1.5px solid #6c665d; }

/* 8. Badge */
.badge-stage { display: grid; place-items: center; }
.badge-rim { width: 228px; height: 228px; padding: 10px; border-radius: 50%; background: linear-gradient(135deg, #dec07d 0%, #9b7739 100%); box-shadow: 0 16px 30px rgb(40 43 37 / 22%); }
.badge-face { position: relative; width: 100%; height: 100%; border-radius: 50%; overflow: hidden; border: 2px solid #f8f0df; background: #eee7d9; }
.badge-face img { width: 100%; height: 100%; object-fit: cover; display: block; }
.badge-gloss { position: absolute; inset: 0; background: radial-gradient(circle at 30% 25%, rgb(255 255 255 / 32%), transparent 56%); pointer-events: none; }

/* 9. Silk Scarf */
.scarf-stage { display: grid; place-items: center; }
.scarf-outer { width: 296px; height: 296px; padding: 12px; background: #faf5e8; border: 1px solid #d5c9b6; box-shadow: 0 14px 26px rgb(40 43 37 / 16%); }
.scarf-border { width: 100%; height: 100%; padding: 8px; border: 6px solid #8e1932; outline: 1px solid #c8a464; outline-offset: -10px; }
.scarf-inner { width: 100%; height: 100%; overflow: hidden; background: #eee7d9; }
.scarf-inner img { width: 100%; height: 100%; object-fit: cover; display: block; }

/* 10. Gift Box */
.giftbox-stage { display: grid; place-items: center; }
.giftbox-body { width: 290px; background: #f2e7d3; border: 2px solid #b89a67; box-shadow: 0 16px 30px rgb(40 43 37 / 18%); overflow: hidden; }
.giftbox-art { width: 100%; aspect-ratio: 4 / 3; overflow: hidden; padding: 14px 14px 10px; }
.giftbox-art img { width: 100%; height: 100%; object-fit: cover; display: block; border: 1px solid #d5c9b6; }
.giftbox-band { padding: 10px 14px; background: var(--brand-red); color: #fff8e9; display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.giftbox-band span { font-size: 12px; opacity: 0.88; }
.giftbox-band strong { font: 500 14px/1.2 var(--brand-serif); }

/* Controls */
.mockup-controls { display: grid; gap: var(--sp-4); }
.control-block h3 { margin: 0 0 var(--sp-3); font: 600 15px/1.4 var(--brand-serif); color: var(--ink-primary); }
.control-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: var(--sp-3); }
.control-head h3 { margin: 0; }
.carrier-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.carrier-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 6px 8px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.carrier-btn strong { font: 500 13px/1.2 var(--brand-serif); color: var(--ink-primary); }
.carrier-btn:hover { border-color: var(--brand-red); }
.carrier-btn.active { background: var(--brand-jade); border-color: var(--brand-red); }
.carrier-btn.active strong { color: var(--brand-red); }

.fit-mode-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: var(--sp-2); }
.fit-mode-btn {
  min-height: 32px;
  padding: 4px 8px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-secondary);
  font-size: 12px;
  cursor: pointer;
}
.fit-mode-btn.active { background: var(--brand-jade); border-color: var(--brand-red); color: var(--brand-red); }
.fit-mismatch-hint { margin: 0 0 var(--sp-2); padding: 6px 8px; border-left: 2px solid var(--brand-red); background: var(--surface-overlay); font-size: 12px; line-height: 1.5; color: var(--ink-secondary); }

.range-field { display: grid; gap: 4px; margin-bottom: var(--sp-2); font-size: 12px; color: var(--ink-secondary); }
.range-field span { display: flex; justify-content: space-between; }
.range-field b { font-weight: 500; font-variant-numeric: tabular-nums; color: var(--ink-primary); }
.range-field input { width: 100%; accent-color: var(--brand-red); }

.export-block { padding-top: var(--sp-3); border-top: 1px solid var(--border-subtle); }
.export-actions { display: grid; gap: var(--sp-2); margin-bottom: var(--sp-2); }
.export-btn { width: 100%; justify-content: center; }
.export-btn--primary { border-color: var(--brand-red); color: var(--brand-red); background: var(--surface-overlay); }
.mockup-tip { margin: 0; font-size: 12px; line-height: 1.6; color: var(--ink-muted); }

@media (max-width: 767px) {
  .mockup-layout { grid-template-columns: 1fr; }
  .mockup-stage { min-height: 320px; padding: var(--sp-4); }
}
</style>
