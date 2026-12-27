import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cities, items } from '../../../../apps/web/src/data/atlas/content.js'
import { pavilions } from '../../../../apps/web/src/data/atlas/pavilions.js'
import { catalogueFor } from '../../../../apps/web/src/data/atlas/pavilionCatalogue.js'
import { disc, film } from '../../../../apps/web/src/data/atlas/xuzhouPavilion.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
const PUBLIC_DIR = join(ROOT, 'apps/web/public')
const args = process.argv.slice(2)
const cityArg = (args.find(a => a.startsWith('--city=')) || '--city=all').split('=')[1]
const checkFonts = args.includes('--check-fonts')
const asJson = args.includes('--json')

const itemById = new Map(items.map(i => [i.id, i]))
const targetCities = cityArg === 'all' ? cities : cities.filter(c => c.id === cityArg)
if (!targetCities.length) {
  console.error(`Unknown city "${cityArg}". Valid IDs: ${cities.map(c => c.id).join(', ')}`)
  process.exit(2)
}

const errors = []
const warnings = []
const cityReports = []

function checkAsset(label, src) {
  if (!src || typeof src !== 'string') {
    errors.push(`${label}: missing src`)
    return
  }
  if (src.startsWith('/')) {
    const filePath = join(PUBLIC_DIR, src.slice(1))
    if (!existsSync(filePath)) {
      errors.push(`${label}: missing public asset ${src}`)
    } else if (statSync(filePath).size === 0) {
      errors.push(`${label}: empty public asset ${src}`)
    }
  }
}

for (const city of targetCities) {
  const hall = pavilions[city.id]
  if (!hall) {
    errors.push(`${city.id}: missing pavilion metadata in pavilions.js`)
    continue
  }
  const exhibits = catalogueFor(city.id)
  if (exhibits.length !== 4) {
    errors.push(`${city.id}: expected 4 exhibits, got ${exhibits.length}`)
  }
  let viewCount = 0
  for (const ex of exhibits) {
    const atlasItemId = ex.atlas?.query?.item
    const linked = itemById.get(atlasItemId)
    if (!linked || linked.cityId !== city.id) {
      errors.push(`${city.id}/${ex.id}: invalid atlas link "${atlasItemId}"`)
    }
    if (!ex.design?.query?.prompt?.includes(ex.title)) {
      errors.push(`${city.id}/${ex.id}: design prompt does not include title "${ex.title}"`)
    }
    if (!Array.isArray(ex.views) || ex.views.length !== 2) {
      errors.push(`${city.id}/${ex.id}: expected 2 views, got ${ex.views?.length ?? 0}`)
      continue
    }
    if (ex.views[0].media?.src && ex.views[0].media.src === ex.views[1].media?.src) {
      errors.push(`${city.id}/${ex.id}: two views reuse identical image ${ex.views[0].media.src}`)
    }
    for (const view of ex.views) {
      viewCount++
      const label = `${city.id}/${ex.title}/${view.name}`
      checkAsset(label, view.media?.src)
      if (!view.media?.alt?.trim()) errors.push(`${label}: missing alt`)
      if (!view.media?.credit?.trim()) errors.push(`${label}: missing credit`)
      const isOriginalIllustration = !view.media?.sourceUrl && /原创|示意|江苏文创/.test(view.media?.credit || '')
      if (!isOriginalIllustration && !view.media?.license?.trim()) errors.push(`${label}: missing license`)
    }
  }
  if (city.id === 'xuzhou') {
    checkAsset('xuzhou/disc', disc?.src)
    if (!disc?.credit?.trim()) errors.push('xuzhou/disc: missing credit')
    if (film.photos.length < 24) errors.push(`xuzhou/film: expected >=24 photos, got ${film.photos.length}`)
    for (const p of film.photos) {
      if (!p.credit?.trim()) errors.push(`xuzhou/film/${p.id}: missing credit`)
    }
  }
  cityReports.push({ city: city.id, name: city.name, title: hall.title, exhibits: exhibits.length, views: viewCount })
}

let fontCheck = null
if (checkFonts) {
  const subset = new Set([
    ...readFileSync(join(PUBLIC_DIR, 'fonts/display-characters.txt'), 'utf8'),
    ...readFileSync(join(PUBLIC_DIR, 'fonts/chapter-characters.txt'), 'utf8'),
    ...readFileSync(join(PUBLIC_DIR, 'fonts/profile-characters.txt'), 'utf8'),
  ])
  const missingGlyphs = []
  for (const c of targetCities) {
    const text = c.name + (pavilions[c.id]?.title || '')
    const missing = [...new Set([...text].filter(ch => /[\u4e00-\u9fff]/.test(ch) && !subset.has(ch)))]
    if (missing.length) {
      missingGlyphs.push({ city: c.id, title: pavilions[c.id]?.title, missing })
      warnings.push(`Font subset missing glyphs for ${c.name}「${pavilions[c.id]?.title}」: ${missing.join('、')} (fallback to --brand-serif advised)`)
    }
  }
  fontCheck = { checkedCities: targetCities.length, missingGlyphs }
}

const report = {
  skill: 'atlas-pavilion-audit',
  city: cityArg,
  timestamp: new Date().toISOString(),
  passed: errors.length === 0,
  totals: {
    cities: cityReports.length,
    exhibits: cityReports.reduce((s, r) => s + r.exhibits, 0),
    views: cityReports.reduce((s, r) => s + r.views, 0),
    errors: errors.length,
    warnings: warnings.length,
  },
  cities: cityReports,
  ...(fontCheck ? { fontCheck } : {}),
  errors,
  warnings,
}

if (asJson) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log(`[atlas-pavilion-audit] cities=${report.totals.cities}  exhibits=${report.totals.exhibits}  views=${report.totals.views}  errors=${errors.length}  warnings=${warnings.length}`)
  for (const r of cityReports) {
    console.log(`  - ${r.name} (${r.city}) 「${r.title}」: ${r.exhibits} 主题 / ${r.views} 展图`)
  }
  for (const w of warnings) console.log(`  [WARN] ${w}`)
  for (const e of errors) console.error(`  [ERROR] ${e}`)
}

if (errors.length) process.exit(1)
