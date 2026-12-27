import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cities } from './atlas/content.js'
import { pavilions } from './atlas/pavilions.js'

const WEB_ROOT = fileURLToPath(new URL('../..', import.meta.url))
const SRC_ROOT = join(WEB_ROOT, 'src')
const FONTS_ROOT = join(WEB_ROOT, 'public/fonts')

function walkFiles(dir, exts) {
  const out = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) {
      if (entry === '__tests__') continue
      out.push(...walkFiles(full, exts))
    } else if (exts.some(ext => entry.endsWith(ext))) {
      out.push(full)
    }
  }
  return out
}

const displayChars = new Set(readFileSync(join(FONTS_ROOT, 'display-characters.txt'), 'utf8'))

test('brand.css chains Jiangnan Display and Jiangnan Chapters for --brand-display', () => {
  const brandCss = readFileSync(join(SRC_ROOT, 'styles/brand.css'), 'utf8')
  assert.match(brandCss, /--brand-display:\s*"Jiangnan Display",\s*"Jiangnan Chapters"/)
  assert.ok(statSync(join(FONTS_ROOT, 'jiangnan-display.woff2')).size > 50_000)
})

test('display-characters.txt covers all 13 city names and 13 digital pavilion titles', () => {
  for (const city of cities) {
    const hall = pavilions[city.id]
    assert.ok(hall, `Missing pavilion for ${city.id}`)
    for (const ch of city.name + hall.title) {
      assert.ok(displayChars.has(ch), `display-characters.txt missing "${ch}" from ${city.name}/${hall.title}`)
    }
  }
})

test('all production BrandButton labels use brush font (no serif prop) and are covered by display-characters.txt', () => {
  const vueFiles = [
    ...walkFiles(join(SRC_ROOT, 'views'), ['.vue']),
    ...walkFiles(join(SRC_ROOT, 'components'), ['.vue']),
  ]
  for (const file of vueFiles) {
    const content = readFileSync(file, 'utf8')
    const rel = relative(SRC_ROOT, file)
    assert.doesNotMatch(
      content,
      /<BrandButton[^>]*\bserif\b[^>]*>/,
      `${rel} must not override BrandButton to serif`,
    )
    for (const match of content.matchAll(/<BrandButton[^>]*>([\s\S]*?)<\/BrandButton>/g)) {
      const body = match[1].replace(/\s+/g, ' ').trim()
      const literals = body.includes('{{')
        ? [...body.matchAll(/['"]([^'"]+)['"]/g)].map(m => m[1])
        : [body]
      for (const text of literals) {
        for (const ch of text) {
          if (ch === ' ') continue
          assert.ok(
            displayChars.has(ch),
            `display-characters.txt missing "${ch}" used in BrandButton "${text}" (${rel})`,
          )
        }
      }
    }
  }
})

test('no hardcoded system CJK font stacks leak outside brand.css', () => {
  const files = walkFiles(SRC_ROOT, ['.vue', '.css'])
  for (const file of files) {
    const rel = relative(SRC_ROOT, file).replace(/\\/g, '/')
    if (rel === 'styles/brand.css') continue
    const content = readFileSync(file, 'utf8')
    assert.doesNotMatch(
      content,
      /STSong|SimSun|STKaiti|微软雅黑|Microsoft YaHei/,
      `${rel} should use semantic typography tokens from brand.css`,
    )
  }
})
