import { existsSync, lstatSync, readFileSync, readdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const localDataRoot = fileURLToPath(new URL('../.local-data', import.meta.url))

export function cleanupLocalImages(root = localDataRoot, { deleteFiles = false, now = Date.now(), minAgeMs = 24 * 60 * 60 * 1000 } = {}) {
  const dbFile = join(root, 'data.json')
  const imagesRoot = join(root, 'images')
  if (!existsSync(dbFile) || !existsSync(imagesRoot)) return { scanned: 0, candidates: [], removed: 0 }
  const db = JSON.parse(readFileSync(dbFile, 'utf8'))
  const used = new Set((db.works || []).map((work) => work.imagePath))
  const candidates = []
  let scanned = 0
  for (const owner of readdirSync(imagesRoot)) {
    if (!/^\d+$/.test(owner)) continue
    const folder = join(imagesRoot, owner)
    if (!lstatSync(folder).isDirectory()) continue
    for (const name of readdirSync(folder)) {
      if (!/^[a-f0-9-]+\.(jpg|png|webp)$/.test(name)) continue
      const file = join(folder, name)
      const stat = lstatSync(file)
      if (!stat.isFile()) continue
      scanned++
      const path = `${owner}/${name}`
      if (!used.has(path) && now - stat.mtimeMs >= minAgeMs) {
        candidates.push(path)
        if (deleteFiles) unlinkSync(file)
      }
    }
  }
  return { scanned, candidates, removed: deleteFiles ? candidates.length : 0 }
}
