// Original teaching diagrams. Keep the pair together even if a photo is later added to the atlas.
const plates = {
  'lianyungang-paper-cut': [
    '双鸟迎春窗花示意，两只鸟左右相对，花枝与圆形外缘相连。',
    '双鸟局部图解，虚线标出对折中轴，鸟翼留空，细窄的纸桥连着枝条。',
  ],
  'yancheng-fishing-songs': [
    '协作场景示意，几名渔民在同一条船上合力拉绳。',
    '领唱与应和的关系示意，红色代表领唱，青色代表众人接声。图形不记录实际旋律和时值。',
  ],
  'suqian-zaohe': [
    '水街关系示意，店面朝向街道，临河石阶连接街面与停船处。',
    '沿街店面的正立面示意，从上到下依次标出瓦檐、木格与门槛。',
  ],
}

export const pavilionDiagrams = Object.fromEntries(Object.entries(plates).flatMap(([entryId, descriptions]) =>
  descriptions.map((alt, i) => {
    const kind = i ? 'detail' : 'overview'
    const slug = entryId.slice(entryId.indexOf('-') + 1)
    return [entryId + ':' + kind, {
      entryId, kind, alt, caption: '示意图解', credit: '江苏文创 · 原创图解',
      src: '/exhibitions/diagrams/' + slug + '-' + (i + 1) + '.svg',
      fit: 'contain', sourceUrl: '', license: '', licenseUrl: '',
    }]
  })
))
