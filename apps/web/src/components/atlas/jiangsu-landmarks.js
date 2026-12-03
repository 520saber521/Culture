import { createLandmarkMeshBuilder } from './landmark-mesh.js'

const stonePalette = {
  stone: '#a5a293', coping: '#c0b8a4', brick: '#7e8173', ink: '#34453e',
  vermilion: '#87514a', shadowWood: '#5e443a', plaster: '#b9ae92',
  slate: '#546866', tile: '#667d78', ridge: '#8d9b89',
  ochre: '#a78957', gold: '#bd9d5e', glass: '#729497',
}
const rectangle = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
const hipSections = [
  [.99, .98, -.08, .34], [1, 1, 0, .55], [.94, .94, .10, .40],
  [.85, .73, .30, .17], [.71, .42, .60, .03], [.57, .045, 1, 0],
]

function regularOutline(sides) {
  const offset = Math.PI / sides
  return Array.from({ length: sides }, (_, i) => {
    const angle = 2 * Math.PI * i / sides + offset
    return [Math.cos(angle), Math.sin(angle)]
  })
}

function workshop(THREE, palette = {}) {
  const { face, connect, prism, build } = createLandmarkMeshBuilder(THREE, { ...stonePalette, ...palette })

  function profile(x, y, sides, rings, color, taperShade = color) {
    const outline = regularOutline(sides)
    const sections = rings.map(([radius, z]) => outline.map(([u, v]) => [x + u * radius, y + v * radius, z]))
    connect(sections, (ring, side) => side % 3 === 1 ? taperShade : color, color)
  }

  function roof(x, y, z, width, depth, height, color = 'slate', edge = 'ridge', sides = 4) {
    const outline = sides === 4 ? rectangle : regularOutline(sides)
    const sections = sides === 4 ? hipSections : [
      [1, 1, -.10, .30], [1, 1, 0, .52], [.91, .91, .12, .31],
      [.72, .72, .33, .16], [.48, .48, .62, .04], [.06, .06, 1, 0],
    ]
    const rings = sections.map(([sx, sy, rise, lift]) => outline.flatMap(([u, v], side) => {
      const [nu, nv] = outline[(side + 1) % outline.length]
      return Array.from({ length: 5 }, (_, segment) => {
        const t = segment / 5
        return [
          x + (u + (nu - u) * t) * width / 2 * sx,
          y + (v + (nv - v) * t) * depth / 2 * sy,
          z + rise * height + lift * Math.min(width, depth) * .10 * Math.abs(2 * t - 1) ** 2.8,
        ]
      })
    }))
    connect(rings, band => band === 1 ? edge : color, color)
    if (sides === 4) prism(x, y, 0, width * .59, .23, z + height - .10, .31, edge)
  }

  function gallery(x, y, z, width, depth, height, bays = 5, rail = true) {
    prism(x, y, 0, width * .76, depth * .70, z, height, 'shadowWood')
    for (const front of [-1, 1]) {
      for (let i = 0; i < bays; i++) {
        const px = x + width * .43 * (2 * i / (bays - 1) - 1)
        prism(px, y + front * depth * .41, 0, .40, .44, z, height, 'vermilion')
      }
      for (const side of [-1, 1]) {
        prism(x + side * width * .43, y + front * depth * .19, 0, .38, .40, z, height, 'vermilion')
      }
      if (!rail) continue
      prism(x, y + front * depth * .428, 0, width * .88, .24, z + height * .31, .20, 'coping')
      prism(x + front * width * .443, y, 0, .24, depth * .86, z + height * .31, .20, 'coping')
    }
    prism(x, y, 0, width * .92, depth * .89, z + height - .41, .41, 'vermilion')
  }

  function archWall(x, y, width, depth, top, openings, color) {
    const openingsSorted = [...openings].sort((a, b) => a[0] - b[0])
    let left = x - width / 2
    for (const [center, radius, spring] of openingsSorted) {
      const opening = x + center
      const abutment = opening - radius - left
      prism(left + abutment / 2, y, 0, abutment, depth, 0, top - .34, color)
      const front = y - depth / 2
      const back = y + depth / 2
      for (let segment = 0; segment < 8; segment++) {
        const archPoint = index => {
          const angle = Math.PI * index / 8
          return [opening - radius * Math.cos(angle), spring + radius * Math.sin(angle)]
        }
        const [ax, az] = archPoint(segment)
        const [bx, bz] = archPoint(segment + 1)
        face([[ax, front, az], [bx, front, bz], [bx, front, top], [ax, front, top]], color)
        face([[bx, back, bz], [ax, back, az], [ax, back, top], [bx, back, top]], color)
        face([[ax, back, az], [bx, back, bz], [bx, front, bz], [ax, front, az]], 'ink')
      }
      left = opening + radius
    }
    const abutment = x + width / 2 - left
    prism(left + abutment / 2, y, 0, abutment, depth, 0, top - .34, color)
    prism(x, y, 0, width + .42, depth + .34, top - .36, .36, 'coping')
  }

  return { prism, profile, roof, gallery, archWall, build }
}

