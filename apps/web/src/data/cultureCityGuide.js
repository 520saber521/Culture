import { cities } from './atlas/content.js'
import atlasMedia from './atlas/mediaAssets.json' with { type: 'json' }
import { cityExtraNorth, cityRichIntrosNorth } from './cultureCityExtraNorth.js'
import { cityExtraSouth, cityRichIntrosSouth } from './cultureCityExtraSouth.js'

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

const seasonByItem = {
  'nanjing-lantern': '新春至元宵灯会季最盛，平日亦可访秦淮灯彩工坊',
  'nanjing-salt-duck': '四季皆宜，中秋前后桂花盛开时的“桂花鸭”风味最佳',
  'suzhou-humble-garden': '春赏杜鹃海棠、夏观荷塘、秋品红枫、冬听雪檐，四季皆妙',
  'suzhou-tea': '清明至谷雨新茶采制季香气最清鲜',
  'wuxi-jichang': '春听八音涧泉声、秋赏古樟红枫尤为动人',
  'nantong-festival-kites': '清明前后东风和煦，正宜踏青放鹞听哨',
  'yangzhou-ge-garden': '四季假山呼应四时风物，春雨竹影与秋山红叶最受青睐',
  'yangzhou-morning-tea': '清晨七时至九时茶社氛围最地道，四季皆宜',
  'taizhou-water-town': '春季三四月千垛油菜花海金黄漫野，秋季红杉水巷静谧如画',
  'taizhou-boat-festival': '每年清明节前后溱湖会船盛典最为壮观',
  'suqian-temple-fair': '农历正月初八至初十皂河龙王庙会最热闹',
  'lianyungang-sea-table': '春季海蛎肥美、秋季梭子蟹膏满、冬日沙光鱼汤鲜浓',
}

const tasteByItem = {
  'nanjing-salt-duck': '皮白肉嫩、肥而不腻、咸鲜爽利，透出八角桂花老卤清香。',
  'suzhou-pastry': '松软细腻、清甜不腻，随四季时令流转大方糕、青团、重阳糕与猪油年糕。',
  'suzhou-tea': '汤色碧绿清澈、花果香气幽雅持久，入口鲜爽甘醇、回甘绵长。',
  'wuxi-spare-ribs': '色泽酱红油亮、酥烂脱骨，咸鲜带浓润江南甜香，肉汁拌饭一绝。',
  'wuxi-tea-huishan': '以天下第二泉清冽泉水烹茗，茶汤鲜活甘爽、清香沁脾。',
  'xuzhou-ground-pot': '柴火慢焖鸡块咸鲜微辣、肉汁浓郁，锅边死面贴饼半焦半润最吸味。',
  'xuzhou-sha-soup': '麦仁鸡丝大骨久熬而成，微稠鲜滑、胡椒暖辛提香，配煎包油条极佳。',
  'changzhou-sesame-cake': '表层焦黄满布芝麻、咬下咔嚓松脆，葱油咸香与白糖甜润各具风味。',
  'changzhou-rice-wine': '糯米老酵自然酿出清甜酒香，温饮润喉、煮桂花小圆子尤为暖心。',
  'nantong-seafood': '咸淡水交汇滋养出饱满鲜甜的黄海小海鲜，白灼清蒸最显原汁本味。',
  'lianyungang-sea-table': '梭子蟹膏满肉甜、海蛎肥嫩多汁、蒜蓉烤贝焦香鲜美，充满黄海豪气。',
  'huaian-huaiyang': '软兜长鱼滑嫩鲜香、葱姜胡椒提味恰到好处，尽展淮扬刀工与火候。',
  'huaian-tea-pastry': '茶馓纤细金黄、入口咔嚓松酥化渣，配清茶甜润解腻。',
  'yancheng-fish-noodles': '野生鲫鱼鳝骨熬出雪白浓郁高汤，碱水细面柔滑挂汁、鲜暖入胃。',
  'yangzhou-morning-tea': '烫干丝清鲜、三丁包丰润、翡翠烧卖清雅，佐绿杨春或魁龙珠茶解腻。',
  'yangzhou-fried-rice': '米粒金黄分明、蛋香四溢，火腿虾仁冬笋丁粒清爽鲜香而不油腻。',
  'zhenjiang-pot-noodles': '老卤酱油骨汤醇厚鲜美，手擀跳面柔韧弹牙，浇头现炒滚烫浓香。',
  'zhenjiang-yao-meat': '皮白肉红如水晶凝脂，肥肉晶莹不腻、瘦肉酥香紧实，蘸香醋姜丝绝配。',
  'zhenjiang-vinegar-craft': '色浓味醇、酸而不涩、香而微甜，久存愈香，点菜蘸食皆能画龙点睛。',
  'taizhou-tea': '一碗浓白鱼汤面配麻油烫干丝与蟹黄包，清爽温润、开启水城慢早晨。',
  'suqian-pastry': '乾隆贡酥与水乡传统茶点酥松香甜、层次细密，保留运河古镇老滋味。',
}

export const cityRichIntros = {
  ...cityRichIntrosSouth,
  ...cityRichIntrosNorth,
}

const extraByCity = {
  ...cityExtraSouth,
  ...cityExtraNorth,
}

function classifyItem(item) {
  if (attractionIds.has(item.id)) return 'attraction'
  if (foodIds.has(item.id)) return 'food'
  return 'activity'
}

