import { AppError } from './lib.js'

// Keep the standalone API deployable without the web bundle.
// The atlas test checks this allowlist against all published IDs.
const entries = {
  nanjing: 'cloud-brocade gold-leaf city-memory qinhuai city-wall confucius lantern salt-duck',
  suzhou: 'embroidery kunqu pingtan water-lanes humble-garden lingering-garden tea pastry',
  wuxi: 'clay-figures zisha canal-life academy jichang qingming-bridge spare-ribs tea-huishan',
  xuzhou: 'sachet liuqin han-stone pengcheng guishan shizishan ground-pot sha-soup',
  changzhou: 'bamboo combs embroidery canal tianning qingguo sesame-cake rice-wine',
  nantong: 'indigo kite zhangjian textile-history museum water-garden seafood festival-kites',
  lianyungang: 'gongdiao paper-cut journey-west harbor-memory kongwang haizhou sea-table crystal',
  huaian: 'huaihai boli grain-transport wu-chengen prefecture hexia huaiyang tea-pastry',
  yancheng: 'huaiju hair-embroidery sea-salt fan-dike xixi ancestral-halls fish-noodles fishing-songs',
  yangzhou: 'paper-cut lacquer canal-city poetry ge-garden he-garden morning-tea fried-rice',
  zhenjiang: 'vinegar-craft clay-whistle ferry poetry xijindu jiaoshan pot-noodles yao-meat',
  taizhou: 'mei-opera storytelling banqiao water-town qiao-garden wanghai tea boat-festival',
  suqian: 'liuqin peach-carving xiangyu canal palace zaohe temple-fair pastry',
}
export const passportKeys = new Set(Object.entries(entries).flatMap(([city, ids]) => [
  `visit:${city}`, `create:${city}`, ...ids.split(' ').map(id => `read:${city}-${id}`),
]))

export function validateMarks(body) {
  const marks = body?.marks
  if (!marks || typeof marks !== 'object' || Array.isArray(marks)) throw new AppError(400, '护照记录格式有误')
  const now = Date.now()
  const clean = {}
  for (const [key, at] of Object.entries(marks)) {
    if (!passportKeys.has(key) || !Number.isSafeInteger(at) || at <= 0) throw new AppError(400, '护照记录无效')
    clean[key] = Math.min(now, at)
  }
  return clean
}