export function createBrahmaPalace(THREE) {
  const { prism, profile, build } = workshop(THREE, { plaster: '#cbbda0', ochre: '#a28653', gold: '#c1a16b' })
  prism(0, 0, 0, 31, 19, 0, .8, 'stone')
  prism(0, 0, 0, 29.7, 17.3, .8, 4.25, 'plaster')
  prism(0, -.1, 0, 30.35, 17.8, 4.77, .62, 'ochre')
  for (const x of [-13, -10.4, -7.8, -5.2, 5.2, 7.8, 10.4, 13]) {
    prism(x, -8.82, 0, 1.55, .20, 1.10, 2.23, 'shadowWood')
    prism(x - .95, -8.92, 0, .36, .52, .8, 3.9, 'coping')
  }
  prism(0, -8.7, 0, 8.25, 2.35, .65, 4.6, 'plaster')
  prism(0, -9.9, 0, 4.2, .22, .85, 3.55, 'shadowWood')
  prism(0, -9.33, 0, 8.5, 2.55, 5.12, .5, 'gold')
  for (const [x, y, r, h] of [[0, 1.5, 3.9, 6.2], [-6.9, 1.2, 2.85, 4.7], [6.9, 1.2, 2.85, 4.7],
    [-12, 3.2, 2.14, 3.46], [12, 3.2, 2.14, 3.46]]) {
    profile(x, y, 8, [[r * 1.03, 5.39], [r * .93, 6.9], [r, 7.27]], 'plaster', 'coping')
    profile(x, y, 12, [[r, 7.27], [r * 1.07, 7.67], [r * .95, 7.96], [r * .87, 7.27 + h * .35],
      [r * .59, 7.27 + h * .65], [r * .22, 7.27 + h * .84], [r * .10, 7.27 + h]], 'gold', 'ochre')
    profile(x, y, 8, [[r * .19, 7.27 + h * .84], [r * .12, 7.27 + h], [.035, 8.09 + h]], 'gold')
  }
  return build('灵山梵宫', [18.4, 12.1], [1, -1.5])
}

export function createXimatai(THREE) {
  const { prism, profile, roof, build } = workshop(THREE, { vermilion: '#8c5c4a', slate: '#474f4a' })
  profile(0, 0, 8, [[13.2, 0], [12.4, 2.35], [10.8, 3.02], [9.9, 4.24]], 'brick', 'stone')
  profile(0, 0, 8, [[10.4, 4.24], [10.4, 4.64], [9.65, 4.84]], 'coping')
  for (let i = 0; i < 6; i++) prism(0, -14.15 + i * .8, 0, 4.4, .88, 0, (i + 1) * .70, 'stone')
  profile(0, .6, 6, [[5.55, 4.8], [5.55, 8.48]], 'vermilion', 'shadowWood')
  roof(0, .6, 8.46, 15.6, 15.6, 1.8, 'slate', 'tile', 6)
  profile(0, .6, 6, [[3.64, 9.4], [3.64, 12.05]], 'vermilion', 'shadowWood')
  roof(0, .6, 12.04, 11.55, 11.55, 3.1, 'slate', 'ridge', 6)
  profile(0, .6, 6, [[.58, 14.75], [.28, 15.37], [.04, 15.8]], 'ink')
  return build('戏马台 · 风云阁', [16.8, 16.6], [1, -1.4])
}

