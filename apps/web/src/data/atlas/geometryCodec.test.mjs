import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { packGeometry, unpackGeometry } from './geometryCodec.js'

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

test('every atlas coordinate, ring and flow sample survives packing unchanged', () => {
  const data = JSON.parse(readFileSync(new URL('./water-geometry.json', import.meta.url)))
  const expected = digest(data)
  const { tree, bytes } = packGeometry(data)
  const encoded = Buffer.from(bytes).toString('base64')
  assert.ok(encoded.length + JSON.stringify(tree).length < 16 * 1024 * 1024)
  assert.equal(digest(unpackGeometry(tree, encoded)), expected)
})

test('geometry preserves mixed dimensions and higher precision data', () => {
  const data = [[], [[1, 2], [1, 1.23456789]], [[-1, 2, 3], [15, -19, 0]], [[0, 1], [2, 3, 4]]]
  const { tree, bytes } = packGeometry(data)
  assert.deepEqual(unpackGeometry(tree, Buffer.from(bytes).toString('base64')), data)
})
