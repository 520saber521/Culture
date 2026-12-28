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
    note: '晓岚天青，薄雾浮水',
    isDark: false,
    paper: '#dde9ec',
    shoreFill: '#6b949a',
    shoreStroke: '#57828a',
    sweepColor: 'rgba(220, 241, 245, 0.52)',
    sky: { top: '#eef9fd', ground: '#a6c2c9', intensity: 1.56 },
    sun: { color: '#fff1db', intensity: 1.42, position: [315, -145, 395], shadowIntensity: 0.42 },
    land: {
      palette: ['#a2bebd', '#abc6c3', '#9cb9ba', '#b2cbc7'],
      side: '#739193',
      island: '#9dbab9',
      highlight: '#c8ddd9',
      dimmed: '#bdcccd',
      edge: '#d2c7a4',
      base: '#546b70',
      edgeOpacity: 0.46,
    },
    water: {
      river: '#7aa4b1',
      riverDeep: '#4c7e90',
      lake: '#86b1bd',
      lakeDeep: '#56899a',
      canal: '#709cab',
      canalDeep: '#47788a',
      seasonal: '#89a5a8',
      detail: '#7ca7b2',
      channel: '#6a96a3',
      channelMajor: '#5d8b99',
      channelMinor: '#83aab5',
      skyTint: '#c8e4ec',
      bankTint: '#5b818c',
      light: '#f5fbfc',
      glintTint: '#ffffff',
      reflection: 0.16,
      lightDir: [260, 145, 340],
    },
    ocean: {
      shallow: '#85b3bc',
      deep: '#43778e',
      paper: '#dde9ec',
      skyTint: '#8ab7c7',
      sheenTint: '#def2f4',
      glintTint: '#f6fcff',
      reflection: 1.12,
      bloom: 0.11,
    },
    lantern: {
      intensity: 0.0,
      emissive: 0.0,
      bloomBoost: 0.0,
      color: '#ffcf7d',
      halo: '#f4a246',
    },
    flat: {
      ocean: '#80adb6',
      land: '#abc4c2',
      landHighlight: '#c6dad7',
      landMuted: '#bccacc',
      landStroke: '#6f8c8f',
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
    sweepColor: 'rgba(242, 246, 232, 0.46)',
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
      river: '#7fa19c',
      riverDeep: '#4d7877',
      lake: '#8baba5',
      lakeDeep: '#598581',
      canal: '#749892',
      canalDeep: '#477370',
      seasonal: '#8da193',
      detail: '#85a59f',
      channel: '#6f928c',
      channelMajor: '#5f847e',
      channelMinor: '#88a7a1',
      skyTint: '#c5dcd7',
      bankTint: '#5e7a70',
      light: '#ecefd9',
      glintTint: '#fafbef',
      reflection: 0.14,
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
    paper: '#e9d6c2',
    shoreFill: '#9d7963',
    shoreStroke: '#85624e',
    sweepColor: 'rgba(246, 178, 114, 0.36)',
    sky: { top: '#ffcea2', ground: '#856860', intensity: 1.38 },
    sun: { color: '#ff9d4c', intensity: 2.04, position: [-415, -155, 255], shadowIntensity: 0.72 },
    land: {
      palette: ['#b89a7a', '#c0a282', '#b09376', '#c6aa88'],
      side: '#816550',
      island: '#b09376',
      highlight: '#dfc396',
      dimmed: '#baa693',
      edge: '#e6a654',
      base: '#52392b',
      edgeOpacity: 0.64,
    },
    water: {
      river: '#647d8a',
      riverDeep: '#355064',
      lake: '#6d8793',
      lakeDeep: '#3d5a6f',
      canal: '#5c7684',
      canalDeep: '#314c5f',
      seasonal: '#7e7e77',
      detail: '#637c88',
      channel: '#607a86',
      channelMajor: '#4f6977',
      channelMinor: '#7a8f96',
      skyTint: '#dfa074',
      bankTint: '#6c5244',
      light: '#ffd080',
      glintTint: '#ffe8b8',
      reflection: 0.28,
      lightDir: [-360, 82, 235],
    },
    ocean: {
      shallow: '#7d8890',
      deep: '#314b63',
      paper: '#e9d6c2',
      skyTint: '#d68863',
      sheenTint: '#ffb970',
      glintTint: '#ffe8c2',
      reflection: 1.22,
      bloom: 0.17,
    },
    lantern: {
      intensity: 0.56,
      emissive: 0.16,
      bloomBoost: 0.08,
      color: '#ffd076',
      halo: '#f49538',
    },
    flat: {
      ocean: '#607482',
      land: '#be9f7f',
      landHighlight: '#dcc194',
      landMuted: '#b7a594',
      landStroke: '#876b54',
    },
  },
  night: {
    id: 'night',
    name: '夜泊',
    shichen: '亥寅',
    note: '花青夜水，十三城灯火',
    isDark: true,
    paper: '#101e27',
    shoreFill: '#1e3a46',
    shoreStroke: '#355c6a',
    sweepColor: 'rgba(18, 52, 70, 0.58)',
    sky: { top: '#5d8da8', ground: '#0b161f', intensity: 0.86 },
    sun: { color: '#a8d2ec', intensity: 0.88, position: [245, -225, 525], shadowIntensity: 0.54 },
    land: {
      palette: ['#1f3943', '#24414b', '#1c343e', '#284650'],
      side: '#13242c',
      island: '#1d3640',
      highlight: '#38636d',
      dimmed: '#16272f',
      edge: '#cda864',
      base: '#081117',
      edgeOpacity: 0.68,
    },
    water: {
      river: '#164558',
      riverDeep: '#071f2c',
      lake: '#1b4e63',
      lakeDeep: '#092534',
      canal: '#144153',
      canalDeep: '#071d29',
      seasonal: '#18343d',
      detail: '#133d4e',
      channel: '#2f6e82',
      channelMajor: '#387e94',
      channelMinor: '#215364',
      skyTint: '#285a73',
      bankTint: '#25444e',
      light: '#b8e2f5',
      glintTint: '#dcf5ff',
      reflection: 0.27,
      lightDir: [215, 135, 410],
    },
    ocean: {
      shallow: '#144659',
      deep: '#081e2c',
      paper: '#101e27',
      skyTint: '#1c465e',
      sheenTint: '#84c2da',
      glintTint: '#daf4ff',
      reflection: 1.0,
      bloom: 0.22,
    },
    lantern: {
      intensity: 1.0,
      emissive: 0.36,
      bloomBoost: 0.16,
      color: '#ffdf95',
      halo: '#f7a43d',
    },
    flat: {
      ocean: '#0e3040',
      land: '#203b45',
      landHighlight: '#37616b',
      landMuted: '#172931',
      landStroke: '#4c7079',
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
