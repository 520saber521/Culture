// 24 Solar Terms (二十四节气) seasonal almanac for Jiangsu cultural heritage.
// Uses apparent solar ecliptic longitude (J2000.0) so each term transitions accurately
// for any Gregorian date, and maps every term to a real entry in content.js.

import { cities, items } from './content.js'
import { getShichen, resolveMood } from './lighting.js'

const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0)
const DAY_MS = 86400000
const DEG_TO_RAD = Math.PI / 180

// Apparent geocentric ecliptic longitude of the Sun in degrees [0, 360).
// Accurate to ~0.01° (~15 min) across 1800–2200 without external dependencies.
export function solarLongitude(utcMs) {
  const d = (utcMs - J2000_MS) / DAY_MS
  const g = (357.529 + 0.98560028 * d) * DEG_TO_RAD
  const q = 280.459 + 0.98564736 * d
  const lon = q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)
  return ((lon % 360) + 360) % 360
}

// Ordered from 立春 (315°) through 大寒 (300°).
// Every cityId + itemId references a curated record in apps/web/src/data/atlas/content.js.
export const SOLAR_TERMS = [
  {
    id: 'lichun', name: '立春', season: '春', longitude: 315, approx: '2月3日–5日',
    cityId: 'yangzhou', itemId: 'yangzhou-ge-garden',
    heading: '个园竹影听春信',
    tag: '立春 · 扬州',
    mood: 'dawn',
    poem: ['东风先到竹西路，', '一径青梢报早春。'],
    note: '立春时节个园翠竹初醒，春山石笋藏着扬州人最早的春意。',
    prompt: '以立春时节的扬州个园竹石春山为灵感，晨雾轻笼青竹与太湖石笋，粉墙黛瓦间透出早春暖意，新中式纸本工笔淡彩风格，画面不加文字。',
  },
  {
    id: 'yushui', name: '雨水', season: '春', longitude: 330, approx: '2月18日–20日',
    cityId: 'nanjing', itemId: 'nanjing-lantern',
    heading: '秦淮雨夜赏灯彩',
    tag: '雨水 · 南京',
    mood: 'night',
    poem: ['细雨微润秦淮水，', '十里珠帘映晚灯。'],
    note: '雨水前后正值金陵上元灯市余韵，纸绢花灯在水光雨雾里格外温润。',
    prompt: '以雨水夜泊秦淮赏灯彩为灵感，竹篾纸绢荷花灯与兔子灯悬于临水花窗畔，细雨微澜倒映暖黄灯火，深青夜色配低饱和工笔设色，画面不加文字。',
  },
  {
    id: 'jingzhe', name: '惊蛰', season: '春', longitude: 345, approx: '3月5日–7日',
    cityId: 'nantong', itemId: 'nantong-festival-kites',
    heading: '江海春风放板鹞',
    tag: '惊蛰 · 南通',
    mood: 'noon',
    poem: ['哨音乍起江天阔，', '百丈纸鸢趁春风。'],
    note: '春雷始鸣、江风渐暖，南通板鹞缀满哨口升入云端，自带空中交响。',
    prompt: '以惊蛰南通春日放板鹞为灵感，六角彩绘板鹞风筝缀满葫芦哨口高飞在江海青天之间，下方远见芦苇江岸，传统年画与淡彩插画质感，画面不加文字。',
  },
  {
    id: 'chunfen', name: '春分', season: '春', longitude: 0, approx: '3月20日–22日',
    cityId: 'yangzhou', itemId: 'yangzhou-canal-city',
    heading: '烟花三月下扬州',
    tag: '春分 · 扬州',
    mood: 'dawn',
    poem: ['昼夜均分柳色新，', '春风十里画舫行。'],
    note: '春分昼夜平分，运河两岸琼花与垂柳舒展，正是烟花三月的好时节。',
    prompt: '以春分烟花三月的运河扬州为灵感，垂柳琼花映着古运河石桥与乌篷画舫，晓雾轻烟，青绿山水与宣纸设色，构图舒朗留白，画面不加文字。',
  },
  {
    id: 'qingming', name: '清明', season: '春', longitude: 15, approx: '4月4日–6日',
    cityId: 'suzhou', itemId: 'suzhou-tea',
    heading: '洞庭碧螺春茶香',
    tag: '清明 · 苏州',
    mood: 'dawn',
    poem: ['洞庭山色雨前绿，', '一盏清香带雾烹。'],
    note: '清明前后洞庭东西山采摘明前碧螺春，果树茶林相间，满盏花果清气。',
    prompt: '以清明苏州洞庭山碧螺春茶俗为灵感，宣纸暖白底上绘青瓷茶盏、卷曲毫芽茶汤、春山枇杷枝影与晨雾太湖远景，新中式工笔淡彩，清雅留白，画面不加文字。',
  },
  {
    id: 'guyu', name: '谷雨', season: '春', longitude: 30, approx: '4月19日–21日',
    cityId: 'taizhou', itemId: 'taizhou-boat-festival',
    heading: '溱潼水乡百舸会船',
    tag: '谷雨 · 泰州',
    mood: 'noon',
    poem: ['百舸竞渡里下河，', '水声橹影醉春烟。'],
    note: '清明至谷雨，里下河水网间千篙竞发、彩船如画，展现水乡春祭盛景。',
    prompt: '以谷雨泰州溱潼会船为灵感，青绿水乡河道上彩船与长篙划开涟漪，远景是粉墙水村与油菜花岸，复古画报与工笔设色结合，画面不加文字。',
  },
  {
    id: 'lixia', name: '立夏', season: '夏', longitude: 45, approx: '5月5日–7日',
    cityId: 'changzhou', itemId: 'changzhou-qingguo',
    heading: '青果巷深初槐绿',
    tag: '立夏 · 常州',
    mood: 'noon',
    poem: ['青砖深巷初槐绿，', '半日清风入旧窗。'],
    note: '立夏临运河而行，青果巷石板街静谧幽长，绿荫垂拂古宅门楼。',
    prompt: '以立夏常州青果巷为灵感，古运河畔青石板老街、初夏浓荫绿槐与黛瓦门楼，阳光穿过木窗洒下斑驳光影，细腻手绘线描与低饱和淡彩，画面不加文字。',
  },
  {
    id: 'xiaoman', name: '小满', season: '夏', longitude: 60, approx: '5月20日–22日',
    cityId: 'wuxi', itemId: 'wuxi-zisha',
    heading: '竹荫紫砂烹初夏',
    tag: '小满 · 无锡',
    mood: 'noon',
    poem: ['初夏竹荫烹新茗，', '紫泥砂壶敛温光。'],
    note: '小满未满，恰似宜兴紫砂不施浮釉、守拙含温的文人器度。',
    prompt: '以小满无锡宜兴紫砂茶席为灵感，无釉紫泥手工茶壶、几枝初夏竹叶与素雅线装茶册置于木案上，柔和侧光展现矿砂哑光包浆，新中式静物工笔设色，画面不加文字。',
  },
  {
    id: 'mangzhong', name: '芒种', season: '夏', longitude: 75, approx: '6月5日–7日',
    cityId: 'xuzhou', itemId: 'xuzhou-sachet',
    heading: '端午彭城佩香包',
    tag: '芒种 · 端午 · 徐州',
    festival: '端午时节',
    mood: 'noon',
    poem: ['五彩丝缠艾草香，', '彭城端午佩安康。'],
    note: '芒种逢端午，徐州民间手缝布艺中药香包，大红明黄撞色，针脚朴拙喜庆。',
    prompt: '以端午徐州彭城中药香包为灵感，呈现手工缝制的五毒虎与石榴造型布艺香包，大红、明黄、翠绿撞色，配五彩丝线流苏与几枝艾草菖蒲，保留棉布纤维与手工针脚，宣纸底纹，画面不加文字。',
  },
  {
    id: 'xiazhi', name: '夏至', season: '夏', longitude: 90, approx: '6月21日–22日',
    cityId: 'suzhou', itemId: 'suzhou-humble-garden',
    heading: '仲夏拙政园荷影',
    tag: '夏至 · 仲夏 · 苏州',
    festival: '仲夏赏荷',
    mood: 'noon',
    poem: ['远香堂外风翻叶，', '一池荷影入漏窗。'],
    note: '仲夏夏至日长，拙政园远香堂四面荷风拂槛，透过海棠漏窗便是一幅天然画卷。',
    prompt: '以仲夏夏至苏州拙政园荷影为灵感，透过深黛色木质海棠漏窗框景望见池中碧叶红荷、太湖石与远香堂亭檐，粉墙黛瓦，工笔淡彩水墨设色，清雅留白，画面不加文字。',
  },
  {
    id: 'xiaoshu', name: '小暑', season: '夏', longitude: 105, approx: '7月6日–8日',
    cityId: 'nanjing', itemId: 'nanjing-cloud-brocade',
    heading: '金陵机杼织云锦',
    tag: '小暑 · 南京',
    mood: 'noon',
    poem: ['机杼声深夏昼长，', '寸锦织就满天霞。'],
    note: '盛夏昼长，大花楼木织机上通经断纬，丝线与片金交织出灿若云霞的纹样。',
    prompt: '以南京云锦妆花织造工艺为灵感，展现织金黄、云锦红、石青蓝交织的祥云缠枝牡丹纹样，侧光下可见丝线与金线经纬交织肌理，适合丝巾与书签文创，画面不加文字。',
  },
  {
    id: 'dashu', name: '大暑', season: '夏', longitude: 120, approx: '7月22日–24日',
    cityId: 'lianyungang', itemId: 'lianyungang-journey-west',
    heading: '云台山海纳凉风',
    tag: '大暑 · 连云港',
    mood: 'dawn',
    poem: ['海雾漫峰松风起，', '云崖深处暑气消。'],
    note: '大暑访连云港花果山与黄海云台，松涛、海雾与山间飞瀑最宜消夏。',
    prompt: '以大暑连云港花果山海雾松风为灵感，青绿云崖、古松飞瀑与远处黄海烟波交织，清凉空灵的山水长卷构图，传统淡彩与细勾线，画面不加文字。',
  },
  {
    id: 'liqiu', name: '立秋', season: '秋', longitude: 135, approx: '8月7日–9日',
    cityId: 'zhenjiang', itemId: 'zhenjiang-xijindu',
    heading: '西津古渡听晚潮',
    tag: '立秋 · 镇江',
    mood: 'dusk',
    poem: ['江风渐送初秋信，', '青石古渡晚潮平。'],
    note: '立秋一叶落江，西津渡千年青石坡道上暮色渐起，江天远帆徐徐归渡。',
    prompt: '以立秋暮霭中的镇江西津渡古街为灵感，夕照赭金色映在青石坡道、救生会古建与远处长江渡口帆影上，民国商业画报构图配温润淡彩，画面不加文字。',
  },
  {
    id: 'chushu', name: '处暑', season: '秋', longitude: 150, approx: '8月22日–24日',
    cityId: 'nantong', itemId: 'nantong-indigo',
    heading: '处暑晴风晾蓝布',
    tag: '处暑 · 南通',
    mood: 'noon',
    poem: ['蓝靛初晴晒素布，', '江风吹展冰裂纹。'],
    note: '处暑出暑天高云淡，染坊竹竿悬起新染的南通蓝印花布，蓝白翻飞如江浪。',
    prompt: '以处暑南通蓝印花布染坊晾晒为灵感，纯粹板蓝靛与棉麻本白二色，喜鹊登梅与缠枝莲镂空纹样在秋风中垂展，可见自然防染冰裂纹肌理，画面不加文字。',
  },
  {
    id: 'bailu', name: '白露', season: '秋', longitude: 165, approx: '9月7日–9日',
    cityId: 'suzhou', itemId: 'suzhou-kunqu',
    heading: '白露清宵水磨腔',
    tag: '白露 · 苏州',
    mood: 'night',
    poem: ['白露清宵水磨调，', '一折笛韵绕亭台。'],
    note: '白露夜凉如水，园林水榭畔一管曲笛悠扬，正是姑苏听昆曲的绝佳清宵。',
    prompt: '以白露夜苏州园林水榭听昆曲为灵感，月下亭台水影、水袖折扇剪影与一只竹笛，深青夜色衬托纸灯暖黄微光，细腻工笔设色与宣纸留白，画面不加文字。',
  },
  {
    id: 'qiufen', name: '秋分', season: '秋', longitude: 180, approx: '9月22日–24日',
    cityId: 'nanjing', itemId: 'nanjing-salt-duck',
    heading: '桂花香里金陵秋',
    tag: '秋分 · 南京',
    mood: 'dusk',
    poem: ['金陵桂子香满巷，', '老卤清香佐秋分。'],
    note: '秋分桂花盛开，南京人素爱此时「桂花鸭」，老卤清香里满是金陵秋日烟火。',
    prompt: '以秋分金陵桂花与传统食俗为灵感，古朴青花瓷盘、秋日金桂枝影、紫砂酒壶与一角青砖城墙远影，暖纸底色配低饱和复古画报设色，画面不加文字。',
  },
  {
    id: 'hanlu', name: '寒露', season: '秋', longitude: 195, approx: '10月8日–10日',
    cityId: 'yancheng', itemId: 'yancheng-sea-salt',
    heading: '黄海秋苇海盐韵',
    tag: '寒露 · 盐城',
    mood: 'dusk',
    poem: ['秋苇苍茫连黄海，', '霜风吹雪煮银盐。'],
    note: '寒露风起，盐城滨海湿地芦花摇雪，串场河畔仍留存着千年煮海为盐的记忆。',
    prompt: '以寒露盐城海盐文明与黄海秋苇为灵感，暮色苇荡飞鸟、古运盐河木船与银白盐田肌理，低饱和青灰与暖赭设色，传统版画与水彩结合，画面不加文字。',
  },
  {
    id: 'shuangjiang', name: '霜降', season: '秋', longitude: 210, approx: '10月23日–24日',
    cityId: 'taizhou', itemId: 'taizhou-water-town',
    heading: '兴化垛田与太湖秋韵',
    tag: '霜降 · 兴化 · 太湖',
    festival: '垛田赏菊',
    mood: 'dusk',
    poem: ['霜落垛田千岛菊，', '太湖风起满苇秋。'],
    note: '霜降时节兴化千垛菊黄水碧，太湖之滨芦苇泛霜，水网纵横间尽显江苏深秋丰饶。',
    prompt: '以霜降江苏兴化垛田秋菊与太湖烟水为灵感，纵横水道分割出块块金黄菊田与乌篷小舟，远处烟波苇荡与暖色夕霞，新中式青绿设色长卷质感，画面不加文字。',
  },
  {
    id: 'lidong', name: '立冬', season: '冬', longitude: 225, approx: '11月7日–8日',
    cityId: 'zhenjiang', itemId: 'zhenjiang-vinegar-craft',
    heading: '江城新冬翻醋香',
    tag: '立冬 · 镇江',
    mood: 'dusk',
    poem: ['新冬封坛翻曲香，', '江城烟火暖长街。'],
    note: '立冬寒意初至，镇江醋坊陶坛林立、固态分层发酵，满城飘散醇厚暖香。',
    prompt: '以立冬镇江传统香醋酿造坊为灵感，整齐排列的深褐大陶坛、翻醅木铲、升腾的暖白雾气与黛瓦院墙，温润纸本版画设色，画面不加文字。',
  },
  {
    id: 'xiaoxue', name: '小雪', season: '冬', longitude: 240, approx: '11月22日–23日',
    cityId: 'huaian', itemId: 'huaian-hexia',
    heading: '河下古镇微雪晴',
    tag: '小雪 · 淮安',
    mood: 'dawn',
    poem: ['青石小街微雪降，', '茶馓香气出茶楼。'],
    note: '小雪轻寒，淮安河下古镇石板微霜，老茶馆灯火里一盏热茶配金丝茶馓最暖人心。',
    prompt: '以小雪淮安河下古镇为灵感，微雪点缀青瓦飞檐与运河古码头，临街木格茶楼透出暖黄灯光，清冽青灰与宣纸暖白对照，工笔淡彩插画，画面不加文字。',
  },
  {
    id: 'daxue', name: '大雪', season: '冬', longitude: 255, approx: '12月6日–8日',
    cityId: 'suqian', itemId: 'suqian-zaohe',
    heading: '皂河古镇运河静',
    tag: '大雪 · 宿迁',
    mood: 'dawn',
    poem: ['运河冬水静如镜，', '青瓦飞檐落微霜。'],
    note: '大雪时节中运河畔水波平缓，皂河古镇龙王庙飞檐映雪，楚风运河更显苍阔。',
    prompt: '以大雪宿迁皂河古镇与中运河为灵感，素雪轻覆传统飞檐古建与运河静水，留白疏朗如古画冬景，松烟墨、青灰与一点朱砂红点缀，画面不加文字。',
  },
  {
    id: 'dongzhi', name: '冬至', season: '冬', longitude: 270, approx: '12月21日–23日',
    cityId: 'suzhou', itemId: 'suzhou-water-lanes',
    heading: '平江冬夜灯影暖',
    tag: '冬至 · 苏州',
    festival: '冬至大如年',
    mood: 'night',
    poem: ['冬至夜长灯火近，', '小桥烟水酿冬酿。'],
    note: '苏州素有「冬至大如年」之俗，平江河畔石桥灯影低垂，一碗桂花冬酿酒暖过最长之夜。',
    prompt: '以冬至夜泊苏州平江水巷为灵感，深青夜色下的粉墙黛瓦、石拱小桥与临河灯笼暖黄倒影，窗内隐约一盏青瓷酒杯与冬梅枝影，新中式纸本工笔设色，画面不加文字。',
  },
  {
    id: 'xiaohan', name: '小寒', season: '冬', longitude: 285, approx: '1月5日–7日',
    cityId: 'wuxi', itemId: 'wuxi-qingming-bridge',
    heading: '清名桥畔映河灯',
    tag: '小寒 · 无锡',
    mood: 'night',
    poem: ['岁寒桥影映河灯，', '一巷梅香待春归。'],
    note: '小寒入腊，古运河清名桥单孔石拱横跨深青夜水，岸边枕河人家灯火温柔。',
    prompt: '以小寒夜色中的无锡清名桥与古运河为灵感，单孔石拱桥倒映深青河面，临水人家窗格与河灯泛起暖黄微光，几枝寒梅探出白墙，细腻手绘设色，画面不加文字。',
  },
  {
    id: 'dahan', name: '大寒', season: '冬', longitude: 300, approx: '1月20日–21日',
    cityId: 'xuzhou', itemId: 'xuzhou-han-stone',
    heading: '岁末青石拓汉风',
    tag: '大寒 · 徐州',
    mood: 'dusk',
    poem: ['玄冬炉火照青石，', '汉马奔云岁欲新。'],
    note: '大寒岁尽春将至，彭城青石上奔腾的汉代车马与云气纹，自带迎新纳吉的昂扬气象。',
    prompt: '以大寒迎新的徐州汉画像石车马云气纹为灵感，青石拓片肌理配汉朱砂与古铜金点缀，平面分层浅浮雕构图，宣纸底纹，庄重而有辞旧迎新意象，画面不加文字。',
  },
]

