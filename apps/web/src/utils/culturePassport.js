// Jiangsu 13-City Digital Cultural Passport persistence and stamp definitions.
import { cities } from '../data/atlas/content.js'

export const cityStamps = [
  { cityId: 'nanjing', name: '南京', seal: '金陵\n锦绣', motto: '山水城林，经纬云锦', color: '#9E313C', pavilionPath: '/culture?city=南京' },
  { cityId: 'suzhou', name: '苏州', seal: '姑苏\n园影', motto: '一园一曲，一针一线', color: '#3E6B5C', pavilionPath: '/culture?city=苏州' },
  { cityId: 'wuxi', name: '无锡', seal: '太湖\n陶韵', motto: '太湖清气，泥火匠心', color: '#8A523B', pavilionPath: '/culture?city=无锡' },
  { cityId: 'xuzhou', name: '徐州', seal: '彭城\n汉风', motto: '汉风入石，乡音入心', color: '#7A4632', pavilionPath: '/culture?city=徐州' },
  { cityId: 'changzhou', name: '常州', seal: '龙城\n留青', motto: '竹上留青，运河留声', color: '#586A42', pavilionPath: '/culture?city=常州' },
  { cityId: 'nantong', name: '南通', seal: '江海\n蓝印', motto: '江海有声，蓝白有纹', color: '#385778', pavilionPath: '/culture?city=南通' },
  { cityId: 'lianyungang', name: '连云港', seal: '海州\n山海', motto: '山海之间，古调悠长', color: '#456D7D', pavilionPath: '/culture?city=连云港' },
  { cityId: 'huaian', name: '淮安', seal: '运河\n漕韵', motto: '因运河而盛，以滋味相知', color: '#7B5E3B', pavilionPath: '/culture?city=淮安' },
  { cityId: 'yancheng', name: '盐城', seal: '黄海\n盐风', motto: '海盐成城，湿地生息', color: '#567058', pavilionPath: '/culture?city=盐城' },
  { cityId: 'yangzhou', name: '扬州', seal: '广陵\n烟水', motto: '烟花三月，慢工广陵', color: '#8E5A40', pavilionPath: '/culture?city=扬州' },
  { cityId: 'zhenjiang', name: '镇江', seal: '京口\n古渡', motto: '江山胜迹，千年古渡', color: '#4E655B', pavilionPath: '/culture?city=镇江' },
  { cityId: 'taizhou', name: '泰州', seal: '凤城\n梅韵', motto: '水城慢生活，一城梨园韵', color: '#8B4A53', pavilionPath: '/culture?city=泰州' },
  { cityId: 'suqian', name: '宿迁', seal: '项王\n楚风', motto: '运河流转，楚风悠然', color: '#647048', pavilionPath: '/culture?city=宿迁' },
]

const known = new Set(cities.flatMap(city => [
  'visit:' + city.id, 'create:' + city.id, ...city.items.map(item => 'read:' + item.id),
]))

export function mergeMarks(...sources) {
  const result = {}
  for (const source of sources) {
    if (!source || typeof source !== 'object') continue
    for (const [key, at] of Object.entries(source)) {
      if (known.has(key) && Number.isSafeInteger(at) && at > 0 && at <= 8.64e15) result[key] = Math.min(result[key] ?? at, at)
    }
  }
  return result
}

export function legacyMarks(state) {
  const marks = {}
  for (const [id, at] of Object.entries(state?.visitedCities || {})) marks['visit:' + id] = at
  for (const [id, at] of Object.entries(state?.checkedIn || {})) marks['visit:' + id] ??= at
  for (const [id, item] of Object.entries(state?.readItems || {})) marks['read:' + id] = item?.at
  for (const [id, count] of Object.entries(state?.creations || {})) {
    if (count > 0) marks['create:' + id] = marks['visit:' + id] || state.updatedAt
  }
  return mergeMarks(marks)
}

export function computePassportSummary(marks) {
  const cityCards = cityStamps.map(stamp => {
    const id = stamp.cityId
    const city = cities.find(c => c.id === id)
    const readIds = city.items.filter(item => marks['read:' + item.id]).map(item => item.id)
    const created = Boolean(marks['create:' + id])
    const times = [marks['visit:' + id], marks['create:' + id], ...readIds.map(key => marks['read:' + key])].filter(Boolean)
    return {
      ...stamp, city, readIds, created, readCount: readIds.length, totalItems: city.items.length,
      stamped: times.length > 0, stampDate: times.length ? Math.min(...times) : null,
      completed: created || readIds.length >= 2,
    }
  })
  const stampedCount = cityCards.filter(c => c.stamped).length
  let rank = '江南初行者'
  if (stampedCount === cityCards.length) rank = '十三城文化典藏家'
  else if (stampedCount >= 9) rank = '江淮文脉行者'
  else if (stampedCount >= 5) rank = '吴韵风物探访人'
  else if (stampedCount >= 2) rank = '运河寻印客'
  return {
    cityCards, stampedCount, rank,
    completedCount: cityCards.filter(c => c.completed).length,
    totalCities: cityCards.length,
    totalReads: cityCards.reduce((sum, c) => sum + c.readCount, 0),
    totalItems: cityCards.reduce((sum, c) => sum + c.totalItems, 0),
  }
}
