// Single source of Jiangsu visual knowledge for the image agent.
// Cues are adapted from apps/web/src/data/atlas/content.js, mediaSlots.js and creativeWorkbench.js.
// `checks` must stay visually decidable: the reviewer only flags obvious violations.

const entries = [
  {
    id: 'nanjing-cloud-brocade', atlasIds: ['nanjing-cloud-brocade'], name: '南京云锦', city: '南京', kind: 'craft',
    aliases: /云锦|妆花/,
    guidance: '南京云锦：表现丝线与金线的经纬交织、重复纹样的衔接和斜光下的光泽差异。可用侧光或织物特写让纹样和经纬可辨，按织造工艺表现，别把纹样画成印花或刺绣针脚。',
    palette: [['织金黄', '#C89B3C', '主色'], ['云锦红', '#AD2440', '主色'], ['石青蓝', '#2F5572', '辅色'], ['翠羽绿', '#3E6E5B', '点缀']],
    motifs: ['妆花牡丹', '祥云缠枝', '片金捻线', '宝相纹'],
    checks: ['织物表面应可见经纬织造肌理，不应是光滑塑料或平面印花质感', '纹样不应呈现刺绣针脚'],
  },
  {
    id: 'nanjing-gold-leaf', atlasIds: ['nanjing-gold-leaf'], name: '南京金箔', city: '南京', kind: 'craft',
    aliases: /金箔/,
    guidance: '南京金箔：表现轻薄箔片的微翘边缘、随底材肌理透出的金属微光，以及贴箔区与哑光漆面或木石底材的对比；避免把贴金画成平滑反光的工业金属喷漆。',
    palette: [['赤金', '#C9A13B', '主色'], ['朱漆红', '#8E2A22', '辅色'], ['乌木黑', '#2A2522', '辅色'], ['素绢白', '#F3ECDD', '点缀']],
    motifs: ['贴金纹饰', '佛像描金', '箔片肌理'],
    checks: ['贴金区不应像平滑镜面的工业金属喷漆'],
  },
  {
    id: 'nanjing-lantern', atlasIds: ['nanjing-lantern'], name: '秦淮灯彩', city: '南京', kind: 'craft',
    aliases: /秦淮灯彩|秦淮花灯|金陵灯彩|荷花灯|兔子灯/,
    guidance: '秦淮灯彩：表现竹篾骨架撑起的清晰轮廓、纸绢透光后的暖色渐变，以及花鸟或生肖彩绘细节；适合用微暗环境光突出内透灯影，避免硬塑料外壳感。',
    palette: [['灯火橘', '#E08A3C', '主色'], ['胭脂红', '#B8343A', '主色'], ['夜秦淮青', '#1F2E3C', '辅色'], ['纸绢白', '#F5EBD8', '点缀']],
    motifs: ['荷花灯', '兔子灯', '生肖彩绘', '花鸟灯面'],
    checks: ['灯体应呈现纸绢透光，不应像硬塑料外壳'],
  },
  {
    id: 'nanjing-city-wall', atlasIds: ['nanjing-city-wall'], name: '南京城墙', city: '南京', kind: 'architecture',
    aliases: /南京城墙|明城墙|中华门|城砖铭文/,
    guidance: '南京城墙：表现青灰城砖的厚重砌筑、砖面铭文与风化痕迹、城门与瓮城的层层关系，以及城墙依山傍水的走势；避免画成欧式城堡或现代仿古贴砖。',
    palette: [['城砖青灰', '#6B6A63', '主色'], ['苔痕绿', '#5F6E4E', '辅色'], ['夕照赭', '#B07A4F', '辅色'], ['天青白', '#E6E8E2', '点缀']],
    motifs: ['城门瓮城', '城砖铭文', '城墙垛口', '山水城林'],
    checks: ['城墙应为青灰砖石砌筑的中式城垣，不应出现欧式城堡塔楼'],
  },
  {
    id: 'suzhou-embroidery', atlasIds: ['suzhou-embroidery'], name: '苏绣', city: '苏州', kind: 'craft',
    aliases: /苏绣|苏州刺绣|双面绣/,
    guidance: '苏绣：表现顺着形体转折的细密丝线、同色丝线的深浅过渡，以及绣线与底料之间的细微层次。适合用近景展示线向和针脚，避免把绣面处理成平面印花。',
    palette: [['素绢白', '#F7F3E7', '主色'], ['藕荷粉', '#D69F9E', '辅色'], ['玉簪青', '#6F9287', '辅色'], ['松烟墨', '#3F433D', '点缀']],
    motifs: ['劈丝晕色', '玉兰栖雀', '双面平绣', '工笔折枝'],
    checks: ['绣面应可见顺形体走向的丝线针脚，不应是平面印花'],
  },
  {
    id: 'suzhou-humble-garden', atlasIds: ['suzhou-humble-garden', 'suzhou-lingering-garden'], name: '苏州园林', city: '苏州', kind: 'architecture',
    aliases: /拙政园|留园|苏州园林|海棠花窗|漏窗|花窗(?!花)/,
    guidance: '苏州园林：以白墙黛瓦、漏窗框景、隔水对景组织画面，亭榭、太湖石与花木在留白中错落；色彩清雅克制，避免大红大紫的艳丽色块或北方皇家园林的金碧彩画。',
    palette: [['粉墙白', '#F5F1E6', '主色'], ['黛瓦青', '#3B423D', '主色'], ['竹影绿', '#5D7B68', '辅色'], ['枯荷褐', '#8A6F52', '点缀']],
    motifs: ['海棠漏窗', '冰裂纹棂', '太湖奇石', '池水荷影'],
    checks: ['建筑应为白墙黛瓦的江南园林，不应出现北方皇家园林的金碧彩画', '整体不应以大面积大红大紫为主色'],
  },
  {
    id: 'wuxi-clay-figures', atlasIds: ['wuxi-clay-figures'], name: '惠山泥人', city: '无锡', kind: 'craft',
    aliases: /惠山泥人|大阿福|阿福/,
    guidance: '惠山泥人：表现圆润饱满的手工泥塑体量、哑光粉彩颜料与衣饰描线纹样、亲切憨态的面部神情，保留泥胎彩绘质感，避免塑料手办高光。',
    palette: [['阿福红', '#C33B32', '主色'], ['粉彩绿', '#4E8C5A', '辅色'], ['泥胎米', '#EBDCC0', '辅色'], ['墨线黑', '#2B2826', '点缀']],
    motifs: ['大阿福', '戏文人物', '牡丹衣纹', '憨态笑颜'],
    checks: ['表面应为哑光泥胎彩绘，不应有塑料手办般的强烈高光'],
  },
  {
    id: 'wuxi-zisha', atlasIds: ['wuxi-zisha'], name: '宜兴紫砂', city: '无锡', kind: 'craft',
    aliases: /紫砂/,
    guidance: '宜兴紫砂：表现无釉紫泥、朱泥或段泥的细微矿砂颗粒与温润哑光包浆，强调壶身、壶嘴、壶把与壶盖的严谨几何比例和利落接缝，避免画出陶瓷釉面反光。',
    palette: [['紫泥褐', '#6B483B', '主色'], ['朱泥红', '#A44835', '辅色'], ['段泥黄', '#C6A979', '辅色'], ['茶汤青', '#7A8E6E', '点缀']],
    motifs: ['文人壶铭', '曼生器形', '竹节茶席', '金石篆印'],
    checks: ['紫砂器应为无釉哑光砂质，不应有瓷器般的釉面反光'],
  },
  {
    id: 'wuxi-jichang', atlasIds: ['wuxi-jichang', 'wuxi-qingming-bridge'], name: '寄畅园与清名桥', city: '无锡', kind: 'architecture',
    aliases: /寄畅园|清名桥|无锡古运河/,
    guidance: '无锡寄畅园与清名桥：表现借惠山远景入园的层次、池水倒影与山石路径，或古运河上石拱桥与两岸临水民居的尺度关系；保持江南水乡的低矮屋檐与粉墙。',
    palette: [['粉墙白', '#F2EEE3', '主色'], ['惠山黛', '#46524A', '辅色'], ['运河碧', '#5E8379', '辅色'], ['石桥灰', '#8E8B82', '点缀']],
    motifs: ['借景惠山', '石拱桥', '临水民居', '池水倒影'],
    checks: ['桥与民居应为江南石拱桥和粉墙黛瓦，不应出现现代钢构桥梁'],
  },
  {
    id: 'xuzhou-han-stone', atlasIds: ['xuzhou-han-stone'], name: '徐州汉画像石', city: '徐州', kind: 'craft',
    aliases: /汉画像石|画像石|汉画/,
    guidance: '徐州汉画像石：表现浅浮雕与阴刻线结合的凿刻石面肌理、分层展开的叙事构图与古拙概括的车马人物剪影，可取青石原色或水墨拓片层次，避免现代写实圆雕感。',
    palette: [['石青灰', '#5A6160', '主色'], ['拓宣白', '#F3ECE0', '主色'], ['汉朱砂', '#A8382B', '辅色'], ['古铜金', '#B9924F', '点缀']],
    motifs: ['车马出行', '云气卷纹', '青龙白虎', '高古线刻'],
    checks: ['画面应为平面分层构图的浅浮雕或线刻，不应是西洋透视的写实圆雕', '不应混入清代繁复彩绘'],
  },
  {
    id: 'xuzhou-sachet', atlasIds: ['xuzhou-sachet'], name: '徐州香包', city: '徐州', kind: 'craft',
    aliases: /徐州香包|彭城香包|中药香包|香包/,
    guidance: '徐州香包：表现乡土明快的撞色布料拼接、饱满立体的动物或花卉造型、质朴的手工针脚以及彩线挂绳与流苏细节，保留织物纤维质感。',
    palette: [['大红', '#C8292F', '主色'], ['明黄', '#E2B33C', '辅色'], ['翠绿', '#3F8A4F', '辅色'], ['宝蓝', '#2D4F9A', '点缀']],
    motifs: ['五毒虎', '生肖造型', '石榴花卉', '彩线流苏'],
    checks: ['香包应可见布料纤维与手工针脚，不应是塑料或陶瓷质感'],
  },
  {
    id: 'xuzhou-guishan', atlasIds: ['xuzhou-guishan', 'xuzhou-shizishan'], name: '龟山汉墓与楚王陵', city: '徐州', kind: 'architecture',
    aliases: /龟山汉墓|狮子山楚王陵|楚王陵|汉墓/,
    guidance: '徐州龟山汉墓与楚王陵：表现依山开凿的厚重岩壁甬道、齐整石室尺度与汉代凿石痕迹，气氛肃穆古朴，突出石构空间与光影纵深，避免现代博物馆玻璃展柜主导画面或浮夸奇幻神殿感。',
    palette: [['青石灰', '#61645F', '主色'], ['岩壁赭', '#8D7356', '辅色'], ['墓室墨', '#2C2B29', '辅色'], ['汉陶红', '#A64635', '点缀']],
    motifs: ['开山甬道', '汉代石室', '凿刻石壁', '楚汉遗韵'],
    checks: ['空间应为依山凿石的古朴汉代石室，不应出现欧式拱券或奇幻神殿元素'],
  },
  {
    id: 'changzhou-bamboo', atlasIds: ['changzhou-bamboo'], name: '常州留青竹刻', city: '常州', kind: 'craft',
    aliases: /留青竹刻|留青|竹刻/,
    guidance: '常州留青竹刻：利用保留竹青表皮的厚薄与刻去后竹肌底色的色泽差异，呈现如水墨浓淡般的浅浮雕层次、细腻刻线与雅致留白，突出竹节与天然纤维纹理。',
    palette: [['琥珀竹青', '#B48850', '主色'], ['竹肌浅黄', '#E4D2AF', '主色'], ['古竹深褐', '#5D4428', '辅色'], ['宣纸米白', '#F6F1E4', '点缀']],
    motifs: ['竹青分层', '浅雕山水', '松石清韵', '文房雅器'],
    checks: ['应呈现竹材纤维与竹青竹肌的色差层次，不应是彩绘或金属雕刻'],
  },
  {
    id: 'changzhou-combs', atlasIds: ['changzhou-combs'], name: '常州梳篦', city: '常州', kind: 'craft',
    aliases: /常州梳篦|宫梳名篦|梳篦/,
    guidance: '常州梳篦：表现疏密分明的细齿排列、温润打磨的木质或竹骨边缘，以及梳背精致的雕花、描金彩绘或镶嵌纹饰，用近景展现齿形与材质细节。',
    palette: [['黄杨木', '#C9A46A', '主色'], ['檀木褐', '#6E4A32', '辅色'], ['描金', '#C8A24B', '点缀'], ['胭脂红', '#A83A3A', '点缀']],
    motifs: ['细齿排列', '梳背雕花', '描金彩绘', '镶嵌纹饰'],
    checks: ['梳齿应排列整齐清晰，不应粘连或数量明显错乱'],
  },
  {
    id: 'changzhou-embroidery', atlasIds: ['changzhou-embroidery'], name: '常州乱针绣', city: '常州', kind: 'craft',
    aliases: /乱针绣/,
    guidance: '常州乱针绣：表现长短不一、层层交叉叠加的丝线笔触，以冷暖丝线并置混合塑造光影与立体感，近看线向交错奔放、远看层次分明，区别于平顺整齐的针法。',
    palette: [['暖赭', '#B9764A', '主色'], ['冷灰蓝', '#5B6F86', '主色'], ['象牙白', '#EFE7D6', '辅色'], ['墨绿', '#2F4A3F', '点缀']],
    motifs: ['交叉线向', '油画般光影', '肖像风景'],
    checks: ['绣面应可见交叉叠加的线向笔触，不应是平面印刷'],
  },
  {
    id: 'changzhou-qingguo', atlasIds: ['changzhou-qingguo', 'changzhou-tianning'], name: '青果巷与天宁寺', city: '常州', kind: 'architecture',
    aliases: /青果巷|天宁寺|天宁宝塔/,
    guidance: '常州青果巷与天宁寺：表现临运河的老街宅院、窄巷转折与白墙黛瓦，或寺院中轴线上的殿宇序列与檐下构件；新旧建筑并存时保持江南民居尺度。',
    palette: [['粉墙白', '#F1ECE1', '主色'], ['黛瓦灰', '#3E4340', '主色'], ['木构棕', '#7A5236', '辅色'], ['运河绿', '#5C7B6C', '点缀']],
    motifs: ['临河宅院', '窄巷转折', '殿宇中轴', '檐下斗拱'],
    checks: ['街巷建筑应为江南白墙黛瓦民居，不应出现欧式立面'],
  },
  {
    id: 'nantong-indigo', atlasIds: ['nantong-indigo'], name: '南通蓝印花布', city: '南通', kind: 'craft',
    aliases: /蓝印花布|药斑布|靛蓝印染|蓝印/,
    guidance: '南通蓝印花布：表现靛蓝与手织棉布本白的纯粹正负形图案、镂空花版特有的断线连接点、防染浆留下的细微冰裂纹和自然浸染差异，避免均匀平滑的数码印花。',
    palette: [['板蓝靛', '#28456A', '主色'], ['棉麻白', '#F4F1E8', '主色']],
    paletteMode: 'strict',
    motifs: ['镂空花版', '冰裂防染', '梅兰竹菊', '连年有余'],
    checks: ['图案线条应有花版的断线连接点，不应是连续流畅的数码印花'],
  },
  {
    id: 'nantong-kite', atlasIds: ['nantong-kite', 'nantong-festival-kites'], name: '南通板鹞风筝', city: '南通', kind: 'craft',
    aliases: /板鹞|南通风筝|哨口风筝/,
    guidance: '南通板鹞风筝：表现对称规整的平板骨架、工笔传统彩绘纹样与正面错落排布的葫芦或竹筒哨口细节，保留绢纸蒙面与竹骨绑扎的手工结构。',
    palette: [['朱红', '#B83A2E', '主色'], ['石绿', '#4E8A6A', '辅色'], ['藤黄', '#D9A53A', '辅色'], ['绢本白', '#F1E8D6', '点缀']],
    motifs: ['七星板鹞', '葫芦哨口', '竹骨绑扎', '工笔彩绘'],
    checks: ['风筝应为对称的平板造型并可见哨口，不应是现代尼龙三角风筝'],
  },
  {
    id: 'nantong-water-garden', atlasIds: ['nantong-water-garden', 'nantong-museum'], name: '水绘园与南通博物苑', city: '南通', kind: 'architecture',
    aliases: /水绘园|南通博物苑|博物苑/,
    guidance: '水绘园与南通博物苑：表现以水景串联的临水亭榭与曲折园路，或近代博物苑中展馆与园地相间的公共空间；前者取江南园林清雅，后者可见中西合璧的近代建筑立面。',
    palette: [['水色青', '#6C8C88', '主色'], ['粉墙白', '#F2EDE2', '主色'], ['砖红', '#9C4B3A', '辅色'], ['松绿', '#3F5E4A', '点缀']],
    motifs: ['临水亭榭', '曲折园路', '近代展馆', '园地花木'],
    checks: ['园林部分应为江南临水亭榭，不应出现大型现代玻璃幕墙建筑'],
  },
  {
    id: 'lianyungang-paper-cut', atlasIds: ['lianyungang-paper-cut', 'yangzhou-paper-cut'], name: '江苏剪纸', city: '扬州 / 连云港', kind: 'craft',
    aliases: /扬州剪纸|海州剪纸|剪纸|窗花/,
    guidance: '江苏剪纸：表现单张纸张镂空与纤细线条的连断转折、刀剪利落边缘及轻微纸面投影层次，注重阴刻与阳刻的疏密对比，避免画成实心无镂空的平面插画。',
    palette: [['中国红', '#C1272D', '主色'], ['宣纸白', '#F6F0E3', '辅色'], ['墨黑', '#2A2726', '点缀']],
    motifs: ['花鸟窗花', '团花对称', '阴阳刻', '节令吉祥'],
    checks: ['剪纸应有镂空与纤细连接线，不应是实心色块插画', '应呈现单张纸的平面剪刻，不应是立体雕塑'],
  },
  {
    id: 'lianyungang-crystal', atlasIds: ['lianyungang-crystal'], name: '东海水晶工艺', city: '连云港', kind: 'craft',
    aliases: /东海水晶|水晶雕/,
    guidance: '东海水晶工艺：表现天然水晶的通透折射、柔和天然内含物或棉絮纹理，以及顺应原石形体的雕琢琢面与抛光、磨砂对比，避免廉价塑料或普通玻璃质感。',
    palette: [['冰透白', '#EEF3F5', '主色'], ['烟晶灰', '#7C7A78', '辅色'], ['紫晶', '#7D5A8C', '点缀'], ['海港蓝', '#2E5671', '点缀']],
    motifs: ['顺石雕琢', '天然内含物', '抛光琢面'],
    checks: ['水晶应通透并有折射，不应像不透明塑料'],
  },
  {
    id: 'lianyungang-kongwang', atlasIds: ['lianyungang-kongwang', 'lianyungang-haizhou'], name: '孔望山石刻与海州古城', city: '连云港', kind: 'architecture',
    aliases: /孔望山|海州古城/,
    guidance: '孔望山石刻与海州古城：表现依山岩面上的古朴人物造像与风化痕迹，或古城街道的传统院落与城门尺度；石刻按岩面肌理表现，避免精致写实的现代雕塑。',
    palette: [['岩石赭灰', '#8A7D6B', '主色'], ['山林绿', '#4F6B50', '辅色'], ['古城青砖', '#5F625D', '辅色'], ['海天蓝', '#8FB0C2', '点缀']],
    motifs: ['摩崖造像', '岩面风化', '古城街巷', '山海相依'],
    checks: ['石刻应依附天然岩面并有风化感，不应是光洁的现代石雕'],
  },
  {
    id: 'huaian-boli', atlasIds: ['huaian-boli'], name: '博里农民画', city: '淮安', kind: 'craft',
    aliases: /博里农民画|农民画/,
    guidance: '博里农民画：表现浓郁明快的高饱和色块、装饰性夸张比例与饱满铺陈的构图，以质朴稚拙的手绘线条描绘乡村劳作、节庆与民俗场景。',
    palette: [['桃红', '#D8456B', '主色'], ['麦黄', '#E8B630', '主色'], ['秧绿', '#4FA055', '辅色'], ['湖蓝', '#2E7DB8', '辅色']],
    motifs: ['乡村劳作', '节庆民俗', '鱼米丰收', '满构图'],
    checks: ['画面应为平面装饰性满构图，不应是写实摄影或三维渲染'],
  },
  {
    id: 'huaian-hexia', atlasIds: ['huaian-hexia', 'huaian-prefecture'], name: '河下古镇与淮安府署', city: '淮安', kind: 'architecture',
    aliases: /河下古镇|淮安府署/,
    guidance: '河下古镇与淮安府署：表现运河边石板街、宅院门楼与巷道的传统城镇尺度，或府署中轴线上层层递进的厅堂院落；保持苏北传统建筑的青砖灰瓦。',
    palette: [['青砖灰', '#646660', '主色'], ['灰瓦黛', '#3C3F3D', '主色'], ['门楼朱', '#8F3B2E', '辅色'], ['石板米', '#CFC4AE', '点缀']],
    motifs: ['石板街', '宅院门楼', '厅堂中轴', '运河码头'],
    checks: ['建筑应为青砖灰瓦的传统院落，不应出现现代高楼立面'],
  },
  {
    id: 'yancheng-hair-embroidery', atlasIds: ['yancheng-hair-embroidery'], name: '东台发绣', city: '盐城', kind: 'craft',
    aliases: /东台发绣|发绣/,
    guidance: '东台发绣：表现以纤细发丝入绣的细密线脚与自然微光，通过针脚疏密在素绢底料上形成似水墨浓淡的墨韵或淡雅设色层次，避免粗重毛线或平面水墨晕染。',
    palette: [['素绢白', '#F4EEE2', '主色'], ['发丝墨', '#2E2B29', '主色'], ['淡赭', '#B89A78', '辅色']],
    motifs: ['墨韵人物', '山水小品', '细密线脚'],
    checks: ['线条应极细密如发丝，不应像粗毛线刺绣'],
  },
  {
    id: 'yancheng-xixi', atlasIds: ['yancheng-xixi', 'yancheng-sea-salt'], name: '西溪与海盐文明', city: '盐城', kind: 'architecture',
    aliases: /东台西溪|西溪古镇|海盐文明|盐田|范公堤/,
    guidance: '盐城西溪与海盐文明：表现海岸滩涂上晒盐的盐田格局、盐工劳作与海堤，或西溪古镇的院落街巷；色调取海天与盐田的明亮开阔，避免热带海滩风光。',
    palette: [['盐田白', '#F1F0EA', '主色'], ['滩涂褐', '#8C7558', '辅色'], ['海天蓝', '#7FA5BF', '辅色'], ['芦苇金', '#C9A85C', '点缀']],
    motifs: ['盐田格局', '海堤', '芦苇湿地', '古镇院落'],
    checks: ['海岸应为滩涂盐田与湿地，不应出现椰树等热带海滩元素'],
  },
  {
    id: 'yangzhou-lacquer', atlasIds: ['yangzhou-lacquer'], name: '扬州漆器', city: '扬州', kind: 'craft',
    aliases: /扬州漆器|螺钿|点螺|雕漆|漆器/,
    guidance: '扬州漆器：表现深邃温润的髹漆光泽与螺钿、百宝镶嵌在斜光下流转的虹彩微光，纹饰顺应器形自然排布，突出漆面与镶嵌材质的光泽反差。',
    palette: [['漆黑', '#1E1A18', '主色'], ['朱漆', '#9B2B23', '主色'], ['螺钿虹彩', '#9FB7C4', '点缀'], ['描金', '#C6A04C', '点缀']],
    motifs: ['点螺花鸟', '百宝镶嵌', '雕漆纹饰'],
    checks: ['螺钿镶嵌应有虹彩光泽且与漆面有反差，不应是平涂色块'],
  },
  {
    id: 'yangzhou-printing', atlasIds: ['yangzhou-printing'], name: '扬州雕版印刷', city: '扬州', kind: 'craft',
    aliases: /雕版印刷|雕版|木刻版画|古籍刻本/,
    guidance: '扬州雕版印刷：表现古籍木刻插图的刀刻线条、墨色浓淡与竹纸纤维，版框栏线与线装版式规整；突出刀味与墨韵的对比，避免现代矢量线稿的均匀线宽。',
    palette: [['徽墨黑', '#282B25', '主色'], ['竹纸黄', '#EFE5CE', '主色'], ['梨木褐', '#7E5739', '辅色'], ['朱印红', '#AD2440', '点缀']],
    motifs: ['木刻版画', '古籍框栏', '瘦西湖桥', '线装版式'],
    checks: ['线条应有刀刻起收与墨色浓淡，不应是均匀线宽的矢量线稿'],
  },
  {
    id: 'yangzhou-ge-garden', atlasIds: ['yangzhou-ge-garden', 'yangzhou-he-garden'], name: '扬州园林与瘦西湖', city: '扬州', kind: 'architecture',
    aliases: /个园|何园|瘦西湖|五亭桥|扬州园林/,
    guidance: '扬州园林与瘦西湖：表现个园的竹石叠山与四季假山意象、何园的复道回廊，或瘦西湖烟柳与五亭桥的亭桥组合；五亭桥为一座石桥上建五座相连亭子，保持黄瓦或青瓦攒尖亭顶的轻盈轮廓。',
    palette: [['烟柳绿', '#7D9A6A', '主色'], ['湖水青', '#6E9690', '主色'], ['亭顶黄', '#C9A24E', '辅色'], ['粉墙白', '#F3EFE4', '点缀']],
    motifs: ['竹石叠山', '复道回廊', '五亭桥', '烟柳泛舟'],
    checks: ['五亭桥若出现，应为一座桥上五座相连的亭子，亭子数量不应明显错误'],
  },
  {
    id: 'zhenjiang-clay-whistle', atlasIds: ['zhenjiang-clay-whistle'], name: '太平泥叫叫', city: '镇江', kind: 'craft',
    aliases: /泥叫叫|太平泥叫叫/,
    guidance: '太平泥叫叫：表现小巧概括的民间泥塑动物或禽鸟造型、明快朴素的传统色块彩绘、清晰的吹口结构与哑光陶泥手工质感。',
    palette: [['陶泥赭', '#A4704A', '主色'], ['大红', '#C3352D', '辅色'], ['草绿', '#5C9A4A', '辅色'], ['明黄', '#E1B53E', '点缀']],
    motifs: ['禽鸟造型', '生肖小兽', '色块彩绘', '吹口'],
    checks: ['应为哑光陶泥质感，不应是光亮塑料玩具'],
  },
  {
    id: 'zhenjiang-xijindu', atlasIds: ['zhenjiang-xijindu', 'zhenjiang-ferry'], name: '西津渡古街', city: '镇江', kind: 'architecture',
    aliases: /西津渡|昭关石塔|镇江古渡/,
    guidance: '镇江西津渡：表现依坡而上的石板台阶、多层次年代叠加的临街建筑与古渡口记忆，可见昭关石塔等过街塔元素；强调连续的步行街巷尺度而非单一地标。',
    palette: [['石阶灰', '#8A867C', '主色'], ['木构褐', '#6F4D35', '辅色'], ['江水青', '#5F7F86', '辅色'], ['灯笼红', '#B23A32', '点缀']],
    motifs: ['石板台阶', '临街木楼', '过街石塔', '古渡口'],
    checks: ['街巷应为依坡石阶与传统临街建筑，不应出现现代商业玻璃立面'],
  },
  {
    id: 'taizhou-boat-festival', atlasIds: ['taizhou-boat-festival'], name: '溱潼会船', city: '泰州', kind: 'craft',
    aliases: /溱潼会船|会船节|会船/,
    guidance: '溱潼会船：表现里下河水乡开阔河面上的彩船、篙船与贡船阵列，强调长竹篙齐举、划手协作动势、传统彩旗幡饰与水波倒影的民俗节庆张力。',
    palette: [['节庆红', '#C2312B', '主色'], ['水乡碧', '#4F8478', '主色'], ['彩旗黄', '#E0B13E', '辅色'], ['芦苇金', '#C6A86A', '点缀']],
    motifs: ['篙船竞渡', '彩旗幡饰', '水波倒影', '划手协作'],
    checks: ['船只应为传统木船与竹篙，不应出现现代快艇或机动船'],
  },
  {
    id: 'taizhou-qiao-garden', atlasIds: ['taizhou-qiao-garden', 'taizhou-wanghai'], name: '乔园与望海楼', city: '泰州', kind: 'architecture',
    aliases: /乔园|望海楼|凤城河/,
    guidance: '泰州乔园与望海楼：表现城市园林中山石池水与窗门取景的开合，或凤城河畔楼阁与水岸的关系；楼阁为当代重建的传统形制，保持飞檐与木构比例。',
    palette: [['凤城河碧', '#5B8783', '主色'], ['楼阁朱', '#9E3B2F', '辅色'], ['粉墙白', '#F2EDE3', '辅色'], ['瓦黛', '#3D403E', '点缀']],
    motifs: ['山石池水', '门窗取景', '临水楼阁', '飞檐'],
    checks: ['楼阁应为传统木构飞檐形制，不应是现代塔楼'],
  },
  {
    id: 'suqian-peach-carving', atlasIds: ['suqian-peach-carving'], name: '云渡桃雕', city: '宿迁', kind: 'craft',
    aliases: /云渡桃雕|桃雕|核雕/,
    guidance: '云渡桃雕：以微距视角表现小巧桃核天然凹凸纹路与温润核质，顺应核形微雕人物、花鸟或吉祥纹样，展现利落立体的深浅刀工。',
    palette: [['桃核赭', '#8B5A3C', '主色'], ['包浆褐', '#5E3B27', '辅色'], ['素绒白', '#EFE8DC', '点缀']],
    motifs: ['顺核微雕', '吉祥纹样', '天然凹凸纹路'],
    checks: ['应保留桃核天然凹凸纹路，不应像光滑木雕或树脂'],
  },
  {
    id: 'suqian-palace', atlasIds: ['suqian-palace', 'suqian-zaohe'], name: '龙王庙行宫与皂河古镇', city: '宿迁', kind: 'architecture',
    aliases: /龙王庙行宫|皂河/,
    guidance: '宿迁龙王庙行宫与皂河古镇：表现院落轴线上的殿宇、古戏台与匾额，以及依运河发展的古镇街巷与庙会空间；行宫为清代官式建筑，可见黄琉璃或灰瓦歇山屋顶。',
    palette: [['琉璃黄', '#CFA445', '主色'], ['宫墙朱', '#9B3A2C', '主色'], ['灰瓦', '#5A5C58', '辅色'], ['运河青', '#5D7E78', '点缀']],
    motifs: ['殿宇轴线', '古戏台', '歇山屋顶', '庙会街巷'],
    checks: ['殿宇应为中式歇山木构，不应出现西式穹顶'],
  },
]

