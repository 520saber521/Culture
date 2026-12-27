// Shared pigments keep the miniatures legible at atlas scale. The local palette
// still distinguishes yellow glazed tile, grey tile, brick and timber.
const atlasPigments = {
  stone: '#ddd6be', base: '#b5b6a1', foundation: '#b5b6a1', brick: '#b1b59f',
  step: '#dfd8c3', coping: '#e7dfc8', rail: '#e2d9c2', plaster: '#eee4cd',
  slate: '#768d88', tile: '#829994', lightTile: '#8da29b', rim: '#657e78',
  edge: '#aeb9aa', ridge: '#b2bbaa', green: '#748c7e', greenLight: '#96a894',
  vermilion: '#b18372', wood: '#ac7d6b', wall: '#bf9e86', beam: '#826e5f',
  ink: '#66736a', shadowWood: '#887b69', darkWood: '#877564',
  ochre: '#c4ae83', gold: '#cbb28a', lightGold: '#d7c29c', finial: '#bfaa83',
  glass: '#8fa8a4',
}

export function createLandmarkMeshBuilder(THREE, palette) {
  const colors = Object.fromEntries(Object.entries(palette)
    .map(([name, color]) => [name, new THREE.Color(color).lerp(new THREE.Color(atlasPigments[name] ?? color), .8)]))
  const positions = []
  const vertexColors = []

  function face(vertices, colorName) {
    const color = colors[colorName]
    for (let i = 1; i < vertices.length - 1; i++) {
      positions.push(...vertices[0], ...vertices[i], ...vertices[i + 1])
      for (let j = 0; j < 3; j++) vertexColors.push(color.r, color.g, color.b)
    }
  }

  function connect(rings, colorForSide, capColor) {
    const count = rings[0].length
    for (let ring = 0; ring < rings.length - 1; ring++) {
      const lower = rings[ring]
      const upper = rings[ring + 1]
      for (let side = 0; side < count; side++) {
        const next = (side + 1) % count
        face([lower[side], lower[next], upper[next], upper[side]], colorForSide(ring, side))
      }
    }
    face([...rings[0]].reverse(), capColor)
    face(rings.at(-1), capColor)
  }

  function prism(x, y, angle, length, width, bottom, height, color) {
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const footprint = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [
      x + u * length / 2 * cos - v * width / 2 * sin,
      y + u * length / 2 * sin + v * width / 2 * cos,
    ])
    const rings = [bottom, bottom + height].map(z => footprint.map(([px, py]) => [px, py, z]))
    connect(rings, () => color, color)
  }

  function build(name, shadowRadii, shadowOffset) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3))
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .9, envMapIntensity: .25,
      emissive: new THREE.Color('#e89438'), emissiveIntensity: 0,
    }))
    mesh.name = name

    const shadowGeometry = new THREE.CircleGeometry(1, 32)
    const shadowColors = Array.from({ length: shadowGeometry.attributes.position.count },
      (_, index) => [1, 1, 1, index === 0 ? .33 : 0]).flat()
    shadowGeometry.setAttribute('color', new THREE.Float32BufferAttribute(shadowColors, 4))
    const shadow = new THREE.Mesh(shadowGeometry, new THREE.MeshBasicMaterial({
      color: '#33473b', vertexColors: true, transparent: true, depthWrite: false,
    }))
    shadow.scale.set(...shadowRadii, 1)
    shadow.position.set(...shadowOffset, -.01)
    const group = new THREE.Group()
    group.name = name
    group.add(shadow, mesh)
    return { group, mesh, modelWidth: geometry.boundingBox.max.x - geometry.boundingBox.min.x }
  }

  return { face, connect, prism, build }
}