export function createTianningPagoda(THREE) {
  const { prism, profile, roof, build } = workshop(THREE, { slate: '#665e52', ridge: '#96907a', gold: '#caab68' })
  prism(0, 0, 0, 23.4, 23.4, 0, 1.18, 'stone')
  prism(0, 0, 0, 21.3, 21.3, 1.18, .6, 'coping')
  profile(0, 0, 8, [[11.95, 1.74], [11.4, 3.8], [10.9, 4.05]], 'plaster')
  for (let level = 0; level < 13; level++) {
    const radius = 11.25 - level * .44
    const z = 4.05 + level * 3.05
    profile(0, 0, 8, [[radius * .86, z], [radius * .86, z + .32]], 'coping')
    profile(0, 0, 8, [[radius * .61, z+.25], [radius * .61, z + 1.97]], 'vermilion', 'shadowWood')
    roof(0, 0, z + 1.96, radius * 2, radius * 2, level === 12 ? 3.72 : 1.45, 'slate', 'ridge', 8)
  }
  profile(0, 0, 12, [[1.25, 44.8], [1.25, 45.65], [.68, 46.4], [.72, 47.1],
    [.48, 47.5], [.52, 48.1], [.23, 49], [.04, 51]], 'gold', 'ochre')
  return build('天宁宝塔', [15.6, 15.6], [1.2, -1.4])
}

export function createNantongMuseum(THREE) {
  const { prism, roof, archWall, build } = workshop(THREE, { plaster: '#d6c7ab', tile: '#806a58', slate: '#686b61' })
  prism(0, 0, 0, 28.8, 14.7, 0, .75, 'stone')
  for (const x of [-8.7, 8.7]) {
    prism(x, .4, 0, 10.05, 10.2, .75, 6.6, 'plaster')
    roof(x, .4, 7.25, 11.35, 11.5, 2.64, 'slate', 'tile')
    for (const offset of [-2.65, 0, 2.65]) {
      for (const floor of [1.81, 4.85]) {
        prism(x + offset, -4.78, 0, 1.22, .18, floor, 1.86, 'ink')
        prism(x + offset, -4.89, 0, 1.50, .32, floor - .1, .20, 'coping')
      }
      prism(x + offset - .93, -4.92, 0, .27, .3, .84, 6.12, 'coping')
    }
    prism(x, -4.93, 0, 10.17, .33, 4.14, .24, 'tile')
  }
  archWall(0, -1.5, 8.1, 7.8, 4.55, [[0, 1.64, 1.61]], 'plaster')
  prism(0, -.76, 0, 7.6, 9.35, 4.53, 4.0, 'plaster')
  prism(0, -5.51, 0, 1.54, .18, 5.4, 2.20, 'ink')
  roof(0, -.76, 8.5, 9.05, 11.0, 3.66, 'tile', 'coping')
  return build('南通博物苑', [16.6, 10.4], [1.25, -1.1])
}

export function createHaiqingPagoda(THREE) {
  const { prism, profile, build } = workshop(THREE, { brick: '#897c68', slate: '#5f6759', ridge: '#a2967b' })
  profile(0, 0, 8, [[10.9, 0], [10.55, 1.25], [9.2, 1.65]], 'stone', 'brick')
  profile(0, 0, 8, [[8.6, 1.64], [8.06, 7.58]], 'brick', 'plaster')
  prism(0, -7.59, 0, 1.82, .42, 1.7, 3.6, 'ink')
  for (let i = 0; i < 9; i++) {
    const radius = 8.1 - i * .35
    const z = 7.56 + i * 2.93
    // Stepped brick courses form a narrow, nearly straight corbelled eave.
    profile(0, 0, 8, [[radius*.94, z-.21], [radius, z], [radius*1.13, z+.48],
      [radius*1.11, z+.66], [radius*.80, z+.96]], 'slate', 'ridge')
    if (i < 8) {
      profile(0, 0, 8, [[radius*.84, z+.84], [radius*.78, z+2.95]], 'brick', 'plaster')
      prism(0, -radius*.75, 0, .68, .24, z+.97, 1.28, 'ink')
    }
  }
  profile(0, 0, 8, [[5.2, 31.66], [3.85, 33.0], [1.43, 34.06], [.34, 35.18]], 'slate', 'ridge')
  profile(0, 0, 8, [[.58, 34.90], [.41, 35.45], [.09, 36.32]], 'shadowWood')
  return build('海清寺阿育王塔', [13.6, 13.6], [1.15, -1.4])
}