export const culturalKnowledge = entries.map(({ palette, paletteMode = 'reference', ...entry }) => Object.freeze({
  ...entry,
  paletteMode,
  palette: palette.map(([name, hex, role]) => ({ name, hex, role })),
}))

const byId = new Map(culturalKnowledge.map((entry) => [entry.id, entry]))
export const knowledgeIds = culturalKnowledge.map(({ id }) => id)
const maxSelected = 3

export function knowledgeFor(id) {
  if (typeof id !== 'string' || !id) return null
  return byId.get(id) ?? culturalKnowledge.find(({ atlasIds }) => atlasIds.includes(id)) ?? null
}

// Selected atlas item first, then entries remembered from earlier turns, then prompt mentions.
export function selectKnowledge({ prompt = '', atlasItemId = '', memoryIds = [] } = {}) {
  const picked = []
  const add = (entry) => { if (entry && !picked.includes(entry)) picked.push(entry) }
  add(knowledgeFor(atlasItemId))
  for (const id of memoryIds) add(byId.get(id))
  for (const entry of culturalKnowledge) if (entry.aliases.test(prompt)) add(entry)
  return picked.slice(0, maxSelected)
}

export function specifiedPalette(prompt = '') {
  return /配色|色调|色系|主色|[以用]\S{0,8}色为主|(?:换成|改成|改为|换为)\S{0,6}(?:色|黑白|红白|蓝白|金红)/.test(prompt)
}