const cityMap = new Map(cities.map(c => [c.id, c]))
const itemMap = new Map(items.map(i => [i.id, i]))

function termIndexForUtcMs(utcMs) {
  const lon = solarLongitude(utcMs)
  const shifted = ((lon - 315) % 360 + 360) % 360
  return Math.floor(shifted / 15) % 24
}

// Compute the active solar term for a local civil calendar date.
// Evaluating at local end-of-day (23:59:59) matches Chinese almanac convention:
// a solar term starts on the civil day the Sun reaches its defining longitude.
export function getSolarTermIndex(date = new Date()) {
  const y = date.getFullYear(), m = date.getMonth(), d = date.getDate()
  const endOfLocalDay = new Date(y, m, d, 23, 59, 59, 999).getTime()
  return termIndexForUtcMs(endOfLocalDay)
}

export function getDayInSolarTerm(date = new Date()) {
  const y = date.getFullYear(), m = date.getMonth(), d = date.getDate()
  const currentIdx = termIndexForUtcMs(new Date(y, m, d, 23, 59, 59, 999).getTime())
  let days = 1
  for (let back = 1; back <= 18; back++) {
    const prevIdx = termIndexForUtcMs(new Date(y, m, d - back, 23, 59, 59, 999).getTime())
    if (prevIdx !== currentIdx) break
    days++
  }
  return days
}

