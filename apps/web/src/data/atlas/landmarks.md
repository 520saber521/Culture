# 城市建筑入口

全省 3D 总览使用 `components/atlas/landmark-models.js` 注册十三座程序化微缩建筑。款式取自对应建筑的主要体块和屋面特征，尺寸按屏幕空间调整。文昌阁和慈寿塔模型在各自市域地表错开，定位点与引线仍指向实际锚点。

形制参考包括徐州戏马台风云阁的双层六角檐、常州天宁宝塔的十三层铜檐、海清寺阿育王塔的八角九级，以及盐城海盐博物馆的晶体般横向体量。[江苏省统战部徐州介绍](https://www.jstz.gov.cn/magazine/haiwaihwmt/2021010707.pdf) · [常州天宁禅寺](https://czmzj.changzhou.gov.cn/index.php?a=show&c=phone&catid=20352&id=4319) · [连云港文化遗产资料](https://www.lyg.gov.cn/zglygzfmhwz/whycbh/content/357be4eb-8a2d-4538-bf9c-872c080f8b68.html) · [盐城市史志网](https://szw.yancheng.gov.cn/art/2017/12/28/art_542_330080.html)

## 早期图标方案

2026-11-18：用十三座建筑的原创 SVG 概括图替代常驻地名标签。它们是用于小尺寸识别的建筑插画，不是测绘立面或文物复原图。统一墨绿轮廓、淡彩墙体与少量赭红门窗，无照片或外部图标库。

| 城市 | 建筑 / 建筑群 |
| --- | --- |
| 南京 | 阅江楼 |
| 无锡 | 灵山梵宫 |
| 徐州 | 戏马台 |
| 常州 | 天宁宝塔 |
| 苏州 | 北寺塔 |
| 南通 | 南通博物苑 |
| 连云港 | 海清寺阿育王塔 |
| 淮安 | 镇淮楼 |
| 盐城 | 中国海盐博物馆 |
| 扬州 | 文昌阁 |
| 镇江 | 金山寺慈寿塔 |
| 泰州 | 望海楼 |
| 宿迁 | 项王故里 |

## 位置与参考

`landmarks.js` 为每座建筑记录 WGS84 坐标、转换后的地图投影点和可追溯的来源 URL。12 个位置来自 OpenStreetMap/Nominatim 对应对象；已排除外省同名结果。连云港位置采用[海清寺塔坐标资料](https://zh.wikipedia.org/wiki/海清寺塔)，并核对[连云港市政府的建筑资料](https://www.lyg.gov.cn/zglygzfmhwz/whycbh/content/357be4eb-8a2d-4538-bf9c-872c080f8b68.html)。OSM 数据 © OpenStreetMap contributors / ODbL，页面保留地图署名。坐标经过与水体一致的 WGS84 → GCJ-02 → 局部投影转换。

其他建筑特征参考：[淮安镇淮楼](https://zel.huaian.gov.cn/col/11776_428238/art/0768504240bc431e83a97ff78f1fd854.html)、[南通博物苑](https://www.ccdi.gov.cn/lswh/wenhua/wenyuan/201511/t20151117_156455.html)、[中国海盐博物馆](https://www.chinahymuseum.com/list/90.html)。引用用于核对建筑与地域，未复制照片或插画。

## 交互与布局

- 鼠标悬停、键盘聚焦显示“城市 · 建筑”；鼠标点击或 Enter 进入原城市展场。
- 触屏首次轻点固定题签，明确点击“走进这座城”才导航。点击空白、关闭按钮或 Esc 收起；题签内没有嵌套按钮。
- 图标在屏幕空间避让其他图标、内容栏、水系入口、漫游按钮与首页模块导航。原始锚点始终不动；有偏移时用细引线连接，不将错开后的图标当成建筑实际位置。
- 进入水系近景时，建筑、引线与题签一起隐藏并禁用；返回全省恢复。城市索引和原地图地块点击保留。
- `AtlasLandmark.vue` 管理图形，`landmark-layout.js` 管理避让；WebGL 与静态 SVG 使用同一组地理锚点。

## 山水底卷

`AtlasLandscape.vue` 是静态、不可交互、对读屏隐藏的装饰背景。浅青灰底、极淡纸纹、左下远山岸线和右侧疏水纹均与真实地图分离；远山不代表地形数据。删除圆环及原有分栏色块，减轻地图落影。水系近景中远景进一步减淡，江湖动画参数不变。
