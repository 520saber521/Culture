import { atlasMedia } from '../data/atlas/visuals.js'

export const dateLabel = time => new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Shanghai',
}).format(time).replaceAll('/', '.')

export function sealUrl(card, index) {
  const [top, bottom] = card.seal.split('\n')
  const circle = index % 3 === 1
  const solid = index % 3 === 2
  const ink = solid ? '#fffcf4' : card.color
  const shape = (d, stroke, fill = 'none') => circle
    ? `<circle cx="60" cy="60" r="${d/2}" stroke-width="${stroke}" fill="${fill}"/>`
    : `<rect x="${60-d/2}" y="${60-d/2}" width="${d}" height="${d}" rx="9" stroke-width="${stroke}" fill="${fill}"/>`
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 120 120">
    <g stroke="${card.color}">${shape(110,5)}${shape(98,2,solid ? card.color : 'none')}</g>
    <g text-anchor="middle" fill="${ink}" font-family="KaiTi,STKaiti,SimSun,serif" font-weight="bold" font-size="${circle ? 34 : 42}">
      <text x="60" y="56">${top}</text><text x="60" y="${circle ? 89 : 98}">${bottom}</text>
    </g></svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml)
}

async function drawImage(ctx, src, x, y, w, h) {
  const image = new Image()
  image.src = src
  await image.decode()
  if (src.startsWith('data:image/svg')) {
    ctx.drawImage(image, x, y, w, h)
    return
  }
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight)
  const sw = w / scale, sh = h / scale
  ctx.drawImage(image, (image.naturalWidth-sw)/2, (image.naturalHeight-sh)/2, sw, sh, x, y, w, h)
}

// Render from the same stamps as the album. Never embed account data.
export async function downloadPassport(summary, card) {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = card ? 1500 : 2100
  const ctx = canvas.getContext('2d')
  const red = '#9e2738', green = '#485d4c', ink = '#282b25'
  const text = (value, x, y, size, color = ink, align = 'left') => {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.font = `600 ${size}px "Noto Serif SC",SimSun,serif`
    ctx.fillText(value, x, y)
  }
  ctx.fillStyle = '#fffcf4'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.strokeStyle = green
  ctx.lineWidth = 3
  ctx.strokeRect(34,34,1132,canvas.height-68)
  text('江 苏 文 创    /    文 化 护 照', 90, 132, 32, green)
  if (card) {
    text(card.name, 90, 285, 110)
    text(card.motto, 92, 365, 40, card.color)
    await drawImage(ctx, sealUrl(card, summary.cityCards.indexOf(card)), 875, 145, 210, 210)
    await drawImage(ctx, atlasMedia[card.cityId].src, 90, 425, 1020, 660)
    const items = card.readCount ? card.city.items.filter(item => card.readIds.includes(item.id)) : card.city.items
    const titles = items.slice(0, 2).map(item => item.title).join(' · ')
    text(card.readCount ? '我读过的图鉴' : '城市风物', 90, 1160, 30, green)
    text(titles, 90, 1240, Math.min(54, Math.floor(990 / titles.length)))
    text(`图鉴 ${card.readCount} / ${card.totalItems}    ·    ${card.completed ? '已深游' : '已集章'}`, 90, 1360, 36, green)
    text(dateLabel(card.stampDate), 1100, 1360, 36, red, 'right')
  } else {
    text('我的江苏足迹', 90, 286, 94)
    text(summary.rank, 1100, 284, 36, red, 'right')
    text(`集章 ${summary.stampedCount} 城　　深游 ${summary.completedCount} 城　　读过 ${summary.totalReads} 篇图鉴`,90,390,39,green)
    for (const [i, c] of summary.cityCards.entries()) {
      const x = 250 + (i%3)*350, y = 490 + Math.floor(i/3)*305
      ctx.globalAlpha = c.stamped ? 1 : .17
      await drawImage(ctx, sealUrl(c,i), x-90,y,180,180)
      ctx.globalAlpha = 1
      text(c.name,x,y+230,36,ink,'center')
      text(c.stamped ? dateLabel(c.stampDate) : '待探索',x,y+272,27,green,'center')
    }
    text('江苏十三城 · 风物印记',1090,1890,42,red,'right')
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('PNG encoding failed')
  const a = document.createElement('a')
  a.download = card ? `江苏文化护照-${card.name}.png` : '我的江苏足迹.png'
  a.href = URL.createObjectURL(blob)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
