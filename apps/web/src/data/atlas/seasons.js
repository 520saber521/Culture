// Four Jiangsu seasonal ambient themes for the cultural atlas.
// Pairs hand-drawn seasonal atmospheric particles with subtle mineral land undertones.

export const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter']

export const ATLAS_SEASONS = {
  spring: {
    id: 'spring',
    name: '春',
    title: '飞花',
    note: '烟花三月，桃杏飞瓣',
    landTint: '#c8dcc2',
    tintAmount: 0.08,
    nightTintAmount: 0.03,
  },
  summer: {
    id: 'summer',
    name: '夏',
    title: '萤雨',
    note: '昼观烟雨，夜赏流萤',
    landTint: '#8eb397',
    tintAmount: 0.1,
    nightTintAmount: 0.04,
  },
  autumn: {
    id: 'autumn',
    name: '秋',
    title: '落叶',
    note: '栖霞霜枫，金陵银杏',
    landTint: '#d0a36c',
    tintAmount: 0.16,
    nightTintAmount: 0.06,
  },
  winter: {
    id: 'winter',
    name: '冬',
    title: '微雪',
    note: '姑苏微雪，素霜映水',
    landTint: '#cedbe0',
    tintAmount: 0.14,
    nightTintAmount: 0.05,
  },
  none: {
    id: 'none',
    name: '静',
    title: '静景',
    note: '止风收景，静观山水',
    landTint: null,
    tintAmount: 0,
    nightTintAmount: 0,
  },
}

const labelMap = {
  春: 'spring',
  夏: 'summer',
  秋: 'autumn',
  冬: 'winter',
}

export function seasonIdFromLabel(label) {
  return labelMap[label] || 'spring'
}

export function isValidSeason(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(ATLAS_SEASONS, id)
}

export function resolveSeason(id) {
  return ATLAS_SEASONS[id] || ATLAS_SEASONS.none
}
