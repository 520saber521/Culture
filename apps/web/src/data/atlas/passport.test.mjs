import test from 'node:test'
import assert from 'node:assert/strict'
import { cities, items } from './content.js'
import { cityStamps, computePassportSummary, legacyMarks, mergeMarks } from '../../utils/culturePassport.js'
import { sealUrl } from '../../utils/passportPrint.js'
import { passportKeys } from '../../../../api/src/passport.js'

test('all 13 stamps and all 104 readings match the API allowlist', () => {
  const keys = cities.flatMap(c => ['visit:' + c.id, 'create:' + c.id, ...c.items.map(i => 'read:' + i.id)])
  assert.deepEqual(passportKeys, new Set(keys))
  assert.deepEqual(new Set(cityStamps.map(s => s.cityId)), new Set(cities.map(c => c.id)))
  assert.equal(new Set(cityStamps.map(sealUrl)).size, 13)
  const marks = Object.fromEntries(items.map(i => ['read:' + i.id, 42]))
  const full = computePassportSummary(marks)
  assert.equal(full.totalReads, 104)
  assert.equal(full.stampedCount, 13)
  assert.equal(full.completedCount, 13)
})

test('repeat reads do not complete a city, cross-city reads and creations count for their own cities', () => {
  const a = { 'read:suzhou-kunqu': 30, 'visit:suzhou': 40, 'read:invalid': 55 }
  const b = { 'read:suzhou-kunqu': 20, 'create:xuzhou': 18, 'visit:nanjing': -1 }
  assert.deepEqual(mergeMarks(a,b), mergeMarks(b,a))
  const partial = computePassportSummary(mergeMarks(a, b, a))
  assert.equal(partial.stampedCount, 2)
  assert.equal(partial.completedCount, 1)
  assert.equal(partial.totalReads, 1)
  assert.equal(partial.cityCards.find(c => c.name === '苏州').stampDate, 20)
  assert.equal(computePassportSummary(mergeMarks(a, b, { 'read:suzhou-tea': 56 })).completedCount, 2)
})

test('prior local records are preserved, unknown entries and malformed dates are ignored', () => {
  const old = { visitedCities: { suzhou: 13 }, creations: { suzhou: 3 }, readItems: { 'suzhou-tea': { at: 21 } } }
  assert.deepEqual(legacyMarks(old), { 'visit:suzhou': 13, 'create:suzhou': 13, 'read:suzhou-tea': 21 })
  assert.deepEqual(mergeMarks(null, 9, { 'read:suzhou-tea': 'bad', 'visit:wrong': 24, 'visit:suzhou': Number.MAX_SAFE_INTEGER }), {})
})
