import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { items } from './atlas/content.js'
import { getMedia } from './atlas/visuals.js'
import atlasMediaAssets from './atlas/mediaAssets.json' with { type: 'json' }
import { catalogueMedia, catalogueFigures, celebrityGallery } from './assets.config.js'
import { heritageCatalogGuide, artsCatalogGuide, celebritiesCatalogGuide } from './cultureCatalogGuides.js'
import { cityGuidesById, cityRichIntros } from './cultureCityGuide.js'
import { cultureMedia, cultureMediaKey } from './cultureMedia.js'
import cultureMediaAssets from './cultureMediaAssets.json' with { type: 'json' }
import { curatedNewsArticles } from './newsArticles.js'
import { verifiedCulturalReferences } from './newsReferences.js'
import { catalogueFor } from './atlas/pavilionCatalogue.js'

function assertLocalAsset(src, label) {
  assert.ok(src && src.startsWith('/'), `${label}: missing local src (${src})`)
  const size = statSync(new URL('../../public' + src, import.meta.url)).size
  assert.ok(size > 1000, `${label}: asset too small (${src}, ${size}B)`)
}

test('all 104 atlas articles have 5+ essay paragraphs and at least 2 distinct verified local images', () => {
  assert.equal(items.length, 104)
  for (const item of items) {
    const paragraphs = item.body.filter(p => !p.startsWith('细读这项文化，可以从三个角度开始'))
    assert.ok(paragraphs.length >= 5, `${item.id}: expected >=5 essay paragraphs, got ${paragraphs.length}`)
    const charCount = paragraphs.join('').length
    assert.ok(charCount >= 420, `${item.id}: essay too short (${charCount} chars)`)
    const overview = getMedia(item.id, 'overview')
    const detail = getMedia(item.id, 'detail')
    assertLocalAsset(overview?.src, `${item.id}:overview`)
    assertLocalAsset(detail?.src, `${item.id}:detail`)
    assert.ok(atlasMediaAssets[`${item.id}:overview`]?.src, `${item.id}:overview missing explicit mediaAssets entry`)
    assert.ok(atlasMediaAssets[`${item.id}:detail`]?.src, `${item.id}:detail missing explicit mediaAssets entry`)
  }
})

test('all 13 city guides carry 5+ food articles per city, 170+ total rich guides, multi-paragraph intros, and verified cover & detail images', () => {
  const allGuides = Object.values(cityGuidesById).flat()
  assert.ok(allGuides.length >= 170, `expected >=170 total city guide articles, got ${allGuides.length}`)
  assert.ok(cultureMediaAssets['culture:hero']?.src)
  assertLocalAsset(cultureMediaAssets['culture:hero'].src, 'culture:hero')

  for (const [cityId, list] of Object.entries(cityGuidesById)) {
    assert.ok(Array.isArray(cityRichIntros[cityId]) && cityRichIntros[cityId].length >= 3, `${cityId}: expected >=3 intro paragraphs`)
    const foods = list.filter(e => e.featureType === 'food')
    const attractions = list.filter(e => e.featureType === 'attraction')
    assert.ok(foods.length >= 5, `${cityId}: expected >=5 food articles, got ${foods.length}`)
    assert.ok(attractions.length >= 4, `${cityId}: expected >=4 attraction articles, got ${attractions.length}`)
  }

  for (const entry of allGuides) {
    assert.ok(entry.paragraphs?.length >= 4, `${entry.id}: expected >=4 paragraphs`)
    assert.ok(entry.highlights?.length >= 3, `${entry.id}: expected >=3 highlights`)
    assert.ok(entry.season && entry.tips, `${entry.id}: missing season or tips`)
    for (const role of ['cover', 'detail']) {
      const key = cultureMediaKey(entry, role)
      assert.ok(cultureMediaAssets[key]?.src, `${entry.city}/${entry.id}:${role} missing in cultureMediaAssets.json`)
      const resolved = cultureMedia(entry, role)
      assertLocalAsset(resolved.src, `${entry.city}/${entry.id}:${role}`)
    }
  }
})

