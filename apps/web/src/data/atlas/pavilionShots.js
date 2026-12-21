import { entryMediaSlots } from './mediaSlots.js'

// Each cut points to the original credit, including the type of image shown.
const cuts = {
  nanjing: [['city-wall', '城墙与玄武湖', 'detail'], ['cloud-brocade', '云锦金纹'], ['qinhuai', '暮入秦淮'], ['lantern', '白鹭洲灯会']],
  suzhou: [['humble-garden', '见山楼'], ['humble-garden', '廊下花窗', 'detail'], ['lingering-garden', '留园冠云峰'], ['water-lanes', '平江水巷']],
  wuxi: [['qingming-bridge', '清名桥'], ['jichang', '寄畅园'], ['zisha', '宜兴方壶'], ['clay-figures', '泥塑定军山', 'detail']],
  changzhou: [['qingguo', '青果巷'], ['bamboo', '留青竹刻'], ['combs', '彩绘梳'], ['tianning', '天宁寺']],
  nantong: [['indigo', '蓝印花布'], ['zhangjian', '张謇纪念馆'], ['zhangjian', '濠阳小筑', 'detail'], ['museum', '南通博物苑']],
  lianyungang: [['journey-west', '花果山石阶'], ['kongwang', '孔望山题刻'], ['gongdiao', '海州坐唱'], ['gongdiao', '弦上指法', 'detail']],
  huaian: [['prefecture', '淮安府署'], ['wu-chengen', '吴承恩故居'], ['hexia', '河下入夜', 'detail'], ['grain-transport', '漕运公署遗址']],
  yancheng: [['sea-salt', '盐河图卷'], ['huaiju', '淮剧水袖'], ['hair-embroidery', '东台发绣'], ['hair-embroidery', '细丝成羽', 'detail']],
  yangzhou: [['ge-garden', '个园春山'], ['ge-garden', '个园秋山', 'detail'], ['he-garden', '何园水心亭'], ['lacquer', '螺钿山水']],
  zhenjiang: [['xijindu', '西津渡'], ['poetry', '多景楼', 'detail'], ['jiaoshan', '焦山石刻', 'detail'], ['pot-noodles', '一碗锅盖面']],
  taizhou: [['water-town', '兴化垛田'], ['qiao-garden', '日涉园池景'], ['banqiao', '板桥墨兰', 'detail'], ['mei-opera', '贵妃醉酒']],
  suqian: [['xiangyu', '英风阁前', 'detail'], ['canal', '泗阳中运河'], ['canal', '运河货船', 'detail'], ['palace', '龙王庙行宫']],
}

export function pavilionShots(cityId) {
  return (cuts[cityId] || []).map(([key, title, kind = 'overview']) => {
    const media = entryMediaSlots[cityId + '-' + key + ':' + kind]
    return { title, media, illustrated: media.credit.includes('AI 绘制') }
  })
}
