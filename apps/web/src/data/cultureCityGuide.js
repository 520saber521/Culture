import { cities } from './atlas/content'

const suzhou = cities.find(city => city.id === 'suzhou')

// Curated reading entries supplement an empty city section without adding
// synthetic records to the public API or its published totals.
export const suzhouGuide = [
  {
    slug: 'humble-garden',
    featureType: 'attraction',
    source: {
      title: '苏州市人民政府 · 拙政园赏园',
      url: 'https://www.suzhou.gov.cn/szsrmzf/mszx/202606/face4650ec2245ce818aecc53eb4aaaa.shtml',
    },
  },
  {
    slug: 'lingering-garden',
    featureType: 'attraction',
  },
  {
    slug: 'water-lanes',
    featureType: 'activity',
    name: '沿平江河漫步',
    source: {
      title: '苏州市水务局 · 平江路',
      url: 'https://water.suzhou.gov.cn/slj/gsq/202512/f62cb034b64749a780f78ca7a50f824a.shtml',
    },
  },
].map(({ slug, featureType, name, source }) => {
  const entry = suzhou.items.find(item => item.id === `suzhou-${slug}`)
  return {
    id: entry.id,
    city: suzhou.name,
    featureType,
    name: name || entry.title,
    description: entry.body[0],
    highlights: entry.observations,
    sources: source ? [source] : entry.sources,
  }
})

suzhouGuide.push({
  id: 'suzhou-noodles',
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
