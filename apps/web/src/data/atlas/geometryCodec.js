// The source stores local coordinates at five decimal places. Pack only
// homogeneous runs that round-trip exactly, leaving all other JSON intact.
const scale = 100000
const marker = '@coords:'

export function packGeometry(data) {
  const bytes = []
  function pack(value) {
    if (typeof value === 'string' && value.startsWith(marker)) throw new Error('Reserved geometry marker')
    if (!value || typeof value !== 'object') return value
    if (!Array.isArray(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, pack(v)]))
    const width = value[0]?.length
    if ((width !== 2 && width !== 3) || !value.every(p => Array.isArray(p) && p.length === width && p.every(Number.isFinite))) {
      return value.map(pack)
    }
    const start = bytes.length
    const previous = [0, 0, 0]
    for (const point of value) {
      for (let i = 0; i < width; i++) {
        const n = Math.round(point[i] * scale)
        const delta = n - previous[i]
        if (n / scale !== point[i] || (delta | 0) !== delta) {
          bytes.length = start
          return value
        }
        previous[i] = n
        // Zigzag encoding keeps small signed deltas within one or two bytes.
        let code = ((delta << 1) ^ (delta >> 31)) >>> 0
        while (code >= 128) {
          bytes.push((code & 127) | 128)
          code >>>= 7
        }
        bytes.push(code)
      }
    }
    return marker + width + ':' + value.length
  }
  return { tree: pack(data), bytes: Uint8Array.from(bytes) }
}

export function unpackGeometry(tree, base64) {
  const raw = atob(base64)
  let offset = 0
  function unpack(node) {
    if (typeof node === 'string' && node.startsWith(marker)) {
      const [, width, length] = node.split(':').map(Number)
      const previous = [0, 0, 0]
      const points = []
      for (let p = 0; p < length; p++) {
        const point = []
        for (let i = 0; i < width; i++) {
          let code = 0, shift = 0, byte
          do {
            byte = raw.charCodeAt(offset++)
            code |= (byte & 127) << shift
            shift += 7
          } while (byte & 128)
          previous[i] += (code >>> 1) ^ -(code & 1)
          point.push(previous[i] / scale)
        }
        points.push(point)
      }
      return points
    }
    if (node && typeof node === 'object') {
      for (const key of Object.keys(node)) node[key] = unpack(node[key])
    }
    return node
  }
  const result = unpack(tree)
  if (offset !== raw.length) throw new Error('Atlas coordinate stream length mismatch')
  return result
}
