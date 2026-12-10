import { cities } from './atlas/content'
import atlasMedia from './atlas/mediaAssets.json' with { type: 'json' }

const attractionIds = new Set([
  'nanjing-city-wall', 'nanjing-confucius', 'nanjing-city-memory',
  'suzhou-humble-garden', 'suzhou-lingering-garden',
  'wuxi-jichang', 'wuxi-qingming-bridge', 'wuxi-academy',
  'xuzhou-guishan', 'xuzhou-shizishan', 'xuzhou-han-stone',
  'changzhou-tianning', 'changzhou-qingguo',
  'nantong-museum', 'nantong-water-garden',
  'lianyungang-journey-west', 'lianyungang-kongwang', 'lianyungang-haizhou',
  'huaian-prefecture', 'huaian-hexia', 'huaian-wu-chengen',
  'yancheng-xixi', 'yancheng-fan-dike', 'yancheng-ancestral-halls',
  'yangzhou-ge-garden', 'yangzhou-he-garden',
  'zhenjiang-xijindu', 'zhenjiang-jiaoshan', 'zhenjiang-poetry',
  'taizhou-qiao-garden', 'taizhou-wanghai',
  'suqian-palace', 'suqian-zaohe',
])

const foodIds = new Set([
  'nanjing-salt-duck',
  'suzhou-pastry', 'suzhou-tea',
  'wuxi-spare-ribs', 'wuxi-tea-huishan',
  'xuzhou-ground-pot', 'xuzhou-sha-soup',
  'changzhou-sesame-cake', 'changzhou-rice-wine',
  'nantong-seafood',
  'lianyungang-sea-table',
  'huaian-huaiyang', 'huaian-tea-pastry',
  'yancheng-fish-noodles',
  'yangzhou-morning-tea', 'yangzhou-fried-rice',
  'zhenjiang-pot-noodles', 'zhenjiang-yao-meat', 'zhenjiang-vinegar-craft',
  'taizhou-tea',
  'suqian-pastry',
])

const suzhouExtraSources = {
  'suzhou-humble-garden': {
    title: '苏州市人民政府 · 拙政园赏园',
    url: 'https://www.suzhou.gov.cn/szsrmzf/mszx/202606/face4650ec2245ce818aecc53eb4aaaa.shtml',
  },
  'suzhou-water-lanes': {
    title: '苏州市水务局 · 平江路',
    url: 'https://water.suzhou.gov.cn/slj/gsq/202512/f62cb034b64749a780f78ca7a50f824a.shtml',
  },
}

const suzhouNameOverrides = {
  'suzhou-water-lanes': '沿平江河漫步',
}

function classifyItem(item) {
  if (attractionIds.has(item.id)) return 'attraction'
  if (foodIds.has(item.id)) return 'food'
  return 'activity'
}

function buildCityGuide(city) {
  const mapped = city.items.map(entry => ({
    id: entry.id,
    atlasId: entry.id,
    city: city.name,
    featureType: classifyItem(entry),
    name: suzhouNameOverrides[entry.id] || entry.title,
    description: entry.body[0],
    highlights: entry.observations,
    sources: suzhouExtraSources[entry.id] ? [suzhouExtraSources[entry.id], ...entry.sources] : entry.sources,
  })).sort((a, b) => Number(Boolean(atlasMedia[`${b.atlasId}:overview`]?.src)) - Number(Boolean(atlasMedia[`${a.atlasId}:overview`]?.src)))

  if (city.id === 'suzhou') {
    mapped.unshift({
      id: 'suzhou-noodles',
      atlasId: 'suzhou-noodles',
      city: '苏州',
      featureType: 'food',
      name: '苏式汤面',
      description: '一碗苏式汤面，可以从汤底和浇头两处读起。红汤、白汤各有风味，焖肉、卤鸭等浇头也随面馆而异。',
      highlights: ['看汤色的深浅', '分辨汤底与浇头的搭配'],
      sources: [{
        title: '苏州市人民政府 · 寻味苏州',
        url: 'https://www.suzhou.gov.cn/szsrmzf/bmdt/202601/9f33acda31ef4e2e8643b0545079f999.shtml',
      }],
    })
  }
  return mapped
}

export const cityGuidesById = Object.fromEntries(
  cities.map(city => [city.id, buildCityGuide(city)])
)

export const suzhouGuide = cityGuidesById.suzhou

export function cityGuideFor(cityId) {
  return cityGuidesById[cityId] || []
}
