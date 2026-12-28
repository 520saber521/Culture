<script setup>
import { carrierLabelMap, culturalElementLibrary } from '@/data/creativeWorkbench'
import { recordCityCreation } from '@/utils/usePassport'
import BrandButton from '@/components/BrandButton.vue'
import ArtworkEditBoard from '@/components/ArtworkEditBoard.vue'
import MockupPreviewModal from '@/components/MockupPreviewModal.vue'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { del, get, post, postStream, upload, getToken } from '@/utils/api/request'
import { atlasSource } from '@/data/atlas/inspiration'
import { cities } from '@/data/atlas/content'

const route = useRoute()
const router = useRouter()
const sessions = ref([])
const activeId = ref('')
const prompt = ref('')
const useImageAgent = ref(true)
const continueLatest = ref(true)
const selectedCarrier = ref('')
const selectedComposition = ref('')
const carrierRatioHint = {
  fan: '16:9',
  tote: '1:1',
  bookmark: '9:16',
  frame: '4:3',
  magnet: '4:3',
  postcard: '4:3',
  phonecase: '9:16',
  badge: '1:1',
  scarf: '1:1',
  giftbox: '4:3',
}
const carrierOptions = Object.entries(carrierLabelMap).map(([id, label]) => ({
  id,
  label: carrierRatioHint[id] ? `${label}（${carrierRatioHint[id]}）` : label,
}))
const compositionOptions = [
  { id: 'landscape', label: '4:3 横幅' },
  { id: 'square', label: '1:1 方图' },
  { id: 'portrait', label: '3:4 竖幅' },
  { id: 'wide', label: '16:9 宽幅' },
  { id: 'tall', label: '9:16 长竖幅' },
]
const attachment = ref('')
const attachmentName = ref('')
const attachmentTurnId = ref(null)
const busy = ref(false)
const now = ref(Date.now())
let clock = null
let generationController = null
const stageLabels = {
  planning: '正在整理创作指令',
  planning_fallback: '看图规划超时，改用文字规划',
  fallback_direct: '助手暂不可用，已切换为直接生成',
  rendering: '正在生成画面',
  reviewing: '正在检查画面是否符合要求',
  revising: '发现不符之处，正在修正重绘',
  rechecking: '正在复审修正后的画面',
}
const quota = ref(null)
const memoryFields = [
  { key: 'subject', label: '主体', max: 180, hint: '例如：一只衬着云纹的白鹤' },
  { key: 'style', label: '画风', max: 180, hint: '例如：工笔设色，低饱和' },
  { key: 'title', label: '标题', max: 100, hint: '画面上要逐字保留的主标题' },
  { key: 'preserve', label: '保留项', max: 320, hint: '后续修改中始终保留的元素和限制' },
]
const savedMemoryTurn = ref('')
const error = ref('')
const preview = ref('')
const editDraft = ref(null)
const openingEditor = ref(false)
const sidebarOpen = ref(false)
const historyOpen = ref(false)
const historyLoading = ref(false)
const historyError = ref('')
const historyLocal = ref(false)
const historyRecords = ref([])
const historyPage = ref(1)
const historyPages = ref(0)
const deletingRecord = ref(null)
const renameDialog = ref({ open: false, item: null, value: '' })
const confirmDialog = ref({ open: false, title: '', message: '', action: null })
const mockupState = ref({ open: false, src: '', title: '' })
const publishCategories = [
  { value: 'art', label: '艺术创作' },
  { value: 'culture', label: '历史文化' },
  { value: 'heritage', label: '名胜古迹' },
  { value: 'landscape', label: '地理风貌' },
  { value: 'folk', label: '民俗风情' },
  { value: 'food', label: '美食文化' },
  { value: 'modern', label: '现代发展' },
]
const cityOptions = cities.map(c => c.name)
const publishDialog = ref({
  open: false,
  turn: null,
  previewSrc: '',
  title: '',
  description: '',
  city: '',
  category: 'art',
  tagsText: '',
  isPublic: true,
  busy: false,
  error: '',
  publishedId: null,
})
const fileInput = ref(null)
const composerInput = ref(null)
const stream = ref(null)
const dbName = 'jiangnan-atelier-v1'
const ideas = [
  { no: '壹', title: '古画新生', subtitle: '旧画里的新故事', prompt: '请以这张图片为基础，保留主体构图，用细腻的水墨设色与旧书页质感重新演绎，增加江南春日的气息。' },
  { no: '贰', title: '江南入梦', subtitle: '把诗意画成风景', prompt: '创作一幅江南雨巷主题画作：青石板、粉墙黛瓦、远处乌篷船，采用手绘线描和低饱和水墨设色，画面有安静的叙事感。' },
  { no: '叁', title: '国风人物', subtitle: '一人一景一段事', prompt: '创作一位漫步江南园林的古风人物，衣纹与花木细节精致，结合民国商业美术的构图和传统工笔设色。' },
  { no: '肆', title: '万象造物', subtitle: '给想象一个形状', prompt: '设计一幅江南文化主题的原创插画，融合亭台、花鸟与云纹，线条手绘感明显，配色以宣纸白、朱砂红、石青和豆绿为主。' },
]
const active = computed(() => sessions.value.find(item => item.id === activeId.value))
const inspiration = computed(() => atlasSource(active.value?.atlasItemId, active.value?.cityId))
const turns = computed(() => active.value?.turns || [])
const latestArtwork = computed(() => [...turns.value].reverse().find(item => item.status === 'done' && item.output))
const canSend = computed(() => !!prompt.value.trim() && !busy.value)
const continuesLatest = computed(() => !attachment.value && continueLatest.value && !!latestArtwork.value)
const composerNote = computed(() => {
  const mode = attachment.value ? '基于上传的图片修改。' : continuesLatest.value ? '基于上一张作品继续修改。' : '重新创作一张新图。'
  const compLabel = compositionOptions.find(item => item.id === selectedComposition.value)?.label
  const ratioHint = compLabel
    ? `画幅锁定为 ${compLabel}。`
    : (useImageAgent.value && selectedCarrier.value
      ? `将按「${carrierLabelMap[selectedCarrier.value]}」${carrierRatioHint[selectedCarrier.value] || ''} 版式构图。`
      : '')
  return mode + (useImageAgent.value ? `助手会整理生图指令并选择构图。${ratioHint}` : `直接按原描述生成${compLabel || '方图'}。`)
})
const selectedElementId = computed({
  get: () => active.value?.atlasItemId || '',
  set: (value) => {
    if (!active.value) return
    const next = value || undefined
    active.value.atlasItemId = next
    const matched = culturalElementLibrary.find(item => item.atlasItemId === next)
    active.value.cityId = matched?.cityId || atlasSource(next)?.cityId
    persist()
  },
})
const hasCustomElement = computed(() => Boolean(
  selectedElementId.value && !culturalElementLibrary.some(item => item.atlasItemId === selectedElementId.value),
))

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('state')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
async function readState() {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('state', 'readonly')
    const request = tx.objectStore('state').get('workspace')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    tx.oncomplete = () => db.close()
  })
}
async function persist() {
  try {
    const db = await openDb()
    const state = JSON.parse(JSON.stringify({ sessions: sessions.value, activeId: activeId.value }))
    await new Promise((resolve, reject) => {
      const tx = db.transaction('state', 'readwrite')
      tx.objectStore('state').put(state, 'workspace')
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    error.value = '本地画稿保存失败，请及时下载作品。'
  }
}
function newSession(shouldFocus = true) {
  const item = { id: crypto.randomUUID(), title: '未题画稿', updatedAt: Date.now(), turns: [] }
  sessions.value.unshift(item)
  activeId.value = item.id
  prompt.value = ''
  selectedCarrier.value = ''
  selectedComposition.value = ''
  removeAttachment()
  continueLatest.value = true
  error.value = ''
  sidebarOpen.value = false
  persist()
  if (shouldFocus) nextTick(() => composerInput.value?.focus())
}
function selectSession(id) {
  activeId.value = id
  prompt.value = ''
  selectedCarrier.value = ''
  selectedComposition.value = ''
  removeAttachment()
  continueLatest.value = true
  error.value = ''
  sidebarOpen.value = false
  persist()
  scrollBottom()
}
function renameSession(item) {
  renameDialog.value = { open: true, item, value: item.title }
}
function confirmRename() {
  const { item, value } = renameDialog.value
  const clean = value.trim().slice(0, 32)
  renameDialog.value.open = false
  if (!item || !clean) return
  item.title = clean
  item.updatedAt = Date.now()
  persist()
}
function deleteSession(item) {
  confirmDialog.value = {
    open: true,
    title: '删除画稿',
    message: `确定删除「${item.title}」及其中的创作记录吗？此操作不可撤销。`,
    action: () => {
      sessions.value = sessions.value.filter(session => session.id !== item.id)
      if (activeId.value === item.id) activeId.value = sessions.value[0]?.id || ''
      if (!sessions.value.length) newSession()
      else persist()
    },
  }
}
async function runConfirmAction() {
  const fn = confirmDialog.value.action
  confirmDialog.value.open = false
  confirmDialog.value.action = null
  if (fn) await fn()
}
function chooseIdea(idea) {
  prompt.value = idea.prompt
  nextTick(() => composerInput.value?.focus())
}
function scrollBottom() {
  nextTick(() => { if (stream.value) stream.value.scrollTop = stream.value.scrollHeight })
}
function handleKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    send()
  }
}
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
async function handleFile(event) {
  const file = event.target.files?.[0]
  if (!file) return
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    error.value = '请选择 10 MB 以内的 JPG、PNG 或 WebP 图片。'
    event.target.value = ''
    return
  }
  attachment.value = await loadImage(file)
  attachmentTurnId.value = null
  attachmentName.value = file.name
  error.value = ''
  event.target.value = ''
}
function handleDrop(event) {
  const file = event.dataTransfer.files?.[0]
  if (file) handleFile({ target: { files: [file], value: '' } })
}
function removeAttachment() {
  attachment.value = ''
  attachmentName.value = ''
  attachmentTurnId.value = null
}
function activeOutput(turn) {
  if (turn?.activeVariant === 'original' && turn.alternateOutput) return turn.alternateOutput
  return turn?.output || ''
}
function selectVariant(turn, variant) {
  if (!turn?.alternateOutput) return
  turn.activeVariant = variant === 'original' ? 'original' : 'revised'
  persist()
}
async function refreshOutput(turn) {
  if (!turn.generationId || !getToken() || Date.now() - (turn.signedAt || 0) < 50 * 60 * 1000) return activeOutput(turn)
  const requests = [get(`/ai/design/history/${turn.generationId}/image`)]
  if (turn.alternateOutput) requests.push(get(`/ai/design/history/${turn.generationId}/image`, { variant: 'original' }))
  const [primary, original] = await Promise.all(requests)
  if (primary?.code === 200 && primary.data?.url) {
    turn.output = primary.data.url
    turn.signedAt = Date.now()
  }
  if (original?.code === 200 && original.data?.url) {
    turn.alternateOutput = original.data.url
  }
  return activeOutput(turn)
}
async function previewOutput(turn) {
  preview.value = await refreshOutput(turn)
}
function defaultCarrierForSize(size, fallback) {
  const match = /^(\d+)x(\d+)$/.exec(String(size || ''))
  if (!match) return fallback
  const ratio = Number(match[1]) / Number(match[2])
  if (!Number.isFinite(ratio)) return fallback
  if (ratio >= 1.55) return 'fan'
  if (ratio >= 1.15) return 'postcard'
  if (ratio <= 0.65) return 'bookmark'
  if (ratio <= 0.88) return 'frame'
  return 'scarf'
}
async function openMockup(turn, customTitle) {
  const src = await refreshOutput(turn)
  if (!src) return
  const title = active.value?.title && active.value.title !== '未题画稿'
    ? active.value.title
    : (turn.prompt || '江苏文创作品').slice(0, 24)
  const source = atlasSource(turn.atlasItemId, turn.cityId)
  const element = culturalElementLibrary.find(item => item.atlasItemId === source?.itemId)
  const explicitCarrier = turn.plan?.carrier || turn.carrier
  const fallbackCarrier = element?.recommendedCarrier || (source ? 'postcard' : 'frame')
  mockupState.value = {
    open: true, src, title: customTitle || title, city: source?.cityName, elementId: source?.itemId, prompt: turn.prompt,
    carrier: explicitCarrier || defaultCarrierForSize(turn.plan?.size, fallbackCarrier),
  }
}
async function openPublishDialog(turn) {
  if (!getToken()) {
    router.push('/login?redirect=/design')
    return
  }
  const src = await refreshOutput(turn)
  const promptText = turn.prompt || ''
  const matchedCity = atlasSource(turn.atlasItemId, turn.cityId)?.cityName || cityOptions.find(name => promptText.includes(name)) || ''
  const defaultTitle = active.value?.title && active.value.title !== '未题画稿'
    ? active.value.title
    : (promptText || '江苏文创作品').slice(0, 24)
  const initialTags = [matchedCity, 'AI创作', '江苏文创'].filter(Boolean).slice(0, 4).join('、')
  publishDialog.value = {
    open: true,
    turn,
    previewSrc: src || activeOutput(turn) || '',
    title: defaultTitle,
    description: promptText.slice(0, 200),
    city: matchedCity,
    category: 'art',
    tagsText: initialTags,
    isPublic: true,
    busy: false,
    error: '',
    publishedId: null,
  }
}
function parsePublishTags(tagsText, city) {
  const raw = String(tagsText || '')
    .split(/[,，、\s]+/)
    .map(item => item.trim().slice(0, 30))
    .filter(Boolean)
  const merged = city ? [city, ...raw] : raw
  return [...new Set(merged)].slice(0, 5)
}
async function fetchImageAsFile(url, title) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('无法读取画稿图像，请先下载后手动上传')
  const blob = await response.blob()
  const mime = ['image/png', 'image/jpeg', 'image/webp'].includes(blob.type) ? blob.type : 'image/png'
  const ext = { 'image/jpeg': 'jpg', 'image/webp': 'webp' }[mime] || 'png'
  const safeName = (title || 'jiangsu-work').replace(/[^\w\u4e00-\u9fa5-]+/g, '_').slice(0, 32) || 'jiangsu-work'
  return new File([blob], `${safeName}.${ext}`, { type: mime })
}
async function submitPublish() {
  const form = publishDialog.value
  if (form.busy || !form.turn) return
  const title = form.title.trim()
  if (!title) {
    form.error = '请填写作品标题'
    return
  }
  if (!getToken()) {
    router.push('/login?redirect=/design')
    return
  }
  form.busy = true
  form.error = ''
  let uploadedPath = ''
  try {
    const tags = parsePublishTags(form.tagsText, form.city)
    if (form.turn.generationId) {
      const result = await post('/works/from-generation', {
        generationId: form.turn.generationId,
        variant: form.turn.activeVariant === 'original' && form.turn.alternateOutput ? 'original' : undefined,
        title,
        description: form.description.trim(),
        category: form.category || 'art',
        atlasItemId: form.turn.atlasItemId,
        culturalElement: form.city,
        tags,
        isPublic: form.isPublic,
      })
      if (result.code !== 200) throw new Error(result.message || '作品发布失败')
      form.publishedId = result.data?.id ?? true
    } else {
      const file = await fetchImageAsFile(form.previewSrc || activeOutput(form.turn), title)
      const uploaded = await upload('/works/upload', file)
      if (uploaded.code !== 200 || !uploaded.data?.path) {
        throw new Error(uploaded.message || '图片上传失败')
      }
      uploadedPath = uploaded.data.path
      const saved = await post('/works', {
        title,
        description: form.description.trim(),
        prompt: form.turn.prompt || '',
        imagePath: uploadedPath,
        category: form.category || 'art',
        atlasItemId: form.turn.atlasItemId,
        culturalElement: form.city,
        tags,
        isPublic: form.isPublic,
      })
      if (saved.code !== 200) throw new Error(saved.message || '作品保存失败')
      uploadedPath = ''
      form.publishedId = saved.data?.id ?? saved.data
    }
  } catch (err) {
    if (uploadedPath) {
      await del(`/works/upload?path=${encodeURIComponent(uploadedPath)}`).catch(() => {})
    }
    form.error = err.message || '作品发布失败，请稍后重试'
  } finally {
    form.busy = false
  }
}
async function generate(turn) {
  const session = active.value
  busy.value = true
  turn.status = 'loading'
  turn.error = ''
  turn.plan = null
  turn.alternateOutput = ''
  turn.activeVariant = 'revised'
  persist()
  scrollBottom()
  try {
    if (!getToken()) {
      turn.status = 'error'
      turn.error = '登录后即可开始生成图片。'
      return
    }
    const sourceTurn = session.turns.find(item => item.id === turn.sourceTurnId)
    if (sourceTurn) turn.source = await refreshOutput(sourceTurn)
    turn.stage = turn.agent ? 'planning' : 'rendering'
    turn.startedAt = Date.now()
    now.value = Date.now()
    clearInterval(clock)
    clock = setInterval(() => { now.value = Date.now() }, 1000)
    generationController = new AbortController()
    const result = await postStream('/ai/image/generate', {
      prompt: turn.prompt,
      elementId: turn.atlasItemId || undefined,
      atlasItemId: turn.atlasItemId,
      carrier: turn.carrier || undefined,
      composition: turn.composition || undefined,
      image: turn.source || undefined,
      editRegion: turn.editRegion || undefined,
      referenceSize: turn.referenceSize || (sourceTurn?.plan?.size ?? (sourceTurn && !sourceTurn.agent ? '2048x2048' : undefined)),
      memory: turn.agent ? sourceTurn?.plan?.memory : undefined,
      previousInstruction: turn.agent && !sourceTurn?.plan?.memory ? sourceTurn?.prompt : undefined,
      agent: turn.agent === true,
    }, { onStage: (stage) => { turn.stage = stage }, signal: generationController.signal })
    if (result.code === 422 && active.value?.id === session.id) {
      if (turn.editor) reopenEdit(turn, result.message)
      else {
        prompt.value = turn.prompt
        attachment.value = turn.source
        attachmentTurnId.value = turn.sourceTurnId ?? null
        attachmentName.value = turn.sourceName || '参考图片'
        nextTick(() => composerInput.value?.focus())
      }
    }
    if (result.code !== 200 || !result.data?.url) throw new Error(result.message || '图片生成失败')
    turn.output = result.data.url
    turn.alternateOutput = result.data.alternateUrl || ''
    turn.activeVariant = 'revised'
    turn.plan = result.data.plan
    turn.usage = result.data.usage || null
    turn.aiGenerated = true
    turn.generationId = result.data.id
    turn.signedAt = Date.now()
    turn.status = 'done'
    if (turn.cityId) recordCityCreation(turn.cityId)
    session.updatedAt = Date.now()
    sessions.value.sort((a, b) => b.updatedAt - a.updatedAt)
  } catch (cause) {
    turn.status = 'error'
    turn.error = cause.name === 'AbortError'
      ? '已停止等待。若生成已开始，完成后可在云端创作记录中查看。'
      : cause.message || '生成失败，请重试。'
  } finally {
    clearInterval(clock)
    clock = null
    generationController = null
    turn.stage = ''
    busy.value = false
    loadQuota()
    persist()
    scrollBottom()
  }
}
async function loadQuota() {
  if (!getToken()) {
    quota.value = null
    return
  }
  const result = await get('/ai/image/quota')
  if (result.code === 200 && result.data) quota.value = result.data
}
function fallbackNote(fallback) {
  if (fallback === 'text') return '规划提示：看图规划超时，已自动改用文字规划完成。'
  if (fallback === 'direct') return '规划提示：生图助手暂时繁忙，已自动降级为直接生成并保留原图尺寸与画稿记忆。'
  return ''
}
function stopWaiting() {
  generationController?.abort()
}
function elapsedLabel(turn) {
  const seconds = Math.max(0, Math.round((now.value - (turn.startedAt || now.value)) / 1000))
  return seconds < 60 ? `${seconds} 秒` : `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`
}
function usageSummary(usage) {
  if (!usage) return ''
  const parts = [`出图 ${usage.renderCalls || 1} 次`]
  if (usage.plannerCalls) parts.push(`规划 ${usage.plannerCalls} 次`)
  if (usage.reviewCalls) parts.push(`自检 ${usage.reviewCalls} 次`)
  if (usage.totalTokens) parts.push(`${usage.totalTokens} tokens`)
  if (usage.estimatedCostCny != null) parts.push(`估算约 ¥${Number(usage.estimatedCostCny).toFixed(4)}`)
  return parts.join(' · ')
}
function reviewPassed(review) {
  return Boolean(review?.passed || review?.recheck?.passed)
}
function reviewNote(review) {
  if (review.passed) return '自检通过：画面符合你提出的明确要求与工艺要点。'
  if (review.revised) {
    if (review.recheck?.passed) return `初版发现问题（${review.issues}），已重绘并复审通过。`
    if (review.recheck && !review.recheck.passed) return `初版发现问题（${review.issues}），已重绘；复审提示：${review.recheck.issues || '仍有局部偏差'}（可切换对比两版）`
    return `自检发现问题并已重绘：${review.issues}（可切换对比两版）`
  }
  return `自检提示：${review.issues}（重绘未成功，保留首版）`
}
function memorySummary(memory) {
  const filled = memoryFields.filter(({ key }) => memory[key]).map(({ label }) => label)
  if (memory.elementIds?.length) filled.push(`${memory.elementIds.length} 项文化参考`)
  return filled.length ? `已记住 ${filled.join('、')}` : '暂未记录'
}
function saveMemory(turn, event) {
  const form = new FormData(event.currentTarget)
  const memory = {}
  for (const { key, max } of memoryFields) {
    const value = String(form.get(key) || '').trim().slice(0, max)
    if (value) memory[key] = value
  }
  if (turn.plan.memory?.elementIds?.length) memory.elementIds = [...turn.plan.memory.elementIds]
  turn.plan.memory = memory
  savedMemoryTurn.value = turn.id
  persist()
}
function send() {
  if (!canSend.value) return
  const draft = {
    prompt: prompt.value.trim(),
    source: attachment.value || (continuesLatest.value ? activeOutput(latestArtwork.value) : ''),
    sourceTurnId: attachment.value ? attachmentTurnId.value : (continuesLatest.value ? latestArtwork.value.id : undefined),
    sourceName: attachmentName.value,
    carrier: useImageAgent.value ? selectedCarrier.value : '',
    composition: selectedComposition.value,
    agent: useImageAgent.value,
  }
  prompt.value = ''
  removeAttachment()
  startGeneration(draft)
}
function startGeneration(draft) {
  if (!active.value) newSession(false)
  const session = active.value
  session.turns.push({
    id: crypto.randomUUID(),
    ...draft,
    atlasItemId: session.atlasItemId,
    cityId: session.cityId,
    output: '',
    status: 'loading',
    error: '',
    createdAt: Date.now(),
  })
  if (session.title === '未题画稿') session.title = draft.prompt.slice(0, 18)
  generate(session.turns.at(-1))
}
function retry(turn, direct = false) {
  if (busy.value) return
  if (direct) turn.agent = false
  generate(turn)
}
async function openArtworkEditor(turn) {
  if (busy.value || openingEditor.value) return
  const currentId = activeId.value
  openingEditor.value = true
  try {
    const image = await refreshOutput(turn)
    if (activeId.value === currentId && !busy.value && image) {
      editDraft.value = { image, sourceTurnId: turn.id, sourceName: '参考画稿' }
    }
  } finally {
    openingEditor.value = false
  }
}
function openAttachmentEditor() {
  editDraft.value = {
    image: attachment.value,
    sourceTurnId: attachmentTurnId.value,
    sourceName: attachmentName.value,
    instruction: prompt.value,
    fromComposer: true,
  }
}
function reopenEdit(turn, question) {
  editDraft.value = {
    image: turn.source,
    sourceTurnId: turn.sourceTurnId,
    sourceName: turn.sourceName,
    region: turn.editRegion,
    ...turn.editor,
    question,
  }
}
function applyEdit(change) {
  const draft = editDraft.value
  if (!draft || busy.value) return
  editDraft.value = null
  if (draft.fromComposer) {
    prompt.value = ''
    removeAttachment()
  }
  startGeneration({
    prompt: change.prompt,
    source: draft.image,
    sourceTurnId: draft.sourceTurnId,
    sourceName: draft.sourceName,
    referenceSize: change.referenceSize,
    editRegion: change.region,
    editor: { instruction: change.instruction, operation: change.operation },
    agent: true,
  })
}
async function download(turn) {
  const url = await refreshOutput(turn)
  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error()
    const blob = await response.blob()
    const href = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = href
    const extension = { 'image/jpeg': 'jpg', 'image/webp': 'webp' }[blob.type] ?? 'png'
    link.download = '江苏造物手帖-' + new Date(turn.createdAt).toISOString().slice(0, 10) + '.' + extension
    link.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer')
    error.value = '图片源限制了直接下载，已为你打开原图。'
  }
}
function dateLabel(time) {
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(time)
}
async function loadHistory(pageNum = 1) {
  if (!getToken()) {
    router.push('/login?redirect=/design')
    return
  }
  historyOpen.value = true
  historyLoading.value = true
  historyError.value = ''
  const result = await get('/ai/design/history', { pageNum, pageSize: 12 })
  historyLoading.value = false
  if (result.code !== 200) {
    historyError.value = result.message || '云端记录加载失败'
    return
  }
  historyRecords.value = result.data.records
  historyLocal.value = result.data.local === true
  historyPage.value = pageNum
  historyPages.value = result.data.pages
}
function deleteHistory(item) {
  if (deletingRecord.value) return
  confirmDialog.value = {
    open: true,
    title: '删除云端记录',
    message: '确定删除这条云端创作记录及对应图片吗？此操作不可撤销。',
    action: async () => {
      deletingRecord.value = item.id
      const result = await del(`/ai/design/history/${item.id}`)
      deletingRecord.value = null
      if (result.code !== 200) {
        historyError.value = result.message || '删除失败'
        return
      }
      await loadHistory(historyRecords.value.length === 1 ? Math.max(1, historyPage.value - 1) : historyPage.value)
    },
  }
}
function continueFromHistory(item) {
  if (busy.value || !item.url) return
  newSession(false)
  const session = active.value
  session.atlasItemId = item.atlasItemId
  session.cityId = atlasSource(item.atlasItemId)?.cityId
  session.title = (item.prompt || '云端画稿').slice(0, 18)
  session.turns.push({
    id: crypto.randomUUID(),
    prompt: item.prompt || '',
    source: '',
    output: item.url,
    alternateOutput: item.alternateUrl || '',
    activeVariant: 'revised',
    carrier: item.plan?.carrier || '',
    generationId: item.id,
    atlasItemId: item.atlasItemId,
    cityId: session.cityId,
    signedAt: Date.now(),
    // Records saved before plans were stored carry no memory; their prompt still guides the next edit.
    agent: Boolean(item.plan),
    plan: item.plan?.size ? item.plan : null,
    usage: item.usage || null,
    status: 'done',
    error: '',
    createdAt: Date.parse(item.createTime) || Date.now(),
  })
  historyOpen.value = false
  persist()
  scrollBottom()
  nextTick(() => composerInput.value?.focus())
}
watch(activeId, () => {
  editDraft.value = null
  for (const turn of turns.value) {
    if (turn.status === 'done' && turn.generationId) refreshOutput(turn)
  }
})
const ready = ref(false)
function acceptInspiration() {
  if (!ready.value || route.path !== '/design' || busy.value) return
  const text = typeof route.query.prompt === 'string' ? route.query.prompt.trim().slice(0, 2000) : ''
  if (!text) return
  const source = atlasSource(route.query.item, route.query.city)
  if (turns.value.length) newSession(false)
  active.value.atlasItemId = source?.itemId
  active.value.cityId = source?.cityId
  prompt.value = text
  persist()
  router.replace({ path: route.path, query: { ...route.query, prompt: undefined, item: undefined, city: undefined } })
  nextTick(() => {
    const field = composerInput.value
    if (!field) return
    if (window.matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true })
    field.setSelectionRange(0, 0)
    field.scrollTop = 0
  })
}
watch([() => route.query.prompt, busy], acceptInspiration)
onMounted(async () => {
  try {
    const saved = await readState()
    sessions.value = Array.isArray(saved?.sessions) ? saved.sessions : []
    activeId.value = saved?.activeId || sessions.value[0]?.id || ''
  } catch { /* Browsing without IndexedDB still supports the current session. */ }
  if (!active.value) newSession(false)
  ready.value = true
  acceptInspiration()
  loadQuota()
  // A reload drops the in-flight request; never leave a turn spinning forever.
  for (const session of sessions.value) {
    for (const turn of session.turns) {
      if (turn.status !== 'loading') continue
      turn.status = 'error'
      turn.stage = ''
      turn.error = '页面刷新或关闭时生成被中断。若已完成，可在云端创作记录中查看，或重新生成。'
    }
  }
})
onBeforeUnmount(() => {
  clearInterval(clock)
  generationController?.abort()
})
</script>

