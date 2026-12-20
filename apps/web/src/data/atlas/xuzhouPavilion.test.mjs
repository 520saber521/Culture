import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { disc, exhibits, film, selectExhibit } from './xuzhouPavilion.js'
import { atlasSource } from './inspiration.js'

function localSize(src) {
  assert.match(src, /^\/(exhibitions|images)\//)
  return statSync(new URL('../../../public' + src, import.meta.url)).size
}

test('each pavilion topic opens the corresponding Xuzhou atlas entry and design prompt', () => {
  assert.equal(new Set(exhibits.map(entry => entry.id)).size, 4)
  assert.equal(selectExhibit('unknown'), exhibits[0])
  for (const entry of exhibits) {
    assert.equal(selectExhibit(entry.id), entry)
    const source = atlasSource(entry.design.query.item, entry.design.query.city)
    assert.equal(source.cityId, 'xuzhou')
    assert.equal(source.label, '徐州 · ' + entry.atlasTitle)
    assert.deepEqual(source.to, entry.atlas)
    assert.ok(entry.design.query.prompt.includes(entry.title))
    assert.equal(new Set(entry.views.map(v => v.media.src)).size, 2)
  }
})

test('pavilion assets are local and retain photo credits', () => {
  for (const media of [disc, ...exhibits.flatMap(entry => entry.views.map(view => view.media))]) {
    assert.ok(localSize(media.src) > 0)
    assert.ok(media.alt && media.credit && media.license && media.licenseUrl && media.sourceUrl)
  }
  assert.equal(new Set(film.photos.map(photo => photo.sourceUrl)).size, 24)
  assert.ok(film.photos.every(photo => photo.credit))
  assert.ok(localSize(film.src) > 0)
})
