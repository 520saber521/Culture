import { pavilions } from './pavilions.js'
import { catalogueFor } from './pavilionCatalogue.js'

// A stop uses the public city and exhibit IDs. Some Xuzhou topics share an atlas article.
const themes = [
  ['穿针引线', '一根线能织出彩云、绣出鹤羽，也能把坚硬的玉片连成一件衣裳。', 'nanjing/cloud-brocade suzhou/embroidery yancheng/hair-embroidery xuzhou/jade'],
  ['刀笔之间', '从竹皮、红纸到画卷、岩壁，看看哪些地方落了刀笔，哪些地方特意留空。', 'changzhou/bamboo lianyungang/paper-cut taizhou/banqiao zhenjiang/jiaoshan'],
  ['一曲四城', '循着水袖、折扇与拨弦的手，看看一段唱腔怎样带动人的身姿。', 'suzhou/kunqu yancheng/huaiju taizhou/mei-opera lianyungang/gongdiao'],
  ['沿水读城', '先在盐河图上找一条线，再去桥头、街市与博物苑，看看水岸怎样改变了建筑的朝向。', 'yancheng/sea-salt wuxi/qingming-bridge nanjing/qinhuai nantong/museum'],
  ['园中借景', '站在窗前、亭中和廊上，比较四座园子怎样把远景收进眼前。', 'suzhou/humble-garden wuxi/jichang yangzhou/he-garden taizhou/qiao-garden'],
  ['石头的表情', '石刻上的车马与题名留下人的痕迹，园中的孔窍与峰峦则让人想到山野。', 'xuzhou/stone lianyungang/kongwang suzhou/lingering-garden yangzhou/ge-garden'],
  ['水巷人家', '沿一条石板路，从河埠走到老街，看店门、灯影和台阶如何衔接。', 'suqian/zaohe huaian/hexia changzhou/qingguo zhenjiang/xijindu'],
  ['手边日常', '看一把壶、一把梳、一块布和一碗面，找出日用之物里的弧线与节奏。', 'wuxi/zisha changzhou/combs nantong/indigo zhenjiang/pot-noodles'],
  ['人物入画', '从汉俑的队列到戏台的亮相，比较陶土、泥塑、绘像和雕塑中的姿态。', 'xuzhou/warriors wuxi/clay-figures suqian/xiangyu lianyungang/journey-west'],
  ['抬头看城', '沿着墙顶、塔檐、楼梯与府门，读一读古建筑怎样引导视线。', 'nanjing/city-wall yangzhou/canal-city zhenjiang/poetry huaian/prefecture'],
  ['水上生计', '听号子，过垛田，看货船，再从公署遗址追溯水上运输的往事。', 'yancheng/fishing-songs taizhou/water-town suqian/canal huaian/grain-transport'],
  ['循迹访人', '从门楣、庭院、行宫和山中甬道，想象曾经走过这些空间的人。', 'nantong/zhangjian huaian/wu-chengen suqian/palace xuzhou/passage'],
  ['楼阁变奏', '把一座楼放进灯彩、漆器与画册，再回到天宁寺，看建筑的轮廓如何变化。', 'nanjing/lantern yangzhou/lacquer nantong/water-garden changzhou/tianning'],
]

// Wide thumbnail crops should retain the faces and the top of the teapot.
const focus = {
  'taizhou-banqiao': '50% 10%', 'suqian-xiangyu': '50% 12%',
  'wuxi-clay-figures': '50% 18%', 'wuxi-zisha': '50% 16%',
  'changzhou-combs': '50% 12%', 'yancheng-huaiju': '50% 10%',
  'zhenjiang-poetry': '50% 20%',
}

export const hallDirectory = Object.values(pavilions).map(hall => ({
  ...hall,
  stops: catalogueFor(hall.id).map(exhibit => ({
    city: hall.name, cityId: hall.id, id: exhibit.id, title: exhibit.title,
    image: exhibit.views[0].media, position: focus[exhibit.item] || exhibit.views[0].media.position,
    to: { path: hall.path, query: { exhibit: exhibit.id } },
  })),
}))

const stops = new Map(hallDirectory.flatMap(hall => hall.stops.map(stop => [hall.id + '/' + stop.id, stop])))

export const trails = themes.map(([title, lead, keys]) => ({
  title, lead, stops: keys.split(' ').map(key => stops.get(key)),
}))

export function trailFor(cityId, exhibitId) {
  return trails.find(trail => trail.stops.some(stop => stop.cityId === cityId && stop.id === exhibitId))
}