<template>
  <div class="atelier">
    <div v-if="sidebarOpen" class="side-scrim" @click="sidebarOpen = false"></div>
    <aside class="atelier-sidebar" :class="{ 'is-open': sidebarOpen }" aria-label="创作档案">
      <div class="brand-block">
        <strong>江苏造物手帖</strong>
      </div>
      <BrandButton class="new-creation" @click="newSession()">新建画稿</BrandButton>
      <button type="button" class="ui-btn-secondary cloud-history-button" @click="loadHistory()">云端创作记录</button>
      <div class="sidebar-label"><span>创作档案</span><span>{{ sessions.length.toString().padStart(2, '0') }} 册</span></div>
      <div class="session-list">
        <div v-for="item in sessions" :key="item.id" class="session" :class="{ selected: activeId === item.id }">
          <button type="button" class="session-main" @click="selectSession(item.id)">
            <span class="session-dash" aria-hidden="true">—</span>
            <span class="session-copy">
              <strong>{{ item.title }}</strong>
              <small>{{ dateLabel(item.updatedAt) }} · {{ item.turns.length }} 次创作</small>
            </span>
          </button>
          <div class="session-actions">
            <button type="button" :aria-label="'重命名' + item.title" title="重命名" @click="renameSession(item)">✎</button>
            <button type="button" :aria-label="'删除' + item.title" title="删除" @click="deleteSession(item)">×</button>
          </div>
        </div>
      </div>
      <div class="sidebar-bottom"><span class="sidebar-line" aria-hidden="true"></span><span>江苏文创</span></div>
    </aside>

    <main class="atelier-main">
      <header class="studio-header">
        <button type="button" class="mobile-menu" aria-label="打开创作档案" @click="sidebarOpen = true">☰</button>
        <h1>{{ turns.length ? active?.title : '江苏造物手帖' }}</h1>
        <div class="header-right">
          <span
            v-if="quota && !quota.unlimited"
            class="header-quota"
            :class="{ 'is-exhausted': quota.remaining === 0 }"
            :title="`每日共 ${quota.limit} 次生图额度，已使用 ${quota.used} 次`"
          >
            今日余 {{ quota.remaining }}/{{ quota.limit }} 次
          </span>
          <span v-else-if="quota?.unlimited" class="header-quota">本地模式 · 不限次</span>
          <span class="ink-dot" aria-hidden="true"></span>
          <span class="header-index">{{ String(turns.length).padStart(2, '0') }} 轮</span>
        </div>
      </header>

      <div ref="stream" class="studio-stream">
        <div v-if="!turns.length" class="welcome">
          <div class="welcome-art">
            <img v-media-guard loading="lazy" src="/jiangnan-atelier-hero.webp" alt="江南画案与园林水乡的原创手绘插画">
          </div>
          <div class="welcome-copy">
            <h2>一纸灵感，<br><em>绘万象新意。</em></h2>
            <p>上传原图或输入描述，与 AI 协作完成每一笔修改。</p>
          </div>
          <div class="ideas-heading"><span>灵感题签</span><span>点击直接填入提示</span></div>
          <div class="ideas">
            <button v-for="idea in ideas" :key="idea.no" type="button" class="idea" @click="chooseIdea(idea)">
              <span class="idea-no">{{ idea.no }}</span>
              <span><strong>{{ idea.title }}</strong><small>{{ idea.subtitle }}</small></span>
              <span class="idea-arrow" aria-hidden="true">↗</span>
            </button>
          </div>
        </div>
        <div v-else class="turns">
          <div class="process-intro"><span>创作过程</span><span>共 {{ turns.length }} 轮</span></div>
          <article v-for="(turn, index) in turns" :key="turn.id" class="turn">
            <div class="turn-rail"><span>{{ String(index + 1).padStart(2, '0') }}</span><i></i></div>
            <div class="turn-body">
              <div class="turn-label">{{ turn.editRegion ? '局部编辑' : '我的创作指令' }} <span>· {{ dateLabel(turn.createdAt) }}</span></div>
              <div class="request-card">
                <p>{{ turn.prompt }}</p>
                <button v-if="turn.source" type="button" class="source-image" @click="preview = turn.source">
                  <img v-media-guard loading="lazy" :src="turn.source" alt="本轮参考图片">
                  <span>参考画稿 ↗</span>
                </button>
              </div>
              <div class="reply-label"><span>造物手帖</span><span class="reply-sub">· 本轮作品</span></div>
              <div v-if="turn.status === 'loading'" class="generating" role="status">
                <span class="ink-loader" aria-hidden="true"></span>
                <div>
                  <strong>{{ stageLabels[turn.stage] || '正在准备' }}…</strong>
                  <small>已用时 {{ elapsedLabel(turn) }}{{ turn.agent ? ' · 助手会整理指令、生成并自检画面' : '' }}</small>
                </div>
                <button type="button" class="stop-waiting" @click="stopWaiting">停止等待</button>
              </div>
              <div v-else-if="turn.status === 'error'" class="generation-error">
                <strong>此笔未成</strong><span>{{ turn.error }}</span>
                <template v-if="getToken()">
                  <button v-if="turn.editor" type="button" :disabled="busy" @click="reopenEdit(turn)">调整编辑 ↗</button>
                  <button type="button" :disabled="busy" @click="retry(turn)">重新生成 ↗</button>
                  <button v-if="turn.agent" type="button" :disabled="busy" @click="retry(turn, true)">直接生成 ↗</button>
                </template>
                <button v-else type="button" @click="router.push('/login?redirect=/design')">前往登录 ↗</button>
              </div>
              <div v-else class="artwork-card">
                <button type="button" class="artwork-image" @click="previewOutput(turn)"><img v-media-guard loading="lazy" :src="activeOutput(turn)" :alt="'第' + (index + 1) + '轮生成作品'"><span>查看大图 ↗</span></button>
                <div v-if="turn.alternateOutput" class="artwork-variants" role="group" aria-label="切换版本对比">
                  <span>共保留两版可切换对比：</span>
                  <button type="button" :aria-pressed="turn.activeVariant !== 'original'" @click="selectVariant(turn, 'revised')">
                    重绘版{{ turn.plan?.review?.recheck?.passed ? '（复审通过）' : '' }}
                  </button>
                  <button type="button" :aria-pressed="turn.activeVariant === 'original'" @click="selectVariant(turn, 'original')">初版</button>
                </div>
                <p v-if="turn.plan?.autoElement" class="artwork-auto-note">
                  助手选用了「{{ turn.plan.autoElement.name }}」作为本轮文化视觉参考，并已记入画稿记忆。
                </p>
                <div class="artwork-footer">
                  <div>
                    <span class="artwork-number">作品 {{ String(index + 1).padStart(2, '0') }}</span>
                    <strong>画意已成</strong>
                    <span v-if="turn.plan?.carrier && carrierLabelMap[turn.plan.carrier]" class="ui-source-tag">{{ carrierLabelMap[turn.plan.carrier] }}</span>
                    <span class="ui-source-tag ui-source-tag--ai">{{ turn.usage?.watermark ? 'AI 生成 · 含模型水印' : 'AI 生成' }}</span>
                  </div>
                  <div class="artwork-actions">
                    <button type="button" @click="previewOutput(turn)">查看大图</button>
                    <button type="button" @click="openMockup(turn)">文创样机</button>
                    <button type="button" class="publish-button" :disabled="busy" @click="openPublishDialog(turn)">发布作品</button>
                    <button type="button" @click="download(turn)">下载</button>
                    <button type="button" :disabled="busy" @click="retry(turn)">重新生成</button>
                    <button type="button" class="continue-button" :disabled="busy || openingEditor" @click="openArtworkEditor(turn)">编辑画板 ↗</button>
                  </div>
                </div>
                <p class="artwork-ai-note">由 AI 模型生成{{ turn.usage?.watermark ? '并附水印标识' : '' }}，仅供创意与文化参考，请勿冒充历史实物或实景照片。</p>
              </div>
              <details v-if="turn.status === 'done' && (turn.plan || turn.usage)" class="artwork-plan">
                <summary>{{ turn.plan ? '查看生图指令与调用统计' : '查看模型调用统计' }} <span>{{ turn.plan?.size ? turn.plan.size.replace('x', ' × ') : (turn.usage ? usageSummary(turn.usage) : '') }}</span></summary>
                <p v-if="turn.plan?.prompt">{{ turn.plan.prompt }}</p>
                <p v-if="turn.usage" class="artwork-usage">调用统计：{{ usageSummary(turn.usage) }}（模型：{{ turn.usage.imageModel }}{{ turn.usage.agentModel ? ` / ${turn.usage.agentModel}` : '' }}{{ turn.usage.watermark ? '，含生成水印' : '' }}）</p>
                <p v-if="turn.plan?.fallback" class="artwork-review is-flagged">{{ fallbackNote(turn.plan.fallback) }}</p>
                <p v-if="turn.plan?.review" class="artwork-review" :class="{ 'is-flagged': !reviewPassed(turn.plan.review) }">{{ reviewNote(turn.plan.review) }}</p>
              </details>
              <details v-if="turn.status === 'done' && turn.plan?.memory" class="artwork-plan artwork-memory">
                <summary>画稿记忆 <span>{{ memorySummary(turn.plan.memory) }}</span></summary>
                <form class="memory-form" @submit.prevent="saveMemory(turn, $event)" @input="savedMemoryTurn = ''">
                  <label v-for="field in memoryFields" :key="field.key">
                    <span>{{ field.label }}</span>
                    <textarea v-if="field.key === 'preserve'" :name="field.key" rows="2" :maxlength="field.max" :placeholder="field.hint" :value="turn.plan.memory[field.key] || ''"></textarea>
                    <input v-else :name="field.key" :maxlength="field.max" :placeholder="field.hint" :value="turn.plan.memory[field.key] || ''">
                  </label>
                  <div class="memory-actions">
                    <p aria-live="polite">{{ savedMemoryTurn === turn.id ? '已保存。基于这张作品继续修改时，助手会按新记忆延续。' : '助手基于这张作品继续修改时会延续这些约定，可直接修正或清空。' }}</p>
                    <button type="submit" class="ui-btn-secondary" :disabled="busy">保存记忆</button>
                  </div>
                </form>
              </details>
            </div>
          </article>
        </div>
      </div>

      <div class="composer-wrap" @dragover.prevent @drop.prevent="handleDrop">
        <router-link v-if="inspiration" :to="inspiration.to" class="ui-btn-text">灵感来源 · {{ inspiration.label }} ↗</router-link>
        <div v-if="error" class="composer-error" role="alert">{{ error }} <button type="button" aria-label="关闭提示" @click="error = ''">×</button></div>
        <div class="composer">
          <div v-if="attachment" class="attachment">
            <button type="button" class="attachment-preview" @click="preview = attachment"><img v-media-guard loading="lazy" :src="attachment" alt="待创作的参考图"></button>
            <span>{{ attachmentName || '参考图片' }}</span>
            <button type="button" class="attachment-edit" :disabled="busy" @click="openAttachmentEditor">编辑画板</button>
            <button type="button" class="remove-attachment" aria-label="移除图片" @click="removeAttachment">×</button>
          </div>
          <textarea ref="composerInput" v-model="prompt" rows="2" maxlength="2000" placeholder="写下你的画面想法，或上传图片后描述想修改的地方…" :disabled="busy" @keydown="handleKeydown"></textarea>
          <div class="composer-toolbar">
            <div>
              <input ref="fileInput" class="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" @change="handleFile">
              <button type="button" class="upload-button" :disabled="busy" @click="fileInput?.click()"><span>＋</span> 上传原图</button>
              <button type="button" class="agent-toggle" :aria-pressed="useImageAgent" :disabled="busy" @click="useImageAgent = !useImageAgent">生图助手</button>
              <button v-if="latestArtwork && !attachment" type="button" class="agent-toggle" :aria-pressed="continueLatest" :disabled="busy" title="开启时基于上一张作品修改，关闭时重新创作" @click="continueLatest = !continueLatest">接着改上一张</button>
              <select v-if="useImageAgent" v-model="selectedElementId" class="composer-select" aria-label="文化元素参考" :disabled="busy">
                <option value="">文化参考：自动匹配</option>
                <option v-if="hasCustomElement" :value="selectedElementId">{{ inspiration?.label || selectedElementId }}</option>
                <option v-for="el in culturalElementLibrary" :key="el.id" :value="el.atlasItemId">{{ el.name }}（{{ el.city }}）</option>
              </select>
              <select v-if="useImageAgent" v-model="selectedCarrier" class="composer-select" aria-label="文创载体" :disabled="busy">
                <option value="">文创载体：不限</option>
                <option v-for="c in carrierOptions" :key="c.id" :value="c.id">{{ c.label }}</option>
              </select>
              <select v-model="selectedComposition" class="composer-select" aria-label="画幅比例" :disabled="busy">
                <option value="">{{ useImageAgent && selectedCarrier ? `画幅：跟随载体（${carrierRatioHint[selectedCarrier]}）` : '画幅：自动' }}</option>
                <option v-for="opt in compositionOptions" :key="opt.id" :value="opt.id">{{ opt.label }}</option>
              </select>
            </div>
            <BrandButton class="send-button" :disabled="!canSend" :loading="busy" @click="send">{{ busy ? '创作中' : '开始创作' }}</BrandButton>
          </div>
        </div>
        <p class="composer-note" aria-live="polite">{{ composerNote }}</p>
      </div>
    </main>

    <ArtworkEditBoard v-if="editDraft" :draft="editDraft" @apply="applyEdit" @close="editDraft = null" />

    <el-dialog v-model="historyOpen" title="云端创作记录" width="min(680px, calc(100vw - 32px))">
      <p v-if="historyLoading" class="dialog-state" role="status">正在加载…</p>
      <p v-if="historyError" class="dialog-state dialog-state--error" role="status">{{ historyError }}</p>
      <p v-else-if="!historyLoading && !historyRecords.length" class="dialog-state">{{ historyLocal ? '本地作品保存在当前浏览器的创作档案。' : '暂无云端创作记录。' }}</p>
      <ul v-if="historyRecords.length" class="cloud-history-list">
        <li v-for="item in historyRecords" :key="item.id">
          <a v-if="item.url" :href="item.url" target="_blank" rel="noopener noreferrer"><img v-media-guard :src="item.url" alt="生成图片" loading="lazy"></a>
          <div>
            <p>{{ item.prompt }}</p>
            <small>{{ dateLabel(new Date(item.createTime)) }} · {{ ({ succeeded: '已完成', failed: '生成失败', pending: '生成中' })[item.status] }}</small>
          </div>
          <button v-if="item.status === 'succeeded' && item.url" type="button" :disabled="busy" @click="continueFromHistory(item)">继续创作</button>
          <button v-if="item.status !== 'pending'" type="button" class="ui-btn-danger" :disabled="deletingRecord !== null" @click="deleteHistory(item)">删除</button>
        </li>
      </ul>
      <nav v-if="historyPages > 1" class="ui-pager" aria-label="创作记录分页">
        <button type="button" class="ui-btn-secondary" :disabled="historyPage === 1 || historyLoading" @click="loadHistory(historyPage - 1)">上一页</button>
        <span class="ui-pager__info">第 {{ historyPage }} / {{ historyPages }} 页</span>
        <button type="button" class="ui-btn-secondary" :disabled="historyPage === historyPages || historyLoading" @click="loadHistory(historyPage + 1)">下一页</button>
      </nav>
    </el-dialog>

    <el-dialog v-model="renameDialog.open" title="为画稿题名" width="min(420px, calc(100vw - 32px))">
      <form @submit.prevent="confirmRename">
        <label class="dialog-field">
          <span>画稿名称</span>
          <input v-model.trim="renameDialog.value" class="ui-input" maxlength="32" required placeholder="输入新名称（最多 32 字）" />
        </label>
        <div class="dialog-footer">
          <button type="button" class="ui-btn-secondary" @click="renameDialog.open = false">取消</button>
          <BrandButton type="submit" class="dialog-confirm-btn" :disabled="!renameDialog.value.trim()">保存</BrandButton>
        </div>
      </form>
    </el-dialog>

    <el-dialog v-model="confirmDialog.open" :title="confirmDialog.title" width="min(420px, calc(100vw - 32px))">
      <p class="dialog-confirm-copy">{{ confirmDialog.message }}</p>
      <div class="dialog-footer">
        <button type="button" class="ui-btn-secondary" @click="confirmDialog.open = false">取消</button>
        <button type="button" class="ui-btn-danger" @click="runConfirmAction">确认删除</button>
      </div>
    </el-dialog>

    <el-dialog v-model="publishDialog.open" title="发布至江苏图库与个人作品" width="min(620px, calc(100vw - 32px))" destroy-on-close>
      <div v-if="publishDialog.publishedId" class="publish-success">
        <h3>作品已收录入册</h3>
        <p>「{{ publishDialog.title }}」已保存到你的个人作品档案{{ publishDialog.isPublic ? '，并同步公开至江苏图库' : '' }}。</p>
        <div class="publish-success__actions">
          <router-link v-if="publishDialog.isPublic" :to="{ path: '/gallery', query: { id: publishDialog.publishedId } }" class="ui-btn-secondary publish-link" @click="publishDialog.open = false">查看已发布作品 ↗</router-link>
          <router-link to="/works" class="ui-btn-secondary publish-link" @click="publishDialog.open = false">管理我的作品 ↗</router-link>
          <BrandButton class="dialog-confirm-btn" @click="publishDialog.open = false">继续创作</BrandButton>
        </div>
      </div>
      <form v-else class="publish-form" @submit.prevent="submitPublish">
        <div class="publish-preview">
          <img v-media-guard v-if="publishDialog.previewSrc" :src="publishDialog.previewSrc" :alt="publishDialog.title || '待发布作品'">
          <div>
            <p class="publish-preview__hint">将当前 AI 画稿直接发布到作品集，无需重新上传图片。</p>
            <button type="button" class="ui-btn-text" @click="openMockup(publishDialog.turn, publishDialog.title)">先看文创样机效果 ↗</button>
          </div>
        </div>

        <label class="dialog-field">
          <span>作品标题 *</span>
          <input v-model.trim="publishDialog.title" class="ui-input" maxlength="60" required placeholder="例如：秦淮灯影 · 水墨插画" />
        </label>

        <div class="publish-row">
          <label class="dialog-field">
            <span>作品分类</span>
            <select v-model="publishDialog.category" class="ui-input">
              <option v-for="cat in publishCategories" :key="cat.value" :value="cat.value">{{ cat.label }}</option>
            </select>
          </label>
          <label class="dialog-field">
            <span>关联城市 / 文化元素</span>
            <select v-model="publishDialog.city" class="ui-input">
              <option value="">江苏全域</option>
              <option v-for="name in cityOptions" :key="name" :value="name">{{ name }}</option>
            </select>
          </label>
        </div>

        <label class="dialog-field">
          <span>作品说明</span>
          <textarea v-model="publishDialog.description" class="ui-textarea" rows="3" maxlength="500" placeholder="记录创作灵感、画面意象或非遗元素…"></textarea>
        </label>

        <label class="dialog-field">
          <span>标签（顿号或逗号分隔，最多 5 个）</span>
          <input v-model="publishDialog.tagsText" class="ui-input" maxlength="100" placeholder="例如：苏州、古典园林、AI创作" />
        </label>

        <label class="publish-checkbox">
          <input v-model="publishDialog.isPublic" type="checkbox" />
          <span>公开展示在江苏图库（取消勾选则仅保存在「我的作品」）</span>
        </label>

        <p class="ui-privacy-notice" role="note">
          {{ publishDialog.isPublic ? '公开作品将在图库展示并附带「AI 生成」标识，请勿上传或发布包含个人隐私、证件或侵权内容的图片。' : '私密作品仅本人可见；下载或对外传播时请保留 AI 生成标识并注意合规使用。' }}
        </p>

        <p v-if="publishDialog.error" class="dialog-state dialog-state--error" role="alert">{{ publishDialog.error }}</p>

        <div class="dialog-footer">
          <button type="button" class="ui-btn-secondary" :disabled="publishDialog.busy" @click="publishDialog.open = false">取消</button>
          <BrandButton type="submit" class="dialog-confirm-btn" :loading="publishDialog.busy" :disabled="publishDialog.busy || !publishDialog.title.trim()">
            {{ publishDialog.busy ? '发布中…' : '确认发布' }}
          </BrandButton>
        </div>
      </form>
    </el-dialog>

    <MockupPreviewModal v-model="mockupState.open" :src="mockupState.src" :title="mockupState.title"
      :city="mockupState.city" :prompt="mockupState.prompt" :element-id="mockupState.elementId"
      :initial-carrier="mockupState.carrier" />

    <div v-if="preview" class="preview-modal" role="dialog" aria-modal="true" aria-label="查看作品大图" @click.self="preview = ''">
      <button type="button" class="preview-close" aria-label="关闭大图" @click="preview = ''">×</button>
      <img v-media-guard loading="lazy" :src="preview" alt="作品大图">
    </div>
  </div>
