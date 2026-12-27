import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { items } from './atlas/content.js'
import { getMedia } from './atlas/visuals.js'
import { catalogueMedia, catalogueFigures, celebrityGallery } from './assets.config.js'
import { heritageCatalogGuide, artsCatalogGuide, celebritiesCatalogGuide } from './cultureCatalogGuides.js'
import { cityGuidesById } from './cultureCityGuide.js'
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

test('all 104 atlas articles have multi-paragraph depth and at least 2 verified local images', () => {
  assert.equal(items.length, 104)
  for (const item of items) {
    const paragraphs = item.body.filter(p => !p.startsWith('细读这项文化，可以从三个角度开始'))
    assert.ok(paragraphs.length >= 4, `${item.id}: expected >=4 essay paragraphs, got ${paragraphs.length}`)
    const charCount = paragraphs.join('').length
    assert.ok(charCount >= 300, `${item.id}: essay too short (${charCount} chars)`)
    const overview = getMedia(item.id, 'overview')
    const detail = getMedia(item.id, 'detail')
    assertLocalAsset(overview?.src, `${item.id}:overview`)
    assertLocalAsset(detail?.src, `${item.id}:detail`)
  }
})

test('all 13 city guides carry multi-paragraph essays, tips, and explicit cover & detail media assets', () => {
  const allGuides = Object.values(cityGuidesById).flat()
  assert.equal(allGuides.length, 105)
  assert.ok(cultureMediaAssets['culture:hero']?.src)
  assertLocalAsset(cultureMediaAssets['culture:hero'].src, 'culture:hero')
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

test('all heritage, arts, and celebrity articles have rich prose and multiple verified local images', () => {
  assert.ok(heritageCatalogGuide.length >= 26)
  for (const item of heritageCatalogGuide) {
    const text = (item.content || item.description || '').trim()
    assert.ok(text.length >= 280, `heritage ${item.name}: text too short (${text.length})`)
    assert.ok(item.features?.length >= 3, `heritage ${item.name}: missing features`)
    assert.ok(item.history?.length >= 40, `heritage ${item.name}: missing history`)
    const cover = catalogueMedia(item.atlasId || item.name, 'overview')
    assertLocalAsset(cover?.src, `heritage cover ${item.name}`)
    const figs = catalogueFigures(item)
    assert.ok(figs.length >= 1, `heritage ${item.name}: expected >=1 extra figure`)
    for (const f of figs) assertLocalAsset(f.src, `heritage fig ${item.name}`)
  }

  assert.ok(artsCatalogGuide.length >= 20)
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

  assert.ok(celebritiesCatalogGuide.length >= 17)
  for (const person of celebritiesCatalogGuide) {
    assert.ok(person.description.length >= 260, `celebrity ${person.name}: bio too short (${person.description.length})`)
    assert.ok(person.achievements?.length >= 3, `celebrity ${person.name}: missing achievements`)
    const cover = catalogueMedia(person.name) || catalogueMedia(person.atlasId)
    assertLocalAsset(cover?.src, `celebrity cover ${person.name}`)
    const gallery = celebrityGallery(person)
    assert.ok(gallery.length >= 2, `celebrity ${person.name}: expected >=2 gallery images, got ${gallery.length}`)
    for (const g of gallery) assertLocalAsset(g.src, `celebrity gallery ${person.name}`)
  }
})

test('all 15 curated news articles and 16 references have rich text and valid local images', () => {
  assert.ok(curatedNewsArticles.length >= 15)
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

test('all 52 digital pavilion exhibits carry deep paragraphs and extra local gallery photos', () => {
  const cityIds = ['nanjing','suzhou','wuxi','xuzhou','changzhou','nantong','lianyungang','huaian','yancheng','yangzhou','zhenjiang','taizhou','suqian']
  for (const cityId of cityIds) {
    const exhibits = catalogueFor(cityId)
    assert.equal(exhibits.length, 4)
    for (const ex of exhibits) {
      assert.ok(ex.paragraphs?.length >= 4, `pavilion ${cityId}/${ex.id}: expected >=4 paragraphs`)
      assert.ok(ex.extraGallery?.length >= 2, `pavilion ${cityId}/${ex.id}: expected >=2 extra gallery images`)
      for (const extra of ex.extraGallery) assertLocalAsset(extra.media?.src, `pavilion extra ${cityId}/${ex.id}`)
    }
  }
})
