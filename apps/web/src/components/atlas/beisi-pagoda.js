import { createLandmarkMeshBuilder } from './landmark-mesh.js'

// The octagonal proportions and roof profiles follow the Blender study.
const sides = 8
const roofSegments = 8
const eaveRadii = [14.10, 13.40, 12.91, 12.48, 12.14, 11.80, 11.48, 11.15, 10.75]
const eaveProfile = [
  [.98, -.25, .68], [1, 0, .96], [.96, .05, .82], [.91, .12, .66], [.81, .45, .32],
  [.72, .96, .12], [.63, 1.60, .03], [.565, 2.18, 0],
]
const crownProfile = [
  [.98, -.29, .83], [1, 0, 1.28], [.96, .07, 1.08], [.91, .17, .80], [.76, .69, .43],
  [.61, 1.53, .23], [.45, 2.64, .08], [.30, 4.05, 0], [.15, 5.60, 0], [.055, 6.85, 0],
]
const corners = Array.from({ length: sides }, (_, index) => {
  const angle = Math.PI / 8 + index * Math.PI / 4
  return [Math.cos(angle), Math.sin(angle)]
})

function outline(radius, z, segments, lift) {
  return corners.flatMap(([x, y], side) => {
    const [nextX, nextY] = corners[(side + 1) % sides]
    return Array.from({ length: segments }, (_, index) => {
      const t = index / segments
      return [
        radius * (x + (nextX - x) * t),
        radius * (y + (nextY - y) * t),
        z + lift * Math.abs(2 * t - 1) ** 3.2,
      ]
    })
  })
}

export function createBeisiPagoda(THREE) {
  const { face, connect, prism, build } = createLandmarkMeshBuilder(THREE, {
    base: '#878377', step: '#aaa193', rail: '#a69c88', wood: '#79433e',
    wall: '#986255', beam: '#513933', tile: '#526261', lightTile: '#61716e',
    rim: '#394d4d', edge: '#869187', finial: '#a48a59',
  })

  function octagonal(sections, color) {
    const rings = sections.map(([radius, z]) => outline(radius, z, 1, 0))
    connect(rings, () => color, color)
  }

  function roof(radius, z, top) {
    const sections = top ? crownProfile : eaveProfile
    const rings = sections.map(([fraction, height, lift]) => outline(radius * fraction, z + height, roofSegments, lift))
    connect(rings, (ring, side) => {
      if (ring === 0) return 'rim'
      if (ring === 1) return 'edge'
      return (side + Math.floor(side / roofSegments)) % 4 === 1 ? 'lightTile' : 'tile'
    }, 'tile')

    for (let side = 0; side < sides; side++) {
      const [x, y] = corners[side]
      const ridge = rings.slice(2).map(ring => {
        const [px, py, pz] = ring[side * roofSegments]
        return [[px + y * .20, py - x * .20, pz + .12], [px - y * .20, py + x * .20, pz + .12]]
      })
      for (let i = 1; i < ridge.length; i++) {
        face([ridge[i - 1][0], ridge[i - 1][1], ridge[i][1], ridge[i][0]], 'edge')
      }
    }
  }

  octagonal([[13.1, 0], [13.1, .48], [12.78, .66], [12.78, 1], [12.46, 1.12],
    [12.46, 1.5], [12.14, 1.67], [12.14, 2.16]], 'base')
  octagonal([[11.91, 2.155], [11.91, 2.4], [11.63, 2.57]], 'step')
  for (let i = 0; i < 6; i++) prism(0, -14.8 + i * .49, 0, 4.15, .68, 0, (i + 1) * .36, 'step')

  for (const [storey, radius] of eaveRadii.entries()) {
    const z = 2.56 + 6.55 * storey
    const deck = radius * (storey === 0 ? .833 : .793)
    const body = radius * .617
    octagonal([[deck * .97, z], [deck, z + .34], [deck, z + .62], [deck * .975, z + .74]], 'rail')
    octagonal([[body, z + .61], [body, z + 3.72], [body * .97, z + 4.69]], 'wall')
    octagonal([[deck * .90, z + 3.59], [deck * .90, z + 3.86],
      [deck * .97, z + 4.04], [deck * .97, z + 4.26]], 'beam')

    corners.forEach(([x, y], side) => {
      const [nx, ny] = corners[(side + 1) % sides]
      const dx = nx - x
      const dy = ny - y
      const angle = Math.atan2(dy, dx)
      for (const t of [0, .31, .69]) {
        prism((x + dx * t) * deck * .91, (y + dy * t) * deck * .91,
          angle, .36, .38, z + .60, 3.03, 'wood')
      }
      const railRadius = deck * .975
      prism((x + dx / 2) * railRadius, (y + dy / 2) * railRadius,
        angle, Math.hypot(dx, dy) * railRadius, .24, z + 1.46, .17, 'rail')
      for (const t of [0, .25, .5, .75]) {
        prism((x + dx * t) * railRadius, (y + dy * t) * railRadius,
          angle, .19, .19, z + .73, .74, 'rail')
      }
    })
    roof(radius, z + 4.32, storey === eaveRadii.length - 1)
  }

  octagonal([[1.40, 66.13], [1.40, 66.37], [.95, 66.85], [.73, 67.21]], 'finial')
  octagonal([[.39, 66.93], [.18, 73.28], [.02, 74.9]], 'finial')
  for (let i = 0; i < 8; i++) {
    const r = .90 - i * .064
    const z = 67.36 + i * .61
    octagonal([[r * .74, z], [r, z + .13], [r * .84, z + .27]], 'finial')
  }
  octagonal([[.24, 72.25], [.50, 72.73], [.28, 73.03], [.14, 73.57]], 'finial')
  return build('北寺塔', [17.5, 14.5], [1.9, -2])
}