</template>

<style scoped>
.atelier {
  display: grid;
  grid-template-columns: 264px minmax(0, 1fr);
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 100%;
  overflow-x: clip;
  background: var(--surface-paper-cool);
  color: var(--ink-primary);
  font-family: var(--brand-sans);
}
button { font: inherit; cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: .5; }
button:focus-visible { outline: 2px solid var(--brand-red); outline-offset: 2px; }

.atelier-sidebar {
  display: flex;
  flex-direction: column;
  background: var(--surface-inset);
  border-right: 1px solid var(--border-subtle);
  min-height: 0;
  position: relative;
}
.brand-block {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-6) var(--sp-6) var(--sp-4);
}
.brand-seal,
.reply-seal {
  display: grid;
  place-items: center;
  background: var(--brand-red);
  color: #fff8e9;
  font-family: var(--brand-serif);
}
.brand-seal {
  width: 40px;
  height: 44px;
  line-height: 1.1;
  font-size: 16px;
  border-radius: var(--radius-sm);
  flex-shrink: 0;
}
.brand-block strong {
  font: 400 24px/1.2 var(--brand-display);
  letter-spacing: 1px;
  color: var(--ink-primary);
  white-space: nowrap;
}
.new-creation {
  margin: 0 var(--sp-4) var(--sp-3);
  height: 44px;
}
.cloud-history-button {
  margin: 0 var(--sp-4) var(--sp-6);
  width: calc(100% - 2 * var(--sp-4));
}
.sidebar-label {
  margin: 0 var(--sp-4) var(--sp-2);
  padding-bottom: var(--sp-2);
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  color: var(--ink-secondary);
  font: 500 13px/1.4 var(--brand-serif);
  letter-spacing: 1px;
}
.sidebar-label span:last-child {
  font: 400 12px/1.4 var(--brand-sans);
  font-variant-numeric: tabular-nums;
  color: var(--ink-muted);
}
.session-list {
  flex: 1;
  overflow: auto;
  padding: 0 var(--sp-2);
}
.session {
  display: flex;
  align-items: center;
  min-height: 60px;
  margin: var(--sp-1) 0;
  border-left: 3px solid transparent;
  transition: background-color var(--duration-fast) var(--ease-ui), border-color var(--duration-fast) var(--ease-ui);
}
.session.selected {
  background: var(--surface-card);
  border-left-color: var(--brand-red);
}
.session:hover {
  background: var(--surface-overlay);
}
.session-main {
  flex: 1;
  min-width: 0;
  display: flex;
  text-align: left;
  align-items: flex-start;
  gap: var(--sp-2);
  padding: var(--sp-3) var(--sp-2);
  border: 0;
  background: none;
  color: var(--ink-primary);
}
.session-dash { color: var(--brand-red); font-family: Georgia, serif; }
.session-copy { min-width: 0; }
.session-copy strong,
.session-copy small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.session-copy strong { font-weight: 500; font-size: 14px; line-height: 1.4; }
.session-copy small { color: var(--ink-muted); font-size: 12px; margin-top: 4px; }
.session-actions {
  display: flex;
  align-items: center;
  margin-right: var(--sp-1);
  opacity: .72;
  transition: opacity var(--duration-fast) var(--ease-ui);
}
.session:hover .session-actions,
.session.selected .session-actions,
.session-actions:focus-within { opacity: 1; }
.session-actions button {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--ink-secondary);
  font-size: 16px;
}
.session-actions button:hover {
  color: var(--brand-red);
  background: color-mix(in srgb, var(--brand-red) 8%, transparent);
}
.sidebar-bottom {
  padding: var(--sp-4) var(--sp-6);
  border-top: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  color: var(--ink-muted);
  font: 400 12px/1.4 var(--brand-serif);
}
.sidebar-line { width: 16px; height: 1px; background: var(--border-control); }
.tiny-seal {
  margin-left: auto;
  color: var(--brand-red);
  border: 1px solid var(--brand-red);
  padding: 2px 6px;
  border-radius: var(--radius-sm);
  font-size: 12px;
}

