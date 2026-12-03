import { createLandmarkMeshBuilder } from './landmark-mesh.js'

const roofCorners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
const roofProfile = [
  [.99, .99, -.26, .30], [1, 1, 0, .68], [.94, .92, .12, .48],
  [.86, .73, .50, .21], [.73, .44, 1.18, .06], [.62, .065, 2.28, 0],
]

export function createYuejiangTower(THREE) {
  const { connect, prism, build } = createLandmarkMeshBuilder(THREE, {
    foundation: '#77796d', stone: '#ada997', rail: '#bdb6a1',
    wood: '#875049', darkWood: '#533c36', wall: '#673e38',
    green: '#495f53', greenLight: '#63735c', gold: '#a98c51', lightGold: '#b09660',
  })

  function pavilion(x, y, angle, levels) {
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const point = (u, v, z) => [x + u * cos - v * sin, y + u * sin + v * cos, z]
    const block = (u, v, length, width, z, height, color, direction = 0) => {
      const [px, py] = point(u, v, z)
      prism(px, py, angle + direction, length, width, z, height, color)
    }

    for (const [length, depth, base, height] of levels) {
      const eave = base + height
      block(0, 0, length * .87, depth * .87, base, .43, 'rail')
      block(0, 0, length * .64, depth * .65, base + .4, height - .48, 'wall')
      block(0, 0, length * .90, depth * .86, eave - .48, .27, 'darkWood')
      block(0, 0, length * .91, depth * .88, eave - .20, .17, 'green')

      for (const sign of [-1, 1]) {
        for (const bay of [-.39, -.195, 0, .195, .39]) {
          block(length * bay, sign * depth * .39, .39, .41, base + .41, height - .56, 'wood')
          block(length * bay, sign * depth * .39, .61, .64, eave - .74, .34, 'darkWood')
        }
        for (const bay of [-.16, .16]) {
          block(sign * length * .39, depth * bay, .39, .41, base + .41, height - .56, 'wood')
        }
        block(0, sign * depth * .417, length * .84, .22, base + 1.12, .16, 'rail')
        block(sign * length * .417, 0, depth * .84, .22, base + 1.12, .16, 'rail', Math.PI / 2)
      }

      const rings = roofProfile.map(([sx, sy, z, lift]) => roofCorners.flatMap(([u, v], side) => {
        const [nextU, nextV] = roofCorners[(side + 1) % roofCorners.length]
        return Array.from({ length: 10 }, (_, index) => {
          const t = index / 10
          return point(
            (u + (nextU - u) * t) * length / 2 * sx,
            (v + (nextV - v) * t) * depth / 2 * sy,
            eave + z * depth / 10 + lift * Math.abs(2 * t - 1) ** 3,
          )
        })
      }))
      connect(rings, (band, section) => {
        if (band === 0) return 'green'
        if (band === 1) return 'greenLight'
        return section % 3 === 1 ? 'lightGold' : 'gold'
      }, 'gold')
      block(0, 0, length * .64, .24, eave + 2.28 * depth / 10 - .07, .35, 'green')
    }
  }

  // The main pavilion sits at the join. The two stepped wings face north and west.
  prism(.2, -.1, 0, 15.1, 13.4, 0, 1.02, 'foundation')
  prism(.2, -.1, 0, 14.8, 13.1, 1.02, .43, 'stone')
  prism(12.35, -.6, 0, 9.25, 9.1, 0, 1.02, 'foundation')
  prism(12.2, -.6, 0, 9.6, 8.9, 1.02, .43, 'stone')
  prism(-.4, -11.6, 0, 8.7, 9.6, 0, 1.02, 'foundation')
  prism(-.4, -11.45, 0, 8.5, 9.3, 1.02, .43, 'stone')
  for (let i = 0; i < 4; i++) {
    prism(3.5, 7.7 - i * .29, 0, 4.1, .47, 0, (i + 1) * .32, 'stone')
  }

  pavilion(0, 0, 0, [
    [15.15, 12.5, 1.44, 3.35], [13.7, 11.15, 5.05, 3.22],
    [11.9, 9.8, 8.61, 3.17], [10.2, 8.75, 12.12, 3.04],
  ])
  pavilion(10.2, -.45, 0, [
    [13.25, 8.75, 1.44, 3.11], [10.35, 7.15, 4.80, 2.92],
  ])
  pavilion(-.55, -10.2, Math.PI / 2, [
    [12.65, 8.6, 1.44, 2.72], [9.7, 7.05, 4.41, 2.64],
  ])
  return build('阅江楼', [15.5, 17.5], [4.1, -5])
}
