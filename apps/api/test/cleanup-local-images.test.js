import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cleanupLocalImages } from '../src/cleanup-local-images.js'

test('only old unreferenced local uploads are removed', () => {
  const root = mkdtempSync(join(tmpdir(), 'cultural-images-'))
  try {
    const folder = join(root, 'images', '1')
    mkdirSync(folder, { recursive: true })
    const linked = '11111111-1111-1111-1111-111111111111.png'
    const orphan = '22222222-2222-2222-2222-222222222222.png'
    const fresh = '33333333-3333-3333-3333-333333333333.png'
    for (const name of [linked, orphan, fresh]) writeFileSync(join(folder, name), 'image')
    writeFileSync(join(root, 'data.json'), JSON.stringify({ works: [{ imagePath: `1/${linked}` }] }))
    const now = Date.now()
    for (const name of [linked, orphan]) utimesSync(join(folder, name), new Date(now - 48 * 3600000), new Date(now - 48 * 3600000))
    assert.deepEqual(cleanupLocalImages(root, { now }).candidates, [`1/${orphan}`])
    const result = cleanupLocalImages(root, { now, deleteFiles: true })
    assert.equal(result.removed, 1)
    assert.equal(existsSync(join(folder, linked)), true)
    assert.equal(existsSync(join(folder, orphan)), false)
    assert.equal(existsSync(join(folder, fresh)), true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