.atelier-main {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--surface-paper-warm);
}
.artwork-footer > div:first-child { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); }
.artwork-variants {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
  padding: var(--sp-2) var(--sp-4);
  border-bottom: 1px solid var(--border-subtle);
  background: var(--surface-overlay);
  font-size: 12px;
  color: var(--ink-secondary);
}
.artwork-variants button {
  min-height: 28px;
  padding: 0 var(--sp-3);
  border: 1px solid var(--border-control);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-secondary);
  font-size: 12px;
}
.artwork-variants button[aria-pressed="true"] {
  color: var(--brand-red);
  background: var(--brand-jade);
  border-color: var(--brand-red);
}
.artwork-auto-note {
  margin: 0;
  padding: var(--sp-2) var(--sp-4);
  border-bottom: 1px solid var(--border-subtle);
  background: var(--surface-inset);
  font-size: 12px;
  color: var(--brand-deep-green);
}
.artwork-ai-note { margin: 0; padding: var(--sp-2) var(--sp-4) var(--sp-3); border-top: 1px dashed var(--border-subtle); font-size: 12px; line-height: 1.5; color: var(--ink-muted); }
.artwork-usage { margin: var(--sp-2) 0 0; font-size: 12px; color: var(--ink-secondary); }
.studio-header {
  height: 64px;
  min-height: 64px;
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
  padding: 0 var(--sp-8);
  background: var(--surface-overlay);
}
.studio-header h1 {
  margin: 0;
  font: 600 18px/1.4 var(--brand-serif);
  letter-spacing: 1px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.header-right {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  color: var(--ink-muted);
  font-size: 13px;
  white-space: nowrap;
}
.ink-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--brand-red); }
.header-index { font-variant-numeric: tabular-nums; color: var(--ink-secondary); }
.header-quota {
  padding: 2px var(--sp-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-overlay);
  color: var(--ink-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.header-quota.is-exhausted { color: var(--brand-red); border-color: var(--brand-red); }
.mobile-menu {
  display: none;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 1px solid var(--border-control);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-primary);
  font-size: 18px;
  flex-shrink: 0;
}

.studio-stream {
  flex: 1;
  overflow: auto;
  min-height: 0;
  scroll-behavior: smooth;
}
.welcome {
  max-width: var(--container-focus);
  margin: 0 auto;
  padding: var(--sp-4) var(--sp-8) var(--sp-4);
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(260px, .88fr);
  gap: 0 var(--sp-6);
  align-items: center;
}
.welcome-art {
  aspect-ratio: 16 / 9;
  max-height: 224px;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  background: var(--surface-inset);
}
.welcome-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.welcome-copy {
  padding: var(--sp-4) 0;
  border-top: 1px solid var(--border-subtle);
}
.welcome-copy h2 {
  font: 400 clamp(32px, 3.2vw, 48px)/1.25 var(--brand-display);
  letter-spacing: 1px;
  margin: 0 0 var(--sp-3);
}
.welcome-copy h2 em { font-style: normal; color: var(--brand-red); }
.welcome-copy p {
  max-width: 340px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--ink-secondary);
  margin: 0;
}
.ideas-heading {
  grid-column: 1 / -1;
  margin-top: var(--sp-4);
  padding: var(--sp-2) var(--sp-4);
  background: var(--surface-inset);
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-3);
}
.ideas-heading span:first-child { font: 400 20px/1.2 var(--brand-display); color: var(--ink-primary); }
.ideas-heading span:last-child { font-size: 12px; color: var(--ink-muted); }
.ideas {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--sp-3);
  margin-top: var(--sp-2);
}
.idea {
  display: flex;
  align-items: center;
  text-align: left;
  gap: var(--sp-2);
  min-height: 66px;
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  padding: var(--sp-2) var(--sp-3);
  transition: border-color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.idea:hover { border-color: var(--brand-red); background: var(--surface-overlay); }
.idea-no {
  align-self: flex-start;
  background: #f2e6bb;
  color: var(--brand-red);
  font: 500 12px/1.2 var(--brand-serif);
  border: 1px solid var(--brand-gold);
  padding: 4px 6px;
  border-radius: var(--radius-sm);
}
.idea strong,
.idea small { display: block; }
.idea strong { font: 400 20px/1.2 var(--brand-display); color: var(--ink-primary); white-space: nowrap; }
.idea small { font-size: 12px; color: var(--ink-muted); margin-top: 4px; }
.idea-arrow { margin-left: auto; color: var(--brand-red); align-self: flex-end; font-size: 14px; }

.turns {
  max-width: var(--container-focus);
  margin: 0 auto;
  padding: var(--sp-6) var(--sp-8) var(--sp-12);
}
.process-intro {
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding-bottom: var(--sp-3);
  color: var(--ink-muted);
  font-size: 12px;
}
.process-intro span:first-child { font: 600 16px/1.4 var(--brand-serif); color: var(--ink-primary); letter-spacing: 1px; }
.turn { display: flex; gap: var(--sp-4); padding-top: var(--sp-6); }
.turn-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  color: var(--brand-red);
  font: 500 14px/1.2 Georgia, serif;
  min-width: 28px;
}
.turn-rail i { display: block; flex: 1; border-left: 1px solid var(--border-subtle); margin-top: var(--sp-3); }
.turn:last-child .turn-rail i { display: none; }
.turn-body { min-width: 0; flex: 1; padding-bottom: var(--sp-6); }
.turn-label,
.reply-label {
  font-size: 12px;
  color: var(--ink-secondary);
  display: flex;
  align-items: center;
  gap: var(--sp-2);
}
.turn-label span,
.reply-sub { color: var(--ink-muted); }
.request-card {
  margin: var(--sp-2) 0 var(--sp-6);
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-left: 3px solid var(--brand-red);
  border-radius: var(--radius-sm);
  padding: var(--sp-4);
}
.request-card p { margin: 0; font-size: 14px; line-height: 1.75; white-space: pre-wrap; }
.source-image {
  margin-top: var(--sp-3);
  border: 0;
  padding: 0;
  background: none;
  text-align: left;
}
.source-image img { width: 72px; height: 72px; object-fit: cover; border: 1px solid var(--border-subtle); display: block; }
.source-image span { display: block; font-size: 12px; color: var(--brand-red); margin-top: 4px; }
.reply-seal { height: 24px; width: 24px; font-size: 13px; border-radius: var(--radius-sm); }
.reply-label { margin-bottom: var(--sp-3); }

