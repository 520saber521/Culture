import { project } from './geometry'

export const waterStories = {
  yangtze: {
    name: '长江', title: '长江 · 江苏段', subtitle: '沿江读城，一水相连',
    center: project([120.1, 32.03]), span: [135, 80],
    image: '/images/atlas/zhenjiang-hero.webp',
    imageAlt: '长江镇江段江天山水与古渡远影',
    geography: '万里长江奔涌入苏，横贯江苏南部四百余公里，至南通启东阔口入海。江苏段江面辽阔、洲滩星布、汊道纵横，八卦洲、焦山、世业洲与崇明沙洲共同勾勒出大江入海前舒缓深沉的水文曲线。',
    culture: '从南京石头城与明城墙、镇江西津古渡与三山胜迹，到扬州瓜洲、泰州靖江、常州无锡江阴要塞与南通狼山入海口，八座沿江城市宛如明珠串连南北。大江不仅带来了千年的渡口商贸与江鲜风味，更让吴越灵秀与江淮雄浑在江苏大地上交融激荡。',
    readingTip: '在地图上沿长江自西向东滑动，可依次打开南京、镇江、扬州、泰州、常州、无锡、苏州与南通展场，对比大江两岸截然不同却彼此呼应的建筑尺度与饮食风貌。',
    source: 'https://www.mct.gov.cn/wlbphone/wlbydd/xxfb/qglb/qg/202601/t20260126_964372.html',
  },
  taihu: {
    name: '太湖', title: '太湖', subtitle: '湖光山色，吴地生活',
    center: project([120.17, 31.24]), span: [90, 84],
    image: '/images/atlas/wuxi-hero.webp',
    imageAlt: '太湖水域烟波帆影与江南山色',
    geography: '太湖烟波浩渺三万六千顷，横跨苏南大地，湖岸线蜿蜒曲折，东西洞庭山、马山、三山岛与鼋头渚错落点缀其间。与大江奔流的气势不同，太湖水势平缓温润，晨雾暮霞之中尽显江南山水的空灵清气。',
    culture: '环太湖流域正是吴文化的核心摇篮：苏州古典园林里的太湖石、洞庭东西山的碧螺春茶香、宜兴丁蜀的紫砂陶土、无锡惠山的泥火匠心与常州运河畔的青果书声，皆与这片丰饶湖泊休戚与共，共同织就鱼米之乡的诗意日常。',
    readingTip: '点击太湖周边的苏州、无锡与常州展场，可顺着“太湖石—紫砂壶—碧螺春—古运河”四条线索，细读自然湖泊如何滋养出精细雅致的江南造物美学。',
    source: 'https://www.jiangsu.gov.cn/art/2022/1/21/art_64797_10324249.html',
  },
}