function inferSeason(item, featureType) {
  if (seasonByItem[item.id]) return seasonByItem[item.id]
  if (featureType === 'food') return '四季皆宜，结合本地早茶或时令市集品尝尤佳'
  if (item.themes?.includes('canal')) return '春秋清晨或暮色亮灯时分沿河漫步最佳'
  if (item.themes?.includes('architecture')) return '四季皆宜，清晨或雨后游赏园林古建光影最佳'
  return '四季皆宜，结合地方博物馆展陈与节庆演出体验更佳'
}

function inferTips(item, featureType) {
  if (featureType === 'food') {
    return `品尝「${item.title}」时，建议留意：${item.observations.join('；')}。可搭配本地老字号早茶或街巷食肆一同体验。`
  }
  if (featureType === 'attraction') {
    return `实地探访「${item.title}」建议预留 1.5—2 小时慢行细看，重点关注：${item.observations.join('；')}。`
  }
  return `走近「${item.title}」可结合当地非遗展馆、老街工坊或现场展演细读，建议观察：${item.observations.join('；')}。`
}

function buildCityGuide(city) {
  const mapped = city.items.map(entry => {
    const featureType = classifyItem(entry)
    const paragraphs = entry.body.filter(p => !p.startsWith('细读这项文化，可以从三个角度开始'))
    return {
      id: entry.id,
      atlasId: entry.id,
      city: city.name,
      featureType,
      name: suzhouNameOverrides[entry.id] || entry.title,
      description: paragraphs[0] || entry.body[0],
      paragraphs,
      history: paragraphs[1] || '',
      taste: tasteByItem[entry.id] || '',
      highlights: entry.observations,
      season: inferSeason(entry, featureType),
      tips: inferTips(entry, featureType),
      sources: suzhouExtraSources[entry.id] ? [suzhouExtraSources[entry.id], ...entry.sources] : entry.sources,
    }
  }).sort((a, b) => Number(Boolean(atlasMedia[`${b.atlasId}:overview`]?.src)) - Number(Boolean(atlasMedia[`${a.atlasId}:overview`]?.src)))

  if (city.id === 'suzhou') {
    mapped.unshift({
      id: 'suzhou-noodles',
      atlasId: 'suzhou-noodles',
      city: '苏州',
      featureType: 'food',
      name: '苏式汤面',
      description: '一碗地道的苏式汤面，讲究“汤清如镜、面细如丝、浇头百变”。从清晨五点半熬起的高汤，到在碗中理成整齐波纹的“鲫鱼背”细面，再到随四季时令流转的焖肉、爆鳝、三虾与枫镇大肉，浓缩了苏州人最细腻的日常仪式感。',
      paragraphs: [
        '一碗地道的苏式汤面，讲究“汤清如镜、面细如丝、浇头百变”。从清晨五点半熬起的高汤，到在碗中理成整齐波纹的“鲫鱼背”细面，再到随四季时令流转的焖肉、爆鳝、三虾与枫镇大肉，浓缩了苏州人最细腻的日常仪式感。',
        '苏式汤面在清代乾隆以后于姑苏城内蔚然成风，百年面馆林立观前、阊门与山塘街巷，并分化出醇厚酱香的“红汤”与清冽鲜甜的“白汤”两大流派。面馆伙计喊出的“紧汤”“宽汤”“重青”“过桥”等老行话，至今仍是老苏州心照不宣的饮食密码。',
        '一碗好面的灵魂全在吊汤与捞面功夫：猪骨、蹄髈、鳝骨与鸡鸭骨架经文火慢炖数小时，撇清浮油至澄澈透亮；煮好的碱水细面用竹笊篱在空中轻抖一翻，落碗后宛如鲫鱼背脊般整齐微拱，既不坨成一团，又能让每一根面条均匀挂住鲜汤。',
        '最令人流连的是“不时不食”的时令浇头：初夏有鲜嫩肥美的三虾面与酒酿香溢的枫镇大肉面，秋冬则有滋补暖胃的爆鱼、焖肉与虾仁蟹粉。清晨走进老面馆赶一碗“头汤面”，便是品味姑苏生活最惬意的打开方式。',
      ],
      history: '清代乾隆以来，苏式汤面随姑苏茶馆食肆兴盛而日趋精细，形成了红汤、白汤并举，配合数十种现炒与卤制浇头的江南面食体系，至今已有两百余年传承。',
      taste: '汤头清鲜醇厚、微带回甘；面条爽滑筋道；浇头浓淡相宜、四季更迭。',
      season: '四季皆宜，初夏三虾面、夏季枫镇大肉面、秋冬焖肉与爆鳝面最负盛名',
      tips: '点单时可按偏好选择“红汤/白汤”“宽汤/紧汤”“硬面/烂面”，现炒浇头推荐“过桥”另碟盛放，既保脆嫩口感又能随时佐面细品。',
      highlights: ['分辨红汤的酱香醇厚与白汤的清冽鲜甜', '观察碗中细面码成整齐的“鲫鱼背”造型', '比较传统卤制焖肉与现炒爆鳝、三虾等时令浇头'],
      sources: [{
        title: '苏州市人民政府 · 寻味苏州',
        url: 'https://www.suzhou.gov.cn/szsrmzf/bmdt/202601/9f33acda31ef4e2e8643b0545079f999.shtml',
      }],
    })
  }

  const extras = extraByCity[city.id] || []
  const seen = new Set(mapped.map(i => i.id))
  for (const extra of extras) {
    if (!seen.has(extra.id)) {
      mapped.push(extra)
      seen.add(extra.id)
    }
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