.generating,
.generation-error {
  min-height: 112px;
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  gap: var(--sp-4);
  padding: var(--sp-6);
}
.ink-loader {
  width: 44px;
  height: 44px;
  border-radius: 45% 55% 50% 45%;
  background: var(--brand-deep-green);
  animation: ink 2s ease-in-out infinite;
  flex-shrink: 0;
}
.generating strong,
.generating small { display: block; }
.generating strong { font: 600 16px/1.4 var(--brand-serif); }
.generating small { color: var(--ink-muted); margin-top: 4px; font-size: 13px; }
.generation-error { color: var(--state-danger); flex-wrap: wrap; min-height: 80px; }
.generation-error span { font-size: 13px; color: var(--ink-secondary); }
.generation-error button { margin-left: auto; background: none; color: var(--brand-red); border: 0; text-decoration: underline; padding: 6px 4px; font-size: 13px; }

.artwork-card {
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
}
.artwork-image {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 220px;
  border: 0;
  padding: var(--sp-3);
  background: var(--surface-inset);
  position: relative;
}
.artwork-image img {
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: min(62vh, 560px);
  object-fit: contain;
}
.artwork-image span {
  position: absolute;
  right: var(--sp-4);
  bottom: var(--sp-4);
  background: rgb(40 43 37 / 86%);
  color: #fff;
  padding: 6px 12px;
  font-size: 12px;
  border-radius: var(--radius-sm);
  opacity: 0;
  transition: opacity var(--duration-fast) var(--ease-ui);
}
.artwork-image:hover span,
.artwork-image:focus-visible span { opacity: 1; }
.artwork-footer {
  padding: var(--sp-3) var(--sp-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  flex-wrap: wrap;
}
.artwork-footer > div:first-child { display: flex; align-items: center; gap: var(--sp-3); white-space: nowrap; }
.artwork-number { font: 500 13px/1.2 Georgia, serif; color: var(--brand-red); border-right: 1px solid var(--border-subtle); padding-right: var(--sp-3); }
.artwork-footer strong { font: 500 14px/1.4 var(--brand-serif); }
.artwork-actions { display: flex; flex-wrap: wrap; gap: var(--sp-2); }
.artwork-actions button {
  min-height: 36px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-secondary);
  font-size: 13px;
  padding: 0 var(--sp-3);
  white-space: nowrap;
}
.artwork-actions button:hover { color: var(--brand-red); background: var(--surface-overlay); }
.artwork-actions .publish-button { color: var(--brand-deep-green); border-color: var(--brand-deep-green); background: var(--surface-overlay); }
.artwork-actions .publish-button:hover { color: var(--brand-red); border-color: var(--brand-red); }
.artwork-actions .continue-button { color: var(--brand-red); border-color: var(--brand-red); }
.artwork-plan {
  margin-top: var(--sp-3);
  padding: var(--sp-3) var(--sp-4);
  border: 1px solid var(--border-subtle);
  background: var(--surface-overlay);
  color: var(--ink-primary);
  font-size: 13px;
}
.artwork-plan summary { cursor: pointer; color: var(--brand-red); }
.artwork-plan summary span { margin-left: var(--sp-2); color: var(--ink-muted); font-size: 12px; }
.artwork-plan p { margin: var(--sp-2) 0 0; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
.artwork-review { padding-left: var(--sp-2); border-left: 2px solid var(--border-subtle); color: var(--ink-secondary); }
.artwork-review.is-flagged { border-left-color: var(--brand-red); }
.memory-form { display: grid; gap: var(--sp-3); margin-top: var(--sp-3); }
.memory-form label { display: grid; gap: var(--sp-1); }
.memory-form label span { color: var(--ink-secondary); font-size: 12px; }
.memory-form input,
.memory-form textarea {
  width: 100%;
  min-height: 44px;
  box-sizing: border-box;
  padding: var(--sp-2) var(--sp-3);
  border: 1px solid var(--border-subtle);
  background: var(--surface-inset);
  color: var(--ink-primary);
  font: inherit;
  resize: vertical;
}
.memory-actions { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); flex-wrap: wrap; }
.memory-actions p { flex: 1 1 220px; color: var(--ink-muted); font-size: 12px; }
.stop-waiting {
  margin-left: auto;
  min-height: 44px;
  padding: 0 var(--sp-3);
  border: 1px solid var(--border-subtle);
  background: transparent;
  color: var(--ink-secondary);
  font-size: 13px;
  white-space: nowrap;
}
.stop-waiting:hover { color: var(--brand-red); border-color: var(--brand-red); }
.generating { flex-wrap: wrap; }

