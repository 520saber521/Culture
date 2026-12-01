function overlap(a, b, gap = 0) {
  return Math.max(0, Math.min(a.right + gap, b.right) - Math.max(a.left - gap, b.left)) *
    Math.max(0, Math.min(a.bottom + gap, b.bottom) - Math.max(a.top - gap, b.top))
}

export function layoutCityLabels(anchors, width, height, obstacles = []) {
  const placed = []
  // Keep the geographic anchor fixed. Search nearby positions in screen space.
  for (const anchor of [...anchors].sort((a, b) => a.y - b.y)) {
    const halfWidth = anchor.width / 2
    const halfHeight = anchor.height / 2
    let best = null, bestCost = Infinity
    for (let row = -5; row <= 5; row++) {
      for (let column = -4; column <= 4; column++) {
        const x = Math.round(Math.max(halfWidth + 2, Math.min(width - halfWidth - 2, anchor.x + column * 12)))
        const y = Math.round(Math.max(halfHeight + 2, Math.min(height - halfHeight - 2, anchor.y + row * 9)))
        const box = { left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight }
        const crowded = placed.reduce((area, label) => area + overlap(box, label.box, 2), 0)
        const blocked = obstacles.reduce((area, obstacle) => area + overlap(box, obstacle, 4), 0)
        const cost = (crowded + blocked) * 10000 + (x - anchor.x) ** 2 + (y - anchor.y) ** 2
        if (cost < bestCost) { best = { box, x, y }; bestCost = cost }
      }
    }
    const dx = best.x - anchor.x, dy = best.y - anchor.y
    const distance = Math.hypot(dx, dy)
    // End the line before it reaches the printed name.
    const edge = Math.max(Math.abs(dx) / (halfWidth - 3), Math.abs(dy) / (halfHeight - 3))
    placed.push({ ...anchor, ...best, anchorX: anchor.x, anchorY: anchor.y,
      leader: distance >= 14 && edge > 1 ? { x: best.x - dx / edge, y: best.y - dy / edge } : null })
  }
  const byId = new Map(placed.map(label => [label.id, label]))
  return anchors.map(anchor => byId.get(anchor.id))
}
