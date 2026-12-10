import atlas from './atlas/mediaAssets.json' with { type: 'json' }
import culture from './cultureMediaAssets.json' with { type: 'json' }
import requests from './assets.requests.json' with { type: 'json' }
import { cities, items, themes } from './atlas/content.js'

export const homeFilms = [
  { file: 'Homepagebackgroundvideo1', name: '江苏山水', focus: '50%' },
  { file: 'backgroundvideo3', videoFile: 'backgroundvideo3-web.mp4', name: '古建庭院', focus: '50%' },
  { file: 'backgroundvideo2', name: '戏曲与手艺', focus: '63%' },
  { file: 'backgroundvideo4', videoFile: 'backgroundvideo4-web.mp4', name: '姑苏园林', focus: '55%' },
].map(film => ({
  ...film,
  src: (import.meta.env?.BASE_URL || '/') + (film.videoFile || film.file + '.mp4'),
  poster: (import.meta.env?.BASE_URL || '/') + 'images/home-films/' + film.file + '.webp',
  provenance: film.videoFile ? '项目原视频转为 H.264 / 1080p / 无音轨' : '项目已有本地视频与海报',
}))

export const mediaFallback = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><rect width="640" height="400" fill="#ede8dd"/><text x="320" y="208" text-anchor="middle" font-size="24" fill="#6d6556">图片暂时无法加载</text></svg>'
)

// The gallery reads the same verified local assets as the atlas. Search-only
// requests never become images; reused paths appear only once.
const seen = new Set()
export const galleryAssets = [...Object.entries(atlas), ...Object.entries(culture)]
  .filter(([, asset]) => {
    if (!asset.src?.startsWith('/images/') || seen.has(asset.src)) return false
    seen.add(asset.src)
    return true
  })
  .map(([slot, asset]) => {
    const parts = slot.split(':')
    const entryId = parts[0] === 'culture' ? parts[3] : parts[0]
    const entry = items.find(item => item.id === entryId) || (requests[entryId] ? {
      title: requests[entryId].title, cityId: entryId.split('-')[0], themes: [],
    } : null)
    const city = cities.find(city => city.id === entry?.cityId)
    const illustrated = /插画|AI 绘制/.test(`${asset.alt} ${asset.credit}`)
    const category = asset.galleryCategory || (illustrated ? 'art'
      : /盐水鸭|饮食|美食|面点|早茶/.test(entry?.title || '') ? 'food'
      : entry?.themes.includes('architecture') ? 'heritage'
      : entry?.themes.includes('textile') ? 'art'
      : entry?.themes.includes('folk') ? 'folk' : 'culture')
    return {
      ...asset,
      id: `asset:${slot}`, isAsset: true, isPublic: true,
      imageUrl: (import.meta.env?.BASE_URL || '/') + asset.src.slice(1),
      title: entry ? `${entry.title} · ${asset.caption || (parts.at(-1) === 'detail' ? '细读' : '图览')}` : '江苏水乡 · 主题插画',
      description: asset.alt,
      author: asset.credit || '江苏文创',
      category,
      tags: [city?.name, ...(entry?.themes || []).map(id => themes.find(t => t.id === id)?.name), illustrated ? '示意插画' : null].filter(Boolean),
      allowDownload: Boolean(asset.licenseUrl),
    }
  })
  .sort((a, b) => (b.acquiredAt || '').localeCompare(a.acquiredAt || ''))

export const assets = { atlas, culture, homeFilms, requests, gallery: galleryAssets }

// Named API records and the atlas share the same verified image metadata.
const catalogueSlots = {
  '昆曲': 'suzhou-kunqu',
  '南京云锦织造技艺': 'nanjing-cloud-brocade',
  '南京云锦木机妆花手工织造技艺': 'nanjing-cloud-brocade',
  '扬州雕版印刷': 'yangzhou-printing',
  '吴承恩': 'huaian-wu-chengen',
}
export function catalogueMedia(name, variant = 'overview') {
  return atlas[`${catalogueSlots[name]}:${variant}`] || null
}