.composer-wrap {
  padding: var(--sp-2) var(--brand-gutter) var(--sp-2);
  border-top: 1px solid var(--border-subtle);
  background: var(--surface-inset);
  position: relative;
}
.composer-wrap > .ui-btn-text {
  display: flex;
  width: fit-content;
  max-width: 100%;
  margin-bottom: var(--sp-2);
}
.composer {
  max-width: var(--container-focus);
  margin: 0 auto;
  background: var(--surface-card);
  border: 1px solid var(--border-control);
  border-radius: var(--radius-md);
  transition: border-color var(--duration-fast) var(--ease-ui), box-shadow var(--duration-fast) var(--ease-ui);
}
.composer:focus-within {
  border-color: var(--brand-red);
  box-shadow: 0 0 0 2px rgb(173 36 64 / 16%);
}
.composer textarea {
  width: 100%;
  resize: none;
  border: 0;
  outline: none;
  background: transparent;
  padding: var(--sp-2) var(--sp-4) var(--sp-1);
  color: var(--ink-primary);
  font: 400 14px/1.6 var(--brand-sans);
  min-height: 50px;
}
.composer textarea::placeholder { color: var(--ink-muted); }
.composer-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--sp-2) var(--sp-3);
  padding: 0 var(--sp-3) var(--sp-2) var(--sp-4);
}
.composer-toolbar > div { display: flex; align-items: center; flex-wrap: wrap; gap: var(--sp-3); }
.upload-button {
  min-height: 36px;
  border: 0;
  background: transparent;
  color: var(--brand-red);
  font-size: 13px;
  padding: 0 var(--sp-2);
  display: inline-flex;
  align-items: center;
  gap: var(--sp-1);
}
.upload-button span { font-size: 18px; line-height: 1; }
.agent-toggle {
  min-height: 36px;
  padding: 0 var(--sp-3);
  color: var(--ink-secondary);
  background: var(--surface-card);
  border: 1px solid var(--border-control);
  border-radius: var(--radius-sm);
  font-size: 13px;
  white-space: nowrap;
}
.agent-toggle[aria-pressed="true"] {
  color: var(--brand-red);
  background: var(--brand-jade);
  border-color: var(--brand-red);
}
.composer-select {
  min-height: 36px;
  max-width: 170px;
  padding: 0 var(--sp-2);
  color: var(--ink-secondary);
  background: var(--surface-card);
  border: 1px solid var(--border-control);
  border-radius: var(--radius-sm);
  font-size: 13px;
}
.composer-select:focus-visible {
  outline: 2px solid var(--brand-red);
  outline-offset: 1px;
}
.send-button { height: 44px; min-width: 152px; padding: 0 var(--sp-4); }
.composer-note {
  text-align: center;
  font-size: 12px;
  color: var(--ink-muted);
  margin: var(--sp-2) 0 0;
}
.attachment {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  border-bottom: 1px solid var(--border-subtle);
  padding: var(--sp-2) var(--sp-4);
  font-size: 13px;
  color: var(--ink-secondary);
}
.attachment > span { min-width: 0; overflow-wrap: anywhere; }
.attachment-preview { padding: 0; border: 0; background: none; }
.attachment-preview img { width: 44px; height: 44px; object-fit: cover; display: block; border-radius: var(--radius-sm); }
.attachment-edit {
  flex-shrink: 0;
  min-height: 32px;
  padding: 0 var(--sp-3);
  color: var(--brand-red);
  background: transparent;
  border: 1px solid var(--border-control);
  border-radius: var(--radius-sm);
  font-size: 12px;
}
.remove-attachment {
  border: 0;
  background: var(--surface-inset);
  color: var(--state-danger);
  width: 32px;
  height: 32px;
  border-radius: 50%;
  font-size: 18px;
  margin-left: auto;
  display: grid;
  place-items: center;
}
.composer-error {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  width: min(92%, var(--container-focus));
  background: #fff4ed;
  border: 1px solid var(--state-danger);
  color: var(--state-danger);
  padding: var(--sp-2) var(--sp-4);
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
}
.composer-error button { border: 0; background: none; color: inherit; font-size: 18px; width: 32px; height: 32px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }

