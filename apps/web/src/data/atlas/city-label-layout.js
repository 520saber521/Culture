function overlap(a, b, gap = 0) {
  return Math.max(0, Math.min(a.right + gap, b.right) - Math.max(a.left - gap, b.left)) *
    Math.max(0, Math.min(a.bottom + gap, b.bottom) - Math.max(a.top - gap, b.top))
}

export function layoutCityLabels(anchors, width, height, obstacles = []) {
  const placed = []
  // Keep the geographic anchor fixed. Search nearby positions in screen space.
  // In a compact viewport the southern cities have the fewest free positions.
  const southFirst = width <= 360 && height < 320
  for (const anchor of [...anchors].sort((a, b) => southFirst ? b.y - a.y : a.y - b.y)) {
    const halfWidth = anchor.width / 2
    const halfHeight = anchor.height / 2
    const footprint = anchor.footprint
    const centerX = footprint ? (footprint.left + footprint.right) / 2 : anchor.x
    const centerY = footprint ? (footprint.top + footprint.bottom) / 2 : anchor.y
    const neighbors = footprint ? obstacles.filter(box => box.id && box.id !== anchor.id)
      .map(box => ({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 })) : []
    let best = null, bestCost = Infinity
    function consider(px, py) {
      const x = Math.round(Math.max(halfWidth + 2, Math.min(width - halfWidth - 2, px)))
      const y = Math.round(Math.max(halfHeight + 2, Math.min(height - halfHeight - 2, py)))
      const box = { left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight }
      const crowded = placed.reduce((area, label) => area + overlap(box, label.box, 2), 0)
      const blocked = obstacles.reduce((area, obstacle) => area + overlap(box, obstacle, 4), 0)
      const distanceX = footprint ? Math.max(0, footprint.left - box.right, box.left - footprint.right) : 0
      const distanceY = footprint ? Math.max(0, footprint.top - box.bottom, box.top - footprint.bottom) : 0
      const ownDistance = Math.hypot(x - centerX, y - centerY)
      const nearestOther = neighbors.reduce((best, point) => Math.min(best, Math.hypot(x - point.x, y - point.y)), Infinity)
      // A label between two towers should read with the nearer tower.
      const ambiguous = Math.max(0, ownDistance + 6 - nearestOther)
      const cost = (crowded + blocked) * 10000 + (x - anchor.x) ** 2 + (y - anchor.y) ** 2 +
        20 * (distanceX ** 2 + distanceY ** 2) + (footprint ? .8 * ownDistance ** 2 : 0) + 32 * ambiguous ** 2
      if (cost < bestCost) { best = { box, x, y, crowded: crowded + blocked }; bestCost = cost }
    }
    if (footprint) {
      const gap = 5
      consider(footprint.right + halfWidth + gap, centerY)
      consider(footprint.left - halfWidth - gap, centerY)
      consider(centerX, footprint.top - halfHeight - gap)
      consider(centerX, footprint.bottom + halfHeight + gap)
    }
    for (let row = -7; row <= 7; row++) {
      for (let column = -6; column <= 6; column++) consider(anchor.x + column * 12, anchor.y + row * 9)
    }
    if (best.crowded) {
      // Narrow screens can leave only a thin free strip beside a group of roofs.
      const left = Math.max(halfWidth + 2, anchor.x - 170), right = Math.min(width - halfWidth - 2, anchor.x + 170)
      const top = Math.max(halfHeight + 2, anchor.y - 120), bottom = Math.min(height - halfHeight - 2, anchor.y + 120)
      for (let y = top; y <= bottom; y += 4) {
        for (let x = left; x <= right; x += 4) consider(x, y)
      }
    }
    const anchorX = footprint ? Math.max(footprint.left, Math.min(footprint.right, best.x)) : anchor.x
    const anchorY = footprint ? Math.max(footprint.top, Math.min(footprint.bottom, best.y)) : anchor.y
    const dx = best.x - anchorX, dy = best.y - anchorY
    const distance = Math.hypot(dx, dy)
    // End the line before it reaches the printed name.
    const edge = Math.max(Math.abs(dx) / (halfWidth - 3), Math.abs(dy) / (halfHeight - 3))
    const leaderLength = edge > 1 ? distance * (1 - 1 / edge) : 0
    placed.push({ ...anchor, ...best, anchorX, anchorY,
      leader: leaderLength >= 12 ? { x: best.x - dx / edge, y: best.y - dy / edge } : null })
  }
  const byId = new Map(placed.map(label => [label.id, label]))
  return anchors.map(anchor => byId.get(anchor.id))
}
