import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { hallDirectory, trails, trailFor } from './pavilionTrails.js'
import { pavilionDiagrams } from './pavilionDiagrams.js'
import { cities } from './content.js'
import { pavilions } from './pavilions.js'
import { catalogueFor } from './pavilionCatalogue.js'
import { pavilionShots } from './pavilionShots.js'
import { cityStamps } from '../../utils/culturePassport.js'

function checkAsset(path) {
  assert.match(path, /^\/(images|exhibitions)\//)
  assert.ok(statSync(new URL('../../../public' + path, import.meta.url)).size > 0, path)
}

test('the thirteen city portraits have distinct exhibitions, local films and passport links', () => {
  assert.equal(Object.keys(pavilions).length, 13)
  assert.equal(new Set(Object.values(pavilions).map(hall => hall.title)).size, 13)
  for (const city of cities) {
    const hall = pavilions[city.id]
    assert.equal(hall.path, '/pavilion/' + city.id)
    assert.equal(hall.name, city.name)
    assert.equal(cityStamps.find(stamp => stamp.cityId === city.id).pavilionPath, hall.path)
    assert.ok(hall.preview && hall.lead && hall.video.startsWith('/exhibitions/' + city.id + '/'))
    checkAsset(hall.video)
    checkAsset('/images/atlas/' + city.id + '-hero.webp')
  }
})

for (const city of cities) {
  test(city.name + ' · exhibits, image credits and creation prompts stay with their city', () => {
    const topics = catalogueFor(city.id)
    assert.equal(topics.length, 4)
    assert.equal(new Set(topics.map(entry => entry.id)).size, topics.length)
    for (const entry of topics) {
      const item = city.items.find(item => item.id === entry.item)
      assert.equal(item.title, entry.atlasTitle)
      assert.equal(entry.atlas.query.city, city.id)
      assert.equal(entry.atlas.query.item, item.id)
      assert.equal(entry.design.query.city, city.id)
      assert.equal(entry.design.query.item, item.id)
      assert.ok(entry.design.query.prompt.includes(entry.title))
      assert.equal(new Set(entry.views.map(view => view.media.src)).size, 2)
      for (const { name, media, note } of entry.views) {
        checkAsset(media.src)
        assert.ok(name && media.alt && note && media.credit)
        if (media.credit.includes('AI 绘制')) assert.match(entry.place, /示意插画/)
        else if (media.credit.includes('原创图解')) {
          assert.equal(pavilionDiagrams[entry.item + ':' + media.kind], media)
          assert.match(entry.place, /示意图解/)
        } else assert.ok(media.sourceUrl && media.licenseUrl)
      }
    }
    if (city.id === 'xuzhou') return // The original film has a separate 24-photo manifest.
    const shots = pavilionShots(city.id)
    assert.equal(shots.length, 4)
    for (const { media, illustrated } of shots) {
      assert.ok(media.entryId.startsWith(city.id + '-'))
      assert.ok(illustrated || (media.sourceUrl && media.licenseUrl))
      checkAsset(media.src)
    }
  })
}

test('each topic has one trail and three related exhibits in other cities', () => {
  const all = hallDirectory.flatMap(hall => hall.stops)
  assert.equal(all.length, 52)
  const images = hallDirectory.flatMap(hall => catalogueFor(hall.id)
    .flatMap(topic => topic.views.map(view => view.media.src)))
  assert.equal(new Set(images).size, 104)
  assert.equal(trails.length, 13)
  assert.equal(new Set(trails.flatMap(trail => trail.stops)).size, all.length)
  for (const trail of trails) {
    assert.equal(trail.stops.length, 4)
    assert.equal(new Set(trail.stops.map(stop => stop.cityId)).size, 4)
    for (const stop of trail.stops) {
      assert.equal(trailFor(stop.cityId, stop.id), trail)
      assert.equal(stop.to.path, pavilions[stop.cityId].path)
      assert.equal(stop.to.query.exhibit, stop.id)
    }
  }
})
