import test from 'node:test'
import assert from 'node:assert/strict'
import { cities, items } from './content.js'
import {
  ATLAS_MOODS, ATLAS_MOOD_ORDER, SHICHEN, WATERFRONT_LANTERN_CITIES,
  getShichen, isValidMood, loadSavedMood, resolveMood, saveMood,
} from './lighting.js'
import {
  ATLAS_SEASONS, SEASON_ORDER, isValidSeason, resolveSeason, seasonIdFromLabel,
} from './seasons.js'
import {
  SOLAR_TERMS, getDayInSolarTerm, getSolarTermById, getSolarTermByIndex,
  getSolarTermIndex, getTodayAlmanac,
} from './solar-terms.js'

test('all 24 solar terms cover all 13 Jiangsu cities and reference valid atlas entries', () => {
  assert.equal(SOLAR_TERMS.length, 24)
  assert.equal(new Set(SOLAR_TERMS.map(t => t.id)).size, 24)
  assert.equal(new Set(SOLAR_TERMS.map(t => t.name)).size, 24)

  const coveredCities = new Set()
  for (let i = 0; i < SOLAR_TERMS.length; i++) {
    const term = getSolarTermByIndex(i)
    const city = cities.find(c => c.id === term.cityId)
    const item = items.find(entry => entry.id === term.itemId)
    assert.ok(city, `missing city for ${term.id}: ${term.cityId}`)
    assert.ok(item, `missing item for ${term.id}: ${term.itemId}`)
    assert.equal(item.cityId, term.cityId)
    assert.ok(isValidMood(term.mood), `invalid mood for ${term.id}: ${term.mood}`)
    assert.equal(term.poem.length, 2)
    assert.ok(term.prompt.length >= 20)
    assert.equal(term.designRoute.path, '/design')
    assert.equal(term.designRoute.query.city, term.cityId)
    assert.equal(term.designRoute.query.item, term.itemId)
    assert.equal(term.atlasRoute.query.atlas, '1')
    coveredCities.add(term.cityId)
  }
  assert.equal(coveredCities.size, 13, 'all 13 Jiangsu cities should appear across the 24 solar terms')
})

test('signature Jiangsu seasonal pairings resolve on expected calendar dates', () => {
  const cases = [
    [new Date(2026, 3, 5, 12, 0), 'qingming', 'suzhou', 'suzhou-tea'],
    [new Date(2026, 5, 10, 12, 0), 'mangzhong', 'xuzhou', 'xuzhou-sachet'],
    [new Date(2026, 5, 25, 12, 0), 'xiazhi', 'suzhou', 'suzhou-humble-garden'],
    [new Date(2026, 9, 26, 12, 0), 'shuangjiang', 'taizhou', 'taizhou-water-town'],
    [new Date(2026, 11, 27, 17, 44), 'dongzhi', 'suzhou', 'suzhou-water-lanes'],
  ]
  for (const [date, termId, cityId, itemId] of cases) {
    const almanac = getTodayAlmanac(date)
    assert.equal(almanac.term.id, termId, `expected ${termId} on ${date.toDateString()}, got ${almanac.term.id}`)
    assert.equal(almanac.term.cityId, cityId)
    assert.equal(almanac.term.itemId, itemId)
    assert.ok(almanac.dayInTerm >= 1 && almanac.dayInTerm <= 16)
  }
  assert.equal(getSolarTermById('qingming').name, '清明')
  assert.equal(getSolarTermById('missing'), null)
  assert.equal(getSolarTermIndex(new Date(2026, 1, 5, 12, 0)), 0)
  assert.ok(getDayInSolarTerm(new Date(2026, 11, 27, 12, 0)) >= 5)
})

test('12 shichen and 4 atlas lighting presets are complete and resilient', () => {
  assert.equal(SHICHEN.length, 12)
  assert.deepEqual(ATLAS_MOOD_ORDER, ['dawn', 'noon', 'dusk', 'night'])
  assert.equal(getShichen(new Date(2026, 11, 27, 6, 0)).mood, 'dawn')
  assert.equal(getShichen(new Date(2026, 11, 27, 12, 0)).mood, 'noon')
  assert.equal(getShichen(new Date(2026, 11, 27, 17, 44)).name, '酉时')
  assert.equal(getShichen(new Date(2026, 11, 27, 17, 44)).mood, 'dusk')
  assert.equal(getShichen(new Date(2026, 11, 27, 21, 30)).mood, 'night')
  assert.equal(getShichen(new Date(2026, 11, 27, 0, 15)).name, '子时')

  for (const id of ATLAS_MOOD_ORDER) {
    const mood = ATLAS_MOODS[id]
    assert.equal(mood.id, id)
    assert.equal(mood.land.palette.length, 4)
    assert.equal(mood.sun.position.length, 3)
    assert.equal(mood.water.lightDir.length, 3)
  }
  assert.equal(ATLAS_MOODS.night.isDark, true)
  assert.equal(ATLAS_MOODS.night.lantern.intensity, 1)
  assert.equal(ATLAS_MOODS.noon.lantern.intensity, 0)
  for (const cityId of WATERFRONT_LANTERN_CITIES) {
    assert.ok(cities.some(c => c.id === cityId))
  }

  assert.equal(resolveMood('unknown').id, 'noon')
  assert.equal(loadSavedMood(undefined), null)
  const mem = new Map()
  const mockStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }
  saveMood(mockStorage, 'night')
  assert.equal(loadSavedMood(mockStorage), 'night')
  saveMood(mockStorage, 'invalid')
  assert.equal(loadSavedMood(mockStorage), 'night')
})

test('four seasonal ambient presets map cleanly to all 24 solar terms', () => {
  assert.deepEqual(SEASON_ORDER, ['spring', 'summer', 'autumn', 'winter'])
  for (const id of [...SEASON_ORDER, 'none']) {
    assert.ok(isValidSeason(id))
    assert.equal(resolveSeason(id).id, id)
  }
  assert.equal(isValidSeason('monsoon'), false)
  assert.equal(resolveSeason('unknown').id, 'none')
  assert.equal(seasonIdFromLabel('秋'), 'autumn')
  assert.equal(seasonIdFromLabel('冬'), 'winter')
  assert.equal(ATLAS_SEASONS.autumn.title, '落叶')
  assert.ok(ATLAS_SEASONS.autumn.landTint)
  assert.equal(ATLAS_SEASONS.none.landTint, null)

  for (const term of SOLAR_TERMS) {
    const seasonId = seasonIdFromLabel(term.season)
    assert.ok(SEASON_ORDER.includes(seasonId), `expected valid season for ${term.id}`)
  }
})
