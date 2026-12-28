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
      id: `asset:${slot}`, isAsset: true, isPublic: true, atlasItemId: entryId,
      imageUrl: (import.meta.env?.BASE_URL || '/') + asset.src.slice(1),
      title: entry ? `${entry.title} · ${asset.caption || (parts.at(-1) === 'detail' ? '细读' : '图览')}` : '江苏水乡 · 主题插画',
      description: asset.alt,
      author: asset.credit || '江苏文创',
      category,
      tags: [city?.name, ...(entry?.themes || []).map(id => themes.find(t => t.id === id)?.name), illustrated ? '示意插画' : null].filter(Boolean),
      allowDownload: Boolean(asset.licenseUrl),
      _priority: /策展视觉|主题插画/.test(asset.credit || '') ? 3
        : asset.licenseUrl ? 2
        : /未提供开放许可/.test(asset.license || '') ? 0 : 1,
    }
  })
  .sort((a, b) => (b._priority - a._priority) || (b.acquiredAt || '').localeCompare(a.acquiredAt || ''))

export const assets = { atlas, culture, homeFilms, requests, gallery: galleryAssets }

// Named API records and the atlas share the same verified image metadata.
const catalogueSlots = {
  '昆曲': 'suzhou-kunqu',
  '苏绣': 'suzhou-embroidery',
  '苏州评弹': 'suzhou-pingtan',
  '南京云锦': 'nanjing-cloud-brocade',
  '南京云锦织造技艺': 'nanjing-cloud-brocade',
  '南京云锦木机妆花手工织造技艺': 'nanjing-cloud-brocade',
  '南京金箔锻制技艺': 'nanjing-gold-leaf',
  '秦淮灯彩': 'nanjing-lantern',
  '宜兴紫砂陶制作技艺': 'wuxi-zisha',
  '宜兴紫砂陶艺': 'wuxi-zisha',
  '惠山泥人': 'wuxi-clay-figures',
  '惠山泥人彩塑': 'wuxi-clay-figures',
  '扬州雕版印刷': 'yangzhou-printing',
  '扬州雕版印刷技艺': 'yangzhou-printing',
  '扬州漆器': 'yangzhou-lacquer',
  '扬州漆器髹饰技艺': 'yangzhou-lacquer',
  '扬州剪纸': 'yangzhou-paper-cut',
  '南通蓝印花布': 'nantong-indigo',
  '南通蓝印花布印染技艺': 'nantong-indigo',
  '南通板鹞风筝制作技艺': 'nantong-kite',
  '常州留青竹刻': 'changzhou-bamboo',
  '常州梳篦': 'changzhou-combs',
  '常州乱针绣': 'changzhou-embroidery',
  '淮海戏': 'huaian-huaihai',
  '博里农民画': 'huaian-boli',
  '海州五大宫调': 'lianyungang-gongdiao',
  '东台发绣': 'yancheng-hair-embroidery',
  '淮剧': 'yancheng-huaiju',
  '盐城淮剧': 'yancheng-huaiju',
  '梅派京剧艺术': 'taizhou-mei-opera',
  '梅派京剧艺术在泰州': 'taizhou-mei-opera',
  '泰州评话': 'taizhou-storytelling',
  '溱潼会船': 'taizhou-boat-festival',
  '徐州汉画像石雕刻': 'xuzhou-han-stone',
  '徐州香包': 'xuzhou-sachet',
  '柳琴戏': 'xuzhou-liuqin',
  '焦山碑林与传拓技艺': 'zhenjiang-jiaoshan',
  '镇江恒顺香醋酿制技艺': 'zhenjiang-vinegar-craft',
  '季札': 'changzhou-ji-zha',
  '项羽': 'suqian-xiangyu',
  '韩信': 'huaian-han-xin',
  '顾恺之': 'wuxi-gu-kaizhi',
  '祖冲之': 'nanjing-zu-chongzhi',
  '鉴真': 'yangzhou-jianzhen',
  '张旭': 'suzhou-zhang-xu',
  '范仲淹': 'suzhou-fan-zhongyan',
  '苏轼': 'xuzhou-pengcheng',
  '辛弃疾': 'zhenjiang-xin-qiji',
  '唐寅': 'suzhou-tangyin',
  '吴承恩': 'huaian-wu-author',
  '郑板桥': 'taizhou-banqiao',
  '曹雪芹': 'nanjing-caoxueqin',
  '张謇': 'nantong-zhang-jian',
  '梅兰芳': 'taizhou-mei-lanfang',
  '朱自清': 'yangzhou-zhuziqing',
  '刘邦': 'xuzhou-liubang',
  '陆机': 'suzhou-luji',
  '张若虚': 'yangzhou-zhangruoxu',
  '沈括': 'zhenjiang-shenkuo',
  '文徵明': 'suzhou-wenzhengming',
  '徐霞客': 'wuxi-xuxiake',
  '顾炎武': 'suzhou-guyanwu',
  '华罗庚': 'changzhou-hualuogeng',
  '桃花坞木版年画': 'suzhou-taohuawu',
  '苏州桃花坞木版年画': 'suzhou-taohuawu',
  '如皋盆景（如派盆景）技艺': 'nantong-rugao-bonsai',
  '如皋如派盆景艺术': 'nantong-rugao-bonsai',
  '南京秦淮灯彩艺术': 'nanjing-lantern',
  '徐州柳琴戏': 'xuzhou-liuqin',
  '焦山碑刻与传拓艺术': 'zhenjiang-jiaoshan',
  '南通板鹞风筝哨口艺术': 'nantong-kite',
  '连云港海州剪纸': 'lianyungang-paper-cut',
  '宿迁云渡桃雕艺术': 'suqian-peach-carving',
  '靖江蟹黄汤包制作技艺': 'taizhou-tea',
  '黄桥烧饼制作技艺': 'changzhou-sesame-cake',
  '灌云豆丹制作技艺': 'lianyungang-sea-table',
  '徐州伏羊食俗': 'xuzhou-sha-soup',
  '天目湖砂锅鱼头烹饪技艺': 'changzhou-rice-wine',
  '盐城八大碗制作技艺': 'yancheng-fish-noodles',
  '洋河酒酿造技艺': 'suqian-pastry',
}
export function catalogueMedia(nameOrSlot, variant = 'overview') {
  if (!nameOrSlot) return null
  const slot = catalogueSlots[nameOrSlot] || nameOrSlot
  if (slot === 'yangzhou-lacquer' && variant === 'overview' && atlas['yangzhou-lacquer:detail']) {
    return atlas['yangzhou-lacquer:detail']
  }
  if (slot === 'yangzhou-lacquer' && variant === 'detail' && atlas['yangzhou-lacquer:overview']) {
    return atlas['yangzhou-lacquer:overview']
  }
  if (slot === 'wuxi-zisha' && variant === 'overview' && atlas['wuxi-zisha:supplement']) {
    return {
      ...atlas['wuxi-zisha:supplement'],
      src: '/images/atlas/entries/wuxi-zisha-catalog-cover.webp',
      alt: '宜兴紫砂南瓜形提梁壶，器身浮雕瓜叶藤蔓纹理',
      caption: '紫砂南瓜壶',
      width: 1440,
      height: 960,
    }
  }
  if (slot === 'changzhou-combs' && variant === 'overview' && atlas['changzhou-combs:detail']) {
    return {
      ...atlas['changzhou-combs:detail'],
      src: '/images/atlas/entries/changzhou-combs-catalog-cover.webp',
      alt: '常州传统黄杨木雕花篦箕，密齿整齐、脊背刻有游龙纹样',
      caption: '黄杨雕龙篦箕',
      width: 1196,
      height: 797,
    }
  }
  if (slot === 'wuxi-clay-figures' && variant === 'overview' && atlas['wuxi-clay-figures:detail']) {
    return atlas['wuxi-clay-figures:detail']
  }
  if (slot === 'wuxi-clay-figures' && variant === 'detail' && atlas['wuxi-clay-figures:overview']) {
    return atlas['wuxi-clay-figures:overview']
  }
  if (slot === 'suzhou-pingtan' && variant === 'overview' && atlas['suzhou-pingtan:overview']) {
    return {
      ...atlas['suzhou-pingtan:overview'],
      src: '/images/atlas/entries/suzhou-pingtan-catalog-cover.webp',
      alt: '苏州评弹艺人在传统木格花窗庭院中怀抱琵琶弹唱',
      caption: '姑苏书场琵琶弹唱',
      width: 972,
      height: 648,
    }
  }
  return atlas[`${slot}:${variant}`] || null
}

