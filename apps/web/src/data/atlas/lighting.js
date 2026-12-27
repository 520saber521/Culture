// Four time-of-day atmospheric lighting presets for the 3D Jiangsu cultural atlas,
// paired with traditional 12-shichen (十二时辰) lookup.

export const SHICHEN = [
  { id: 'zi', name: '子时', alias: '夜半', range: '23:00–01:00', mood: 'night' },
  { id: 'chou', name: '丑时', alias: '鸡鸣', range: '01:00–03:00', mood: 'night' },
  { id: 'yin', name: '寅时', alias: '平旦', range: '03:00–05:00', mood: 'night' },
  { id: 'mao', name: '卯时', alias: '日出', range: '05:00–07:00', mood: 'dawn' },
  { id: 'chen', name: '辰时', alias: '食时', range: '07:00–09:00', mood: 'dawn' },
  { id: 'si', name: '巳时', alias: '隅中', range: '09:00–11:00', mood: 'noon' },
  { id: 'wu', name: '午时', alias: '日中', range: '11:00–13:00', mood: 'noon' },
  { id: 'wei', name: '未时', alias: '日昳', range: '13:00–15:00', mood: 'noon' },
  { id: 'shen', name: '申时', alias: '晡时', range: '15:00–17:00', mood: 'noon' },
  { id: 'you', name: '酉时', alias: '日入', range: '17:00–19:00', mood: 'dusk' },
  { id: 'xu', name: '戌时', alias: '黄昏', range: '19:00–21:00', mood: 'night' },
  { id: 'hai', name: '亥时', alias: '人定', range: '21:00–23:00', mood: 'night' },
]

export function getShichen(date = new Date()) {
  const hour = ((date instanceof Date ? date.getHours() : Number(date)) % 24 + 24) % 24
  const index = Math.floor(((hour + 1) % 24) / 2)
  return SHICHEN[index]
}

export const ATLAS_MOOD_ORDER = ['dawn', 'noon', 'dusk', 'night']

