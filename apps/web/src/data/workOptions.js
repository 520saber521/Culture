// Shared metadata presets, normalizers, and quick-start prompts for works & creator views.

export const WORK_CATEGORIES = [
  { value: '文化插画', label: '文化插画' },
  { value: '非遗工艺', label: '非遗工艺' },
  { value: '城市风物', label: '城市风物' },
  { value: '摄影影像', label: '摄影影像' },
  { value: '平面文创', label: '平面文创' },
]

export const LEGACY_CATEGORY_LABELS = {
  art: '艺术创作',
  culture: '历史文化',
  heritage: '名胜古迹',
  landscape: '地理风貌',
  folk: '民俗风情',
  food: '美食文化',
  modern: '现代发展',
}

export const WORK_STYLES = [
  '水墨工笔',
  '实景纪实',
  '版画纹样',
  '现代国潮',
  '青绿山水',
  '剪纸拼贴',
]

export const JIANGSU_CITIES = [
  '南京', '苏州', '无锡', '徐州', '常州', '南通', '连云港',
  '淮安', '盐城', '扬州', '镇江', '泰州', '宿迁',
]

export const HERITAGE_ELEMENT_PRESETS = [
  '南京云锦',
  '苏绣',
  '宜兴紫砂',
  '徐州汉画像石',
  '常州留青竹刻',
  '南通蓝印花布',
  '扬州漆器',
  '镇江香醋',
  '昆曲',
  '大运河',
  '秦淮灯彩',
  '惠山泥人',
]

export const RECOMMENDED_WORK_TAGS = [
  '江苏文创',
  '非遗传承',
  '江南水乡',
  '古典园林',
  '大运河',
  '传统纹样',
  '城市记忆',
  '国潮插画',
  '手工技艺',
  '饮食风物',
]

export const AI_QUICK_PROMPTS = [
  {
    city: 'nanjing',
    item: 'nanjing-cloud-brocade',
    label: '南京 · 云锦纹样',
    prompt: '以南京云锦妆花织金纹样为灵感，设计一幅新中式平面文创插画，宣纸暖白底色配胭脂红、石青与淡金勾线。',
  },
  {
    city: 'suzhou',
    item: 'suzhou-humble-garden',
    label: '苏州 · 园林烟雨',
    prompt: '描绘苏州拙政园花窗与池畔残荷的烟雨画面，低饱和青绿水墨工笔设色，留白雅致。',
  },
  {
    city: 'wuxi',
    item: 'wuxi-zisha',
    label: '无锡 · 紫砂茶席',
    prompt: '以宜兴紫砂壶与太湖清茶为主题，创作静物风物插画，细腻线描与温润矿物设色。',
  },
  {
    city: 'xuzhou',
    item: 'xuzhou-han-stone',
    label: '徐州 · 汉风石刻',
    prompt: '提取徐州汉画像石的车马出行与云气纹构图，融入现代版画质感，朱砂与墨褐双色印制风格。',
  },
  {
    city: 'nantong',
    item: 'nantong-indigo',
    label: '南通 · 蓝印花布',
    prompt: '以南通蓝印花布的镂空防染花版工艺为灵感，创作对称花鸟纹样文创方巾图案，靛蓝配米白底布。',
  },
  {
    city: 'yangzhou',
    item: 'yangzhou-lacquer',
    label: '扬州 · 漆器花鸟',
    prompt: '借鉴扬州点螺漆器与剪纸线条，创作广陵运河夜月与琼花主题插画，雅致沉静。',
  },
]

export function workCategoryLabel(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  return LEGACY_CATEGORY_LABELS[raw] || raw
}

export function isAiGeneratedWork(work) {
  if (!work) return false
  return Boolean(work.aiGenerated || (work.prompt && String(work.prompt).trim()))
}

export function isWorkPublic(work) {
  return work?.isPublic === true || work?.isPublic === 1 || work?.is_public === 1
}

export function normalizeWorkTags(raw) {
  let list = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw)
    } catch {
      list = raw.split(/[,，\s]+/)
    }
  }
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  for (const item of list) {
    const clean = String(item || '').trim().replace(/^#+/, '').slice(0, 30)
    if (!clean || seen.has(clean)) continue
    seen.add(clean)
    out.push(clean)
    if (out.length >= 5) break
  }
  return out
}

export function workTimestamp(work) {
  const raw = work?.createdAt || work?.createTime || work?.created_at || ''
  const ms = Date.parse(raw)
  return Number.isFinite(ms) ? ms : 0
}

export function formatWorkDate(raw) {
  if (!raw) return ''
  const ms = typeof raw === 'number' ? raw : Date.parse(raw)
  if (!Number.isFinite(ms)) return ''
  return new Date(ms).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

export function formatFileSize(bytes) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value < 0) return ''
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / (1024 * 1024)).toFixed(2)} MB`
}

export function buildInspirationPrompt(work) {
  const parts = []
  if (work?.culturalElement) parts.push(`围绕「${work.culturalElement}」文化元素`)
  if (work?.title) parts.push(`参考《${work.title}》的意境`)
  if (work?.style) parts.push(`采用${work.style}视觉风格`)
  if (work?.description) parts.push(`延续其创作思路：${String(work.description).slice(0, 120)}`)
  if (!parts.length) return '结合江苏传统工艺与城市风物，创作一幅新中式纸本设色插画。'
  return `请${parts.join('，')}，创作一幅全新的江苏文创视觉作品。`
}

export async function copyTextToClipboard(text) {
  const value = String(text || '')
  if (!value) return false
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      // Fall back to legacy selection copy below.
    }
  }
  try {
    const area = document.createElement('textarea')
    area.value = value
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}