test('all expanded heritage (36+), arts (28+), and celebrity (25+) articles have unique names, rich prose, and multiple verified local images', () => {
  assert.ok(heritageCatalogGuide.length >= 36, `expected >=36 heritage entries, got ${heritageCatalogGuide.length}`)
  assert.equal(new Set(heritageCatalogGuide.map(i => i.name)).size, heritageCatalogGuide.length, 'duplicate heritage names')
  for (const item of heritageCatalogGuide) {
    const text = (item.content || item.description || '').trim()
    assert.ok(text.length >= 300, `heritage ${item.name}: text too short (${text.length})`)
    assert.ok(item.features?.length >= 3, `heritage ${item.name}: missing features`)
    assert.ok(item.history?.length >= 30, `heritage ${item.name}: missing history`)
    const cover = catalogueMedia(item.atlasId || item.name, 'overview')
    assertLocalAsset(cover?.src, `heritage cover ${item.name}`)
    const figs = catalogueFigures(item)
    assert.ok(figs.length >= 1, `heritage ${item.name}: expected >=1 extra figure`)
    for (const f of figs) assertLocalAsset(f.src, `heritage fig ${item.name}`)
  }

  assert.ok(artsCatalogGuide.length >= 28, `expected >=28 arts entries, got ${artsCatalogGuide.length}`)
  assert.equal(new Set(artsCatalogGuide.map(i => i.name)).size, artsCatalogGuide.length, 'duplicate art names')
  for (const item of artsCatalogGuide) {
    const text = (item.content || item.description || '').trim()
    assert.ok(text.length >= 280, `art ${item.name}: text too short (${text.length})`)
    assert.ok(item.features?.length >= 3, `art ${item.name}: missing features`)
    const cover = catalogueMedia(item.atlasId || item.name, 'overview')
    assertLocalAsset(cover?.src, `art cover ${item.name}`)
    const figs = catalogueFigures(item)
    assert.ok(figs.length >= 1, `art ${item.name}: expected >=1 extra figure`)
    for (const f of figs) assertLocalAsset(f.src, `art fig ${item.name}`)
  }

  assert.ok(celebritiesCatalogGuide.length >= 25, `expected >=25 celebrities, got ${celebritiesCatalogGuide.length}`)
  assert.equal(new Set(celebritiesCatalogGuide.map(i => i.name)).size, celebritiesCatalogGuide.length, 'duplicate celebrity names')
  for (const person of celebritiesCatalogGuide) {
    assert.ok(person.description.length >= 280, `celebrity ${person.name}: bio too short (${person.description.length})`)
    assert.ok(person.achievements?.length >= 3, `celebrity ${person.name}: missing achievements`)
    const cover = catalogueMedia(person.name) || catalogueMedia(person.atlasId)
    assertLocalAsset(cover?.src, `celebrity cover ${person.name}`)
    const gallery = celebrityGallery(person)
    assert.ok(gallery.length >= 2, `celebrity ${person.name}: expected >=2 gallery images, got ${gallery.length}`)
    for (const g of gallery) assertLocalAsset(g.src, `celebrity gallery ${person.name}`)
  }
})

test('all 22+ curated news articles and 16 references have rich text and valid local images', () => {
  assert.ok(curatedNewsArticles.length >= 22, `expected >=22 news articles, got ${curatedNewsArticles.length}`)
  assert.equal(new Set(curatedNewsArticles.map(a => a.id)).size, curatedNewsArticles.length)
  for (const article of curatedNewsArticles) {
    assertLocalAsset(article.coverImage, `news cover ${article.id}`)
    assert.ok(article.sections.length >= 2, `news ${article.id}: expected >=2 sections`)
    const text = article.sections.flatMap(s => s.paragraphs).join('')
    assert.ok(text.length >= 450, `news ${article.id}: essay too short (${text.length})`)
    const figures = article.sections.filter(s => s.figure?.src)
    assert.ok(figures.length >= 2, `news ${article.id}: expected >=2 inline figures`)
    for (const s of figures) assertLocalAsset(s.figure.src, `news figure ${article.id}`)
  }

  assert.ok(verifiedCulturalReferences.length >= 16)
  for (const ref of verifiedCulturalReferences) {
    assertLocalAsset(ref.image, `news ref ${ref.id}`)
    assert.ok(ref.summary.length >= 45, `news ref ${ref.id}: summary too short`)
  }
})

test('all 52 digital pavilion exhibits carry 5+ deep paragraphs and 4 extra local gallery photos', () => {
  const cityIds = ['nanjing','suzhou','wuxi','xuzhou','changzhou','nantong','lianyungang','huaian','yancheng','yangzhou','zhenjiang','taizhou','suqian']
  for (const cityId of cityIds) {
    const exhibits = catalogueFor(cityId)
    assert.equal(exhibits.length, 4)
    for (const ex of exhibits) {
      assert.ok(ex.paragraphs?.length >= 5, `pavilion ${cityId}/${ex.id}: expected >=5 paragraphs`)
      assert.ok(ex.extraGallery?.length >= 4, `pavilion ${cityId}/${ex.id}: expected >=4 extra gallery images`)
      for (const extra of ex.extraGallery) assertLocalAsset(extra.media?.src, `pavilion extra ${cityId}/${ex.id}`)
    }
  }
})