export const ATLAS_MOODS = {
  dawn: {
    id: 'dawn',
    name: '晨雾',
    shichen: '卯辰',
    note: '晓雾初开，水色清冽',
    isDark: false,
    paper: '#e6ece8',
    shoreFill: '#7a9894',
    shoreStroke: '#648582',
    sky: { top: '#f4f9fb', ground: '#b8c8c5', intensity: 1.62 },
    sun: { color: '#fff6e8', intensity: 1.48, position: [255, -185, 490], shadowIntensity: 0.44 },
    land: {
      palette: ['#b2c7bf', '#bacbc3', '#aec4be', '#c0cfc5'],
      side: '#819790',
      island: '#aec4be',
      highlight: '#d0ddd2',
      dimmed: '#c7d0cb',
      edge: '#c5b78c',
      base: '#5d6e69',
      edgeOpacity: 0.44,
    },
    water: {
      river: '#7c9ea2',
      lake: '#89afb0',
      seasonal: '#8ea8a3',
      detail: '#88adaa',
      channel: '#7c9fa2',
      light: '#f0f5ed',
      reflection: 0.088,
      lightDir: [210, 140, 380],
    },
    ocean: {
      shallow: '#95bab9',
      deep: '#518694',
      paper: '#e6ece8',
      skyTint: '#8cb3bf',
      sheenTint: '#d8eae8',
      glintTint: '#f2f9fa',
      reflection: 1.06,
      bloom: 0.1,
    },
    lantern: {
      intensity: 0.0,
      emissive: 0.0,
      bloomBoost: 0.0,
      color: '#ffcf7d',
      halo: '#f4a246',
    },
    flat: {
      ocean: '#8fb4b6',
      land: '#b8ccc4',
      landHighlight: '#cedad0',
      landMuted: '#c5cdc9',
      landStroke: '#7f958e',
    },
  },
  noon: {
    id: 'noon',
    name: '午日',
    shichen: '巳申',
    note: '青绿朗照，山水如画',
    isDark: false,
    paper: '#e9eee6',
    shoreFill: '#829b8b',
    shoreStroke: '#6f8b7b',
    sky: { top: '#fffcf3', ground: '#c1c9bf', intensity: 1.7 },
    sun: { color: '#fff7e9', intensity: 1.75, position: [-230, -265, 640], shadowIntensity: 0.6 },
    land: {
      palette: ['#b6c7b2', '#becab5', '#b2c4b4', '#c4cdb7'],
      side: '#8b9d89',
      island: '#b2c4b4',
      highlight: '#ced5b9',
      dimmed: '#ced1c5',
      edge: '#c9ad75',
      base: '#646650',
      edgeOpacity: 0.48,
    },
    water: {
      river: '#789994',
      lake: '#86a6a0',
      seasonal: '#8b9e91',
      detail: '#86a6a0',
      channel: '#789994',
      light: '#e5e8d3',
      reflection: 0.065,
      lightDir: [-240, 120, 400],
    },
    ocean: {
      shallow: '#8eb2ae',
      deep: '#467c88',
      paper: '#e8ede5',
      skyTint: '#73a1ad',
      sheenTint: '#a3c7c2',
      glintTint: '#e0f5ff',
      reflection: 1.0,
      bloom: 0.08,
    },
    lantern: {
      intensity: 0.0,
      emissive: 0.0,
      bloomBoost: 0.0,
      color: '#ffcf7d',
      halo: '#f4a246',
    },
    flat: {
      ocean: '#88aeb1',
      land: '#bdcbb9',
      landHighlight: '#b2bea4',
      landMuted: '#c1c4b6',
      landStroke: '#879685',
    },
  },
  dusk: {
    id: 'dusk',
    name: '暮霭',
    shichen: '酉戌',
    note: '晚霞熔金，檐灯初上',
    isDark: false,
    paper: '#e7ddd0',
    shoreFill: '#9a846c',
    shoreStroke: '#846e5a',
    sky: { top: '#ffdfc1', ground: '#a08c7d', intensity: 1.46 },
    sun: { color: '#ffba74', intensity: 1.88, position: [-365, -165, 345], shadowIntensity: 0.66 },
    land: {
      palette: ['#bda88c', '#c3af93', '#b7a48c', '#c9b698'],
      side: '#89745d',
      island: '#b7a48c',
      highlight: '#dac7a2',
      dimmed: '#c2b6a4',
      edge: '#d79b55',
      base: '#594637',
      edgeOpacity: 0.56,
    },
    water: {
      river: '#677c82',
      lake: '#70878c',
      seasonal: '#85887d',
      detail: '#70868a',
      channel: '#6a7e82',
      light: '#ffcb8a',
      reflection: 0.145,
      lightDir: [-320, 95, 290],
    },
    ocean: {
      shallow: '#8c9697',
      deep: '#3d5b6e',
      paper: '#e7ddd0',
      skyTint: '#c88f70',
      sheenTint: '#f5b87a',
      glintTint: '#ffe3bd',
      reflection: 1.15,
      bloom: 0.15,
    },
    lantern: {
      intensity: 0.45,
      emissive: 0.12,
      bloomBoost: 0.06,
      color: '#ffd07a',
      halo: '#f29538',
    },
    flat: {
      ocean: '#6b7f88',
      land: '#c2ae92',
      landHighlight: '#d7c39f',
      landMuted: '#bdb3a4',
      landStroke: '#8d7a64',
    },
  },
  night: {
    id: 'night',
    name: '夜泊',
    shichen: '亥寅',
    note: '深青夜水，十三城灯火',
    isDark: true,
    paper: '#15232b',
    shoreFill: '#24414b',
    shoreStroke: '#385d68',
    sky: { top: '#5a8096', ground: '#101d24', intensity: 0.88 },
    sun: { color: '#a8cbe0', intensity: 0.82, position: [215, -245, 560], shadowIntensity: 0.52 },
    land: {
      palette: ['#243c43', '#294349', '#21383f', '#2d474d'],
      side: '#172930',
      island: '#223a41',
      highlight: '#395f63',
      dimmed: '#1a2b32',
      edge: '#b49862',
      base: '#0b1419',
      edgeOpacity: 0.62,
    },
    water: {
      river: '#10313d',
      lake: '#143a47',
      seasonal: '#1b353c',
      detail: '#133744',
      channel: '#255666',
      light: '#9bc6d8',
      reflection: 0.16,
      lightDir: [190, 130, 420],
    },
    ocean: {
      shallow: '#174351',
      deep: '#0b222d',
      paper: '#15232b',
      skyTint: '#214559',
      sheenTint: '#7eb2c7',
      glintTint: '#cce9f5',
      reflection: 0.96,
      bloom: 0.24,
    },
    lantern: {
      intensity: 1.0,
      emissive: 0.34,
      bloomBoost: 0.16,
      color: '#ffdc91',
      halo: '#f6a23c',
    },
    flat: {
      ocean: '#123340',
      land: '#253f46',
      landHighlight: '#385e62',
      landMuted: '#1c2f36',
      landStroke: '#486870',
    },
  },
}

// Cities with notable riverside / waterfront night lanterns (秦淮灯彩、清名桥河灯等)
// receive gentle extra floating river-lantern points beside their landmark.
export const WATERFRONT_LANTERN_CITIES = new Set([
  'nanjing', 'suzhou', 'wuxi', 'yangzhou', 'zhenjiang', 'taizhou', 'huaian',
])

export function resolveMood(id) {
  return ATLAS_MOODS[id] || ATLAS_MOODS.noon
}

export function isValidMood(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(ATLAS_MOODS, id)
}

const MOOD_STORAGE_KEY = 'jiangsu-atlas-mood-v1'

export function loadSavedMood(storage) {
  try {
    const saved = storage?.getItem?.(MOOD_STORAGE_KEY)
    return isValidMood(saved) ? saved : null
  } catch {
    return null
  }
}

export function saveMood(storage, id) {
  if (!isValidMood(id)) return
  try {
    storage?.setItem?.(MOOD_STORAGE_KEY, id)
  } catch { /* ignore private browsing storage errors */ }
}