export function catalogueFigures(item) {
  const slot = item.atlasId || item.name
  const seenSrc = new Set()
  const out = []
  const pushUnique = (media) => {
    if (!media?.src || seenSrc.has(media.src)) return
    seenSrc.add(media.src)
    out.push(media)
  }
  const coverSrc = item.coverImage || catalogueMedia(slot, 'overview')?.src || ''
  if (coverSrc) seenSrc.add(coverSrc)
  for (const kind of ['detail', 'supplement', 'overview']) {
    pushUnique(catalogueMedia(slot, kind))
  }
  if (item.name && item.atlasId && catalogueSlots[item.name] && catalogueSlots[item.name] !== item.atlasId) {
    for (const kind of ['detail', 'supplement', 'overview']) {
      pushUnique(catalogueMedia(item.name, kind))
    }
  }
  if (Array.isArray(item.images)) {
    for (const src of item.images) {
      if (typeof src === 'string' && src && !seenSrc.has(src)) {
        seenSrc.add(src)
        out.push({ src, alt: item.name + '的补充图像' })
      }
    }
  }
  return out
}

export function celebrityGallery(item) {
  if (!item) return []
  const seenSrc = new Set()
  const out = []
  const coverSrc = item.avatar || (catalogueMedia(item.name) || catalogueMedia(item.atlasId))?.src || ''
  if (coverSrc) seenSrc.add(coverSrc)
  const pushUnique = (media) => {
    if (!media?.src || seenSrc.has(media.src)) return
    seenSrc.add(media.src)
    out.push(media)
  }
  pushUnique(catalogueMedia(item.name, 'detail'))
  pushUnique(catalogueMedia(item.name, 'supplement'))
  if (item.atlasId) {
    pushUnique(catalogueMedia(item.atlasId, 'overview'))
    pushUnique(catalogueMedia(item.atlasId, 'detail'))
    pushUnique(catalogueMedia(item.atlasId, 'supplement'))
  }
  if (out.length < 2 && item.atlasId) {
    const cityPrefix = item.atlasId.split('-')[0] + '-'
    for (const [slot, media] of Object.entries(atlas)) {
      if (out.length >= 2) break
      if (slot.startsWith(cityPrefix) && slot.endsWith(':overview')) pushUnique(media)
    }
  }
  return out.slice(0, 3)
}