.dialog-state { margin: 0 0 var(--sp-4); font-size: 14px; color: var(--ink-muted); }
.dialog-state--error { color: var(--state-danger); }
.dialog-field { display: grid; gap: var(--sp-2); margin-bottom: var(--sp-6); font-size: 13px; color: var(--ink-secondary); }
.dialog-confirm-copy { margin: 0 0 var(--sp-6); font-size: 14px; line-height: 1.7; color: var(--ink-primary); }
.dialog-footer { display: flex; justify-content: flex-end; align-items: center; gap: var(--sp-3); }
.dialog-confirm-btn { min-height: 40px; min-width: 104px; }
.publish-form { display: grid; gap: var(--sp-4); }
.publish-form .dialog-field { margin-bottom: 0; }
.publish-preview {
  display: flex;
  align-items: center;
  gap: var(--sp-4);
  padding: var(--sp-3);
  border: 1px solid var(--border-subtle);
  background: var(--surface-inset);
  border-radius: var(--radius-sm);
}
.publish-preview img {
  width: 72px;
  height: 72px;
  object-fit: cover;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  flex-shrink: 0;
}
.publish-preview__hint { margin: 0 0 var(--sp-1); font-size: 13px; line-height: 1.6; color: var(--ink-secondary); }
.publish-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-3); }
.publish-checkbox {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: 13px;
  color: var(--ink-secondary);
  cursor: pointer;
}
.publish-checkbox input { width: 16px; height: 16px; accent-color: var(--brand-red); }
.publish-success { display: grid; gap: var(--sp-3); padding: var(--sp-2) 0; }
.publish-success__eyebrow { margin: 0; font-size: 12px; letter-spacing: 2px; color: var(--brand-red); }
.publish-success h3 { margin: 0; font: 600 22px/1.35 var(--brand-serif); color: var(--ink-primary); }
.publish-success p { margin: 0; font-size: 14px; line-height: 1.75; color: var(--ink-secondary); }
.publish-success__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--sp-3); margin-top: var(--sp-3); }
.publish-link { text-decoration: none; display: inline-flex; align-items: center; justify-content: center; }
.cloud-history-list { list-style: none; padding: 0; margin: 0; }
.cloud-history-list li {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  border-bottom: 1px solid var(--border-subtle);
  padding: var(--sp-3) 0;
}
.cloud-history-list li div { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.cloud-history-list img { width: 64px; height: 64px; object-fit: cover; display: block; border-radius: var(--radius-sm); }
.cloud-history-list p { margin: 0 0 4px; font-size: 14px; line-height: 1.5; color: var(--ink-primary); }
.cloud-history-list small { font-size: 12px; color: var(--ink-muted); }

.preview-modal {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: rgb(23 24 19 / 92%);
  display: grid;
  place-items: center;
  padding: var(--sp-12);
}
.preview-modal img { max-width: 100%; max-height: 100%; object-fit: contain; }
.preview-close {
  position: absolute;
  right: var(--sp-6);
  top: var(--sp-6);
  border: 1px solid rgb(255 255 255 / 55%);
  border-radius: var(--radius-sm);
  background: none;
  color: #fff;
  font-size: 24px;
  width: 44px;
  height: 44px;
}
.side-scrim { display: none; }
@keyframes ink { 50% { transform: scale(1.12) rotate(12deg); border-radius: 60% 40% 55% 45%; opacity: .55; } }

@media (max-width: 1279px) {
  .atelier { grid-template-columns: 232px minmax(0, 1fr); }
  .brand-block { padding: var(--sp-4); }
  .brand-block strong { font-size: 21px; }
  .welcome { padding: var(--sp-6); gap: 0 var(--sp-6); }
}
@media (max-width: 1023px) {
  .atelier { display: block; }
  .atelier-sidebar {
    position: fixed;
    z-index: 2000;
    inset: 0 auto 0 0;
    width: 280px;
    transform: translateX(-105%);
    transition: transform var(--duration-panel) var(--ease-panel);
    box-shadow: var(--shadow-modal);
  }
  .atelier-sidebar.is-open { transform: none; }
  .side-scrim { display: block; position: fixed; inset: 0; background: rgb(24 26 22 / 48%); z-index: 1999; }
  .atelier-main { height: 100%; }
  .mobile-menu { display: grid; }
  .studio-header { padding: 0 var(--sp-4); }
  .welcome { grid-template-columns: 1fr; padding: var(--sp-6) var(--sp-4); gap: var(--sp-4); }
  .ideas { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .turns { padding: var(--sp-6) var(--sp-4) var(--sp-8); }
}
@media (max-width: 767px) {
  .studio-header { height: 56px; min-height: 56px; }
  .studio-header h1 { font-size: 16px; }
  .session-actions button { width: 44px; height: 44px; }
  .welcome-copy h2 { font-size: 36px; }
  .ideas { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-2); }
  .idea { min-height: 72px; padding: var(--sp-2) var(--sp-3); gap: var(--sp-2); min-width: 0; }
  .idea strong { font-size: 17px; white-space: normal; }
  .idea-arrow { display: none; }
  .turn { gap: var(--sp-2); }
  .artwork-image { height: 260px; }
  .publish-row { grid-template-columns: 1fr; }
  .composer-wrap { padding: var(--sp-2) var(--sp-3); }
  .composer textarea { font-size: 16px; line-height: 1.5; }
  .composer-toolbar { padding: 0 var(--sp-2) var(--sp-2) var(--sp-3); gap: var(--sp-2); }
  .composer-toolbar > div { gap: var(--sp-2); }
  .send-button { height: 40px; min-height: 40px; min-width: 112px; padding: 0 var(--sp-3); gap: var(--sp-2); margin-left: auto; }
  .send-button :deep(.brand-button__label) { font-size: 19px; letter-spacing: 1px; }
}
@media (max-width: 360px) {
  .ideas { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .atelier *, .atelier *::before, .atelier *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
}
</style>
