import { assets as media } from './assets.config.js'
const cultureAssets = media.culture
const atlasAssets = media.atlas

export function cultureMediaKey(item, role = 'cover') {
  if (!item) return 'culture:hero'
  return `culture:${encodeURIComponent(item.city || '')}:${item.featureType}:${encodeURIComponent(item.mediaId ?? item.id)}:${role}`
}

// Covers may use the existing API image or verified atlas overview. Details
// intentionally keep their own slot and never silently reuse the cover.
export function cultureMedia(item, role = 'cover') {
  const key = cultureMediaKey(item, role)
  const configured = cultureAssets[key]
  if (configured) {
    return {
      key,
      src: Object.hasOwn(configured, 'src') ? configured.src : (item && role === 'cover' ? item.imageUrl : null),
      alt: configured.alt || item?.name || '江苏城市风物主题影像',
      credit: configured.credit || '',
      sourceUrl: configured.sourceUrl || '',
      license: configured.license || '',
      licenseUrl: configured.licenseUrl || '',
      fit: configured.fit || 'cover',
      position: configured.position || '50% 50%',
    }
  }
  const atlasSlot = item?.atlasId || item?.mediaId
  const atlasVariant = role === 'detail' ? 'detail' : 'overview'
  const fallback = atlasSlot ? atlasAssets[`${atlasSlot}:${atlasVariant}`] : null
  if (fallback?.src) {
    return {
      key,
      src: fallback.src,
      alt: fallback.alt || item?.name || '江苏城市风物主题影像',
      credit: fallback.credit || '',
      sourceUrl: fallback.sourceUrl || '',
      license: fallback.license || '',
      licenseUrl: fallback.licenseUrl || '',
      fit: fallback.fit || 'cover',
      position: fallback.position || '50% 50%',
    }
  }
  return {
    key,
    src: item && role === 'cover' ? item.imageUrl || null : null,
    alt: item?.name || '江苏城市风物主题影像',
    credit: '',
    sourceUrl: '',
    license: '',
    licenseUrl: '',
  }
}