export function createZhenhuaiTower(THREE) {
  const { prism, archWall, gallery, roof, build } = workshop(THREE, { brick: '#778078', slate: '#4f6865' })
  archWall(0, 0, 24.4, 14.6, 5.27, [[0, 2.05, 2.03]], 'brick')
  for (const x of [-10.25, 10.25]) {
    for (let i = 0; i < 7; i++) prism(x, -9.8 + i * .56, 0, 2.9, .61, 0, (i + 1) * .7, 'stone')
  }
  gallery(0, 0, 5.27, 15.2, 9.9, 2.95, 4)
  roof(0, 0, 8.22, 17.0, 11.1, 1.75)
  gallery(0, 0, 9.0, 11.95, 7.55, 2.35, 4, false)
  roof(0, 0, 11.35, 14.05, 9.15, 2.62)
  return build('镇淮楼', [15.5, 11.9], [1.2, -1.25])
}

export function createSaltMuseum(THREE) {
  const { prism, build } = workshop(THREE, { stone: '#c7c2ad', plaster: '#ddd7be', tile: '#94aead', glass: '#68878b' })
  prism(0, 0, 0, 31.5, 16.8, 0, .64, 'stone')
  prism(-.85, 1.05, 0, 27.8, 12.2, .64, 3.56, 'plaster')
  for (const [x, y, angle, size, z, height, color] of [
    [-9.45, 1.1, -.20, 8.6, .67, 7.0, 'plaster'], [-4.15, -.35, .26, 7.5, 3.97, 5.65, 'tile'],
    [2.85, 1.7, -.27, 8.85, .66, 6.7, 'plaster'], [8.6, -.9, .30, 8.25, 1.11, 5.47, 'plaster'],
    [10.4, 1.2, -.26, 4.8, 6.32, 4.40, 'glass'], [-7.54, -3.4, .29, 7.45, .65, 3.62, 'glass'],
  ]) {
    prism(x, y, angle, size, size, z, height, color)
    if (color === 'plaster') continue
    const dx = Math.sin(angle)
    const dy = -Math.cos(angle)
    for (const t of [-.33, 0, .33]) {
      prism(x + dx * size / 2 + Math.cos(angle) * size * t, y + dy * size / 2 + Math.sin(angle) * size * t,
        angle, .16, .18, z, height, 'coping')
    }
    for (const t of [.22, .48, .74]) {
      prism(x + dx*size / 2, y + dy*size / 2, angle, size, .18, z + height * t, .14, 'tile')
    }
  }
  prism(5, -5.62, 0, 6.95, .20, .69, 2.38, 'glass')
  return build('中国海盐博物馆', [18.6, 11.3], [1, -1])
}