function enrichTerm(term, index) {
  const city = cityMap.get(term.cityId)
  const item = itemMap.get(term.itemId)
  const moodPreset = resolveMood(term.mood)
  return {
    ...term,
    index,
    cityName: city?.name || '',
    itemTitle: item?.title || '',
    itemSummary: item?.summary || '',
    moodName: moodPreset.name,
    atlasRoute: { path: '/', query: { atlas: '1', city: term.cityId, item: term.itemId } },
    designRoute: { path: '/design', query: { city: term.cityId, item: term.itemId, prompt: term.prompt } },
  }
}

export function getSolarTermByIndex(index) {
  const normalized = ((index % SOLAR_TERMS.length) + SOLAR_TERMS.length) % SOLAR_TERMS.length
  return enrichTerm(SOLAR_TERMS[normalized], normalized)
}

export function getSolarTermById(id) {
  const index = SOLAR_TERMS.findIndex(t => t.id === id)
  return index >= 0 ? enrichTerm(SOLAR_TERMS[index], index) : null
}

export function getTodayAlmanac(date = new Date()) {
  const index = getSolarTermIndex(date)
  const term = enrichTerm(SOLAR_TERMS[index], index)
  const dayInTerm = getDayInSolarTerm(date)
  const shichen = getShichen(date)
  const month = date.getMonth() + 1
  const day = date.getDate()
  const year = date.getFullYear()
  return {
    dateLabel: `${year}年${month}月${day}日`,
    shortDateLabel: `${month}月${day}日`,
    dayInTerm,
    dayInTermLabel: `${term.name}第${dayInTerm}日`,
    shichen,
    term,
  }
}
