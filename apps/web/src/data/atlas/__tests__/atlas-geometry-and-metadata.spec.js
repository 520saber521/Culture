import { describe, expect, it } from 'vitest'
import { cultureChapters } from '../../cultureChapters.js'
import { carrierLabelMap, culturalElementLibrary } from '../../creativeWorkbench.js'
import { mediaFallback } from '../../assets.config.js'
import { cityMuseums, museumInvitations, museumsForCity } from '../museums.js'
import { landmarks } from '../landmarks.js'
import { layoutLandmarks } from '../landmark-layout.js'
import { layoutCityLabels } from '../city-label-layout.js'
import { waterStories } from '../water-stories.js'
import { bounds, cityIds, cityViewBox, mapViewBox, project, regions } from '../geometry.js'
import { ATLAS_MOODS, ATLAS_MOOD_ORDER, SHICHEN, getShichen, resolveMood } from '../lighting.js'
import { waterBodies, waterLines } from '../water.js'
import { entryMediaSlots } from '../mediaSlots.js'
import { cities } from '../content.js'

describe('Atlas geometry, lighting, museums, landmarks & creative metadata', () => {
  it('covers all 13 Jiangsu cities across geometry regions, museums, landmarks, and invitations', () => {
    expect(Object.keys(cityIds)).toHaveLength(13)
    expect(regions).toHaveLength(13)
    expect(cityMuseums).toHaveLength(13)
    expect(Object.keys(landmarks)).toHaveLength(13)
    expect(Object.keys(museumInvitations)).toHaveLength(13)

    for (const city of cities) {
      expect(museumsForCity(city.id).length).toBeGreaterThanOrEqual(1)
      expect(museumsForCity(city.name).length).toBeGreaterThanOrEqual(1)
      expect(landmarks[city.id].name).toBeTruthy()
      expect(landmarks[city.id].source).toMatch(/^https?:\/\//)
      expect(cityViewBox(city.id).split(' ')).toHaveLength(4)
    }
    expect(mapViewBox.split(' ')).toHaveLength(4)
    expect(bounds.maxX).toBeGreaterThan(bounds.minX)
    expect(project([119.25, 33])).toEqual([0, 0])
  })

  it('computes deterministic non-NaN landmark and city-label layouts inside viewport bounds', () => {
    const anchors = [
      { id: 'nanjing', x: 180, y: 200, width: 48, height: 22 },
      { id: 'zhenjiang', x: 192, y: 205, width: 48, height: 22 },
      { id: 'yangzhou', x: 190, y: 190, width: 48, height: 22 },
    ]
    const placedLandmarks = layoutLandmarks(anchors, 800, 600, 32)
    expect(placedLandmarks).toHaveLength(3)
    for (const item of placedLandmarks) {
      expect(item.x).toBeGreaterThanOrEqual(16)
      expect(item.x).toBeLessThanOrEqual(784)
      expect(item.y).toBeGreaterThanOrEqual(16)
      expect(item.y).toBeLessThanOrEqual(584)
    }

    const placedLabels = layoutCityLabels(anchors, 340, 280)
    expect(placedLabels.map(l => l.id)).toEqual(['nanjing', 'zhenjiang', 'yangzhou'])
    for (const l of placedLabels) {
      expect(Number.isFinite(l.x)).toBe(true)
      expect(Number.isFinite(l.y)).toBe(true)
    }
  })

  it('resolves all 12 shichen & 4 atmospheric moods and exposes water stories + hydro data', () => {
    expect(SHICHEN).toHaveLength(12)
    expect(ATLAS_MOOD_ORDER).toEqual(['dawn', 'noon', 'dusk', 'night'])
    expect(getShichen(new Date(2026, 0, 1, 12, 0)).id).toBe('wu')
    expect(getShichen(new Date(2026, 0, 1, 23, 30)).mood).toBe('night')
    for (const moodId of ATLAS_MOOD_ORDER) {
      const mood = resolveMood(moodId)
      expect(mood.id).toBe(ATLAS_MOODS[moodId].id)
      for (const token of ['river', 'riverDeep', 'lake', 'lakeDeep', 'canal', 'canalDeep', 'skyTint', 'bankTint', 'light', 'glintTint', 'channelMajor', 'channelMinor']) {
        expect(mood.water[token], `${moodId}.water.${token}`).toMatch(/^#[0-9a-f]{6}$/i)
      }
    }
    expect(resolveMood('unknown-mood').id).toBe('noon')

    expect(Object.keys(waterStories)).toEqual(['yangtze', 'taihu', 'canal'])
    const waterIds = new Set(waterBodies.map(body => body.id))
    for (const [id, story] of Object.entries(waterStories)) {
      expect(waterIds.has(id)).toBe(true)
      expect(story.name).toBeTruthy()
      expect(story.eyebrow).toBeTruthy()
      expect(story.title).toBeTruthy()
      expect(story.subtitle).toBeTruthy()
      expect(story.center).toHaveLength(2)
      expect(story.center.every(Number.isFinite)).toBe(true)
      expect(story.span).toHaveLength(2)
      expect(story.span.every(v => Number.isFinite(v) && v > 0)).toBe(true)
      expect(story.geography).toBeTruthy()
      expect(story.culture).toBeTruthy()
      expect(story.source).toMatch(/^https:\/\//)
    }
    expect(Object.keys(waterBodies).length).toBeGreaterThan(0)
    expect(typeof waterLines).toBe('object')
  })

  it('maintains valid cultural chapters, media fallback, workbench carriers, and media slots', () => {
    expect(cultureChapters).toHaveLength(5)
    expect(mediaFallback).toBeTruthy()
    expect(Object.keys(carrierLabelMap).length).toBeGreaterThanOrEqual(10)
    expect(culturalElementLibrary.length).toBeGreaterThanOrEqual(8)
    expect(Object.keys(entryMediaSlots).length).toBeGreaterThan(50)
  })
})