export function createWenchangPavilion(THREE) {
  const { prism, profile, roof, build } = workshop(THREE, { plaster: '#d2c5a5', slate: '#525e55' })
  profile(0, 0, 20, [[10.55, 0], [10.55, .46], [9.75, .7]], 'stone')
  profile(0, 0, 8, [[8.82, .7], [8.82, 4.4]], 'plaster', 'coping')
  prism(0, -8.24, 0, 3.05, .20, .74, 2.97, 'shadowWood')
  roof(0, 0, 4.4, 22.65, 22.65, 2.4, 'slate', 'ridge', 8)
  profile(0, 0, 8, [[6.27, 5.5], [6.27, 8.14]], 'vermilion', 'shadowWood')
  roof(0, 0, 8.14, 18.9, 18.9, 2.25, 'slate', 'ridge', 8)
  profile(0, 0, 8, [[4.81, 9.1], [4.81, 11.46]], 'vermilion', 'shadowWood')
  roof(0, 0, 11.46, 16.68, 16.68, 4.0, 'slate', 'ridge', 8)
  profile(0, 0, 10, [[.93, 15.12], [.60, 15.66], [.16, 16.45]], 'ochre')
  return build('扬州文昌阁', [14.1, 13], [1.1, -1.15])
}

export function createCishouPagoda(THREE) {
  const { profile, roof, build } = workshop(THREE, { plaster: '#c1a37d', vermilion: '#895f4e', slate: '#596e5e' })
  profile(0, 0, 9, [[11, 0], [10.12, 1.36], [8.45, 2.11]], 'stone', 'brick')
  profile(0, 0, 8, [[7.9, 2.11], [7.9, 2.66]], 'coping')
  for (let i = 0; i < 7; i++) {
    const radius = 8.2 - i * .36
    const z = 2.64 + i * 3.58
    profile(0, 0, 8, [[radius * .77, z], [radius * .77, z + .34]], 'coping')
    profile(0, 0, 8, [[radius * .60, z + .33], [radius * .60, z + 2.17]], 'plaster', 'vermilion')
    roof(0, 0, z + 2.15, radius * 2, radius * 2, i === 6 ? 3.5 : 1.65, 'slate', 'ridge', 8)
  }
  profile(0, 0, 8, [[.91, 29.7], [.72, 30.31], [.62, 30.7], [.25, 31.12], [.035, 32.0]], 'gold', 'ochre')
  return build('金山寺慈寿塔', [13.9, 12], [-.35, -1])
}

export function createWanghaiTower(THREE) {
  const { prism, gallery, roof, build } = workshop(THREE, { vermilion: '#784e42', slate: '#475d5f', ridge: '#7c9084' })
  prism(0, 0, 0, 27.25, 18.1, 0, 1.0, 'brick')
  prism(0, 0, 0, 26.8, 17.55, 1.0, .52, 'coping')
  for (let i = 0; i < 6; i++) prism(0, -11.35 + i * .38, 0, 6.85, .54, 0, (i + 1) * .25, 'stone')
  for (const [z, width, depth, height] of [[1.52, 23.7, 14.2, 3.85], [6.3, 19.65, 12.35, 3.06], [10.36, 15.5, 10.35, 2.98]]) {
    prism(0, 0, 0, width*.93, depth*.95, z, .29, 'coping')
    gallery(0, 0, z+.29, width, depth, height-.29, 6)
    roof(0, 0, z+height, width+2.05, depth+1.7, z>10 ? 4.45 : 2.37)
  }
  return build('泰州望海楼', [17, 12.9], [1, -1.6])
}

export function createXiangwangGate(THREE) {
  const { prism, archWall, gallery, roof, build } = workshop(THREE, { brick: '#737266', vermilion: '#8a5d4b', slate: '#4d5a56' })
  archWall(0, 0, 30.2, 10.6, 5.46, [[-6.95, 1.72, 1.69], [0, 2.42, 2.22], [6.95, 1.72, 1.69]], 'brick')
  for (const x of [-11.5, 11.5]) {
    prism(x, .46, 0, 6.65, 8.25, 5.46, 2.85, 'plaster')
    roof(x, .46, 8.3, 7.92, 9.0, 2.15)
  }
  gallery(0, 0, 5.46, 15.7, 7.55, 3.68, 5)
  roof(0, 0, 9.14, 17.75, 9.6, 1.85)
  gallery(0, 0, 10.18, 11.86, 6.3, 2.11, 4, false)
  roof(0, 0, 12.29, 13.77, 8.2, 3.05)
  return build('项王故里 · 城楼', [18, 8.8], [1.35, -.82])
}
