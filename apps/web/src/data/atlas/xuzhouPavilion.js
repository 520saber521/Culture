import { entryMediaSlots } from './mediaSlots.js'
import photos from './xuzhouFilm.json' with { type: 'json' }
import { items } from './content.js'

export const film = {
  src: '/exhibitions/xuzhou/pengcheng.mp4', photos,
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
}
function shot(id, alt) {
  return {
    ...photos.find(photo => photo.id === id), alt, src: '/exhibitions/xuzhou/' + id + '.jpg',
    license: 'CC0', licenseUrl: film.licenseUrl,
  }
}
export const disc = entryMediaSlots['xuzhou-shizishan:detail']

export const exhibits = [
  {
    id: 'jade', title: '金缕玉衣', place: '狮子山楚王陵', item: 'xuzhou-shizishan',
    story: '坚硬的玉片，怎样贴合身体的曲线？狮子山楚王墓出土的这件葬衣，修复后共用 4,248 片玉。金丝穿过玉片边角的小孔，把头罩、衣袖和裤管连成一体。',
    views: [
      { name: '玉衣全貌', media: shot('11', '展柜中平放的西汉金缕玉衣，从头罩到足部的全貌'), note: '从肩头看到袖口，留意方形玉片怎样一排排转过弯来。' },
      { name: '金丝穿缀', media: shot('05', '头罩表面的玉片与穿缀其间的金丝'), note: '沿着头罩的弧度看，几块玉片在角上相遇，金丝在这里打结。' },
    ],
    prompt: '把玉片的错落排列与金丝的细结提炼成一幅青白色丝巾图案，四周留一道窄金边',
    reference: { title: '人民日报海外版 · 彭城寻汉韵', url: 'https://yn.people.com.cn/n2/2021/0615/c372458-34776726.html' },
  },
  {
    id: 'warriors', title: '汉兵马俑', place: '狮子山兵马俑坑', item: 'xuzhou-shizishan',
    story: '在狮子山，人们先发现了陶俑，十年后才发掘楚王陵。从俑坑上方望去，最先映入眼帘的是成排的头冠。走近一尊陶俑，队列里才显出一个人的神情。',
    views: [
      { name: '俑坑阵列', media: shot('04', '从上方俯看徐州狮子山一号俑坑的陶俑队列'), note: '选一排头冠，沿着队列往后看。哪些陶俑的朝向略有不同？' },
      { name: '单俑近观', media: shot('13', '展柜内的跪姿陶俑，前臂向前伸出'), note: '看双臂伸出的角度，再看衣摆如何沿膝盖垂下。' },
    ],
    prompt: '以陶俑的头冠和队列为剪影，设计一张陶土色与炭黑色套印的横版明信片',
    reference: { title: '江苏与台湾 · 狮子山楚王陵', url: 'https://www.jsstb.gov.cn/special/weihuaxhou_34380/weihuazhou4/201405/t20140523_6204459.htm' },
  },
  {
    id: 'stone', title: '汉画像石', place: '徐州汉画像石艺术馆', item: 'xuzhou-han-stone',
    story: '两块画像石，两种讲故事的办法。《车马出行》把人物和车驾铺成横长的队列，视线追着车轮向前。《六博》把两个人安放在棋局两侧，目光又回到方寸之间。',
    views: [
      { name: '车马出行', media: entryMediaSlots['xuzhou-han-stone:overview'], note: '先找圆形的车轮，再看车舆、马匹和骑吏如何相接。' },
      { name: '六博', media: entryMediaSlots['xuzhou-han-stone:detail'], note: '这块东汉画像石刻着另一幕日常。试着沿人物的手臂寻找棋局。' },
    ],
    prompt: '把车马出行的车轮、马蹄和骑吏剪影排成连续的横向纹样，设计一张墨色拓印风格的长书签',
  },
  {
    id: 'passage', title: '龟山汉墓', place: '龟山', item: 'xuzhou-guishan',
    story: '从狮子山转到龟山，石头本身成了建筑。工匠向山体内部开凿，留下通往墓室的长甬道。近处能看见粗糙的石壁，向远处望，顶面和地面像两条慢慢合拢的线。',
    views: [
      { name: '凿石甬道', media: entryMediaSlots['xuzhou-guishan:detail'], note: '沿石壁上缘望向尽头，感受甬道的深度。' },
      { name: '今日入口', media: entryMediaSlots['xuzhou-guishan:overview'], note: '这里拍到的是今天的参观入口。山体内的甬道才是上一张照片里的遗址。' },
    ],
    prompt: '把甬道的纵深与石壁凿痕提炼成一组向心的线，设计一张岩灰色与赭色的展览海报',
  },
].map(exhibit => {
  const entry = items.find(item => item.id === exhibit.item)
  const paragraphs = (entry?.body || []).filter(p => !p.startsWith('细读这项文化，可以从三个角度开始'))
  const seen = new Set(exhibit.views.map(v => v.media?.src).filter(Boolean))
  const extraGallery = []
  const push = (media, label) => {
    if (!media?.src || seen.has(media.src)) return
    seen.add(media.src)
    extraGallery.push({ media, label })
  }
  push(entryMediaSlots[exhibit.item + ':supplement'], '延伸细部')
  for (const peer of items.filter(e => e.cityId === 'xuzhou' && e.id !== exhibit.item)) {
    if (extraGallery.length >= 3) break
    push(entryMediaSlots[peer.id + ':overview'], peer.title)
  }
  return {
    ...exhibit,
    paragraphs,
    observations: entry?.observations || [],
    extraGallery: extraGallery.slice(0, 3),
    atlasTitle: entry.title,
    atlas: { path: '/', query: { atlas: '1', city: 'xuzhou', item: exhibit.item } },
    design: { path: '/design', query: {
      city: 'xuzhou', item: exhibit.item,
      prompt: `以徐州「${exhibit.title}」为灵感，${exhibit.prompt}。画面不加文字，保留材质细节。`,
    } },
  }
})

export function selectExhibit(id) {
  return exhibits.find(exhibit => exhibit.id === id) || exhibits[0]
}