function paletteText({ palette }) {
  return palette.map(({ name, role }) => `${name}（${role}）`).join('、')
}

export function knowledgeInstructions(entries, { userPalette = false } = {}) {
  if (!entries.length) return ''
  return [
    '以下是项目图鉴提供的工艺与文化视觉参考。只用于用户明确要表现的对象，用户的要求和排除项优先。不要把视觉参考写成历史说明、文物出处或海报文字。',
    ...entries.map((entry) => [
      entry.guidance,
      `可选题材：${entry.motifs.join('、')}（按需选用，不必全部出现）。`,
      !userPalette && (entry.paletteMode === 'strict'
        ? `用色：只用${entry.palette.map(({ name }) => name).join('与')}，这是工艺本身的限定。`
        : `参考色板：${paletteText(entry)}。用户未指定配色时，在 prompt 中写明主次色。`),
    ].filter(Boolean).join('')),
  ].join('\n')
}

export function strictPaletteRequirements(entries, { userPalette = false } = {}) {
  if (userPalette) return []
  return entries.filter(({ paletteMode }) => paletteMode === 'strict')
    .map(({ name, palette }) => `${name}配色限定为${palette.map(({ name: color }) => color).join('与')}，不使用其他颜色。`)
}

export function knowledgeChecks(entries, { userPalette = false } = {}) {
  return [
    ...entries.flatMap(({ checks }) => checks),
    ...(userPalette ? [] : entries.filter(({ paletteMode }) => paletteMode === 'strict')
      .map(({ name, palette }) => `${name}部分只应出现${palette.map(({ name: color }) => color).join('与')}，不应有其他明显色彩`)),
  ]
}

export function knowledgeCatalog() {
  return culturalKnowledge.map(({ id, name, city }) => `${id}：${name}（${city}）`).join('；')
}
