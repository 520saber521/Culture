<template>
  <div ref="host" class="atlas-map" tabindex="-1" aria-label="江苏文化地图" :class="{ 'map-ready': ready, 'map-fallback': fallback, 'map-night': activeMood.isDark, [`map-mood-${activeMood.id}`]: true }">
    <canvas v-if="!fallback" ref="canvas" aria-hidden="true" @pointermove="pick" @pointerleave="clearHover" @pointercancel="clearHover" @click="pick($event, true)" />
    <svg v-if="fallback" ref="flatMap" class="flat-map" :viewBox="flatViewBox" aria-label="江苏十三市地图">
      <defs>
        <radialGradient id="flat-lantern-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffe7a6" stop-opacity="0.95" />
          <stop offset="45%" stop-color="#f3a241" stop-opacity="0.48" />
          <stop offset="100%" stop-color="#f3a241" stop-opacity="0" />
        </radialGradient>
      </defs>
      <path v-if="!waterFocus" :d="oceanPath" class="flat-ocean" :style="{ fill: activeMood.flat.ocean }" fill-rule="evenodd" />
      <path v-for="body in waterBodies.filter(b=>!b.detail)" :key="body.id" :d="waterPath(body.polygons)" class="flat-water" :style="{fill:activeMood.water[body.id==='canal'?'canal':body.seasonal?'seasonal':body.detail?'detail':body.kind]}" fill-rule="evenodd" />
      <path :d="waterPath(lakeIslands)" class="flat-islands" :style="{ fill: activeMood.flat.land, stroke: activeMood.flat.landStroke }" fill-rule="evenodd" />
      <path v-for="region in regions" :key="region.id" :d="waterPath(dryLand[region.id])" fill-rule="evenodd"
        class="flat-land"
        :class="{ highlighted: hover === region.id || selected === region.id, muted: counts && !counts[region.id] }"
        :style="{ fill: hover === region.id || selected === region.id ? activeMood.flat.landHighlight : counts && !counts[region.id] ? activeMood.flat.landMuted : activeMood.flat.land }"
        @pointerenter="emit('hover', region.id)" @pointerleave="emit('hover', null)" @click="choose(region.id,$event)" />
      <path v-for="body in waterBodies.filter(b=>b.detail)" :key="body.id" :d="waterPath(body.polygons)" class="flat-water" :style="{fill:activeMood.water[body.seasonal?'seasonal':body.detail?'detail':body.kind]}" fill-rule="evenodd" />
      <g v-for="(families,city) in waterLines" :key="city" class="flat-channels"><path v-for="(lines,family) in families" :key="family" :d="linePath(lines)" :class="family" :style="{stroke:activeMood.water[family==='seasonal'?'seasonal':family==='major'?'channelMajor':'channelMinor'] || activeMood.water.channel}" /></g>
      <path v-for="(lines,city) in landEdges" :key="`boundary-${city}`" :d="linePath(lines)" class="flat-boundary" :style="{ stroke: activeMood.flat.landStroke }" />
      <g v-if="activeMood.lantern.intensity > 0 && !waterFocus" class="flat-lanterns" aria-hidden="true">
        <g v-for="region in regions" :key="`lantern-${region.id}`" v-show="!counts || counts[region.id]">
          <circle :cx="landmarks[region.id].point[0]" :cy="-landmarks[region.id].point[1]" :r="7.5 * activeMood.lantern.intensity + 4" fill="url(#flat-lantern-glow)" :opacity="activeMood.lantern.intensity * 0.85" />
          <circle :cx="landmarks[region.id].point[0]" :cy="-landmarks[region.id].point[1]" r="1.4" fill="#fff2c2" :opacity="activeMood.lantern.intensity" />
        </g>
      </g>
      <path v-for="region in regions" :key="`hit-${region.id}`" :d="region.path" class="flat-hit" @pointerenter="emit('hover',region.id)" @pointerleave="emit('hover',null)" @click="choose(region.id,$event)" />
      <path v-for="body in waterBodies.filter(b=>waterStories[b.id])" :key="`water-hit-${body.id}`" :d="waterPath(body.polygons)" class="flat-water-hit" fill-rule="evenodd" @pointermove="showWaterTip(body.id,$event)" @pointerleave="clearHover" @click.stop="emit('water-select',body.id)" />
    </svg>
    <slot name="clouds" />
    <div v-show="labelsVisible" class="city-labels" role="group" aria-label="江苏十三市">
      <svg class="city-label-leaders" aria-hidden="true">
        <g v-for="label in cityLabels.filter(item => item.leader)" :key="label.id">
          <line :x1="label.anchorX" :y1="label.anchorY" :x2="label.leader.x" :y2="label.leader.y" />
          <circle :cx="label.anchorX" :cy="label.anchorY" r="1" />
        </g>
      </svg>
      <button v-for="label in cityLabels" :key="label.id" type="button" class="city-map-label"
        :class="{ 'label-highlighted': hover === label.id, 'label-muted': counts && !counts[label.id] }"
        :style="{ left: `${label.x}px`, top: `${label.y}px`, width: `${label.width}px`, height: `${label.height}px` }"
        :aria-label="`进入${label.name}文化展场`"
        @pointerenter="highlightLabel(label.id)" @pointerleave="clearLabel(label.id)"
        @focus="highlightLabel(label.id)" @blur="clearLabel(label.id)" @click.stop="choose(label.id, $event)">
        {{ label.name }}
      </button>
    </div>
    <div v-if="debugOcean && !fallback" v-show="active && phase === 'overview' && !waterFocus" ref="oceanPanel" class="ocean-panel" data-atlas-scroll />
    <span v-if="waterTip && active && phase === 'overview'" class="water-tip" :style="{left:`${tipPosition.x}px`,top:`${tipPosition.y}px`}" role="tooltip">{{ waterStories[waterTip].title }}<small>点击读水岸故事 ↗</small></span>
  </div>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { waterStories } from '@/data/atlas/water-stories'
import { regions, bounds, mapViewBox } from '@/data/atlas/geometry'
import { landmarks } from '@/data/atlas/landmarks'
import { layoutCityLabels } from '@/data/atlas/city-label-layout'
import { createWater, makeShapes, waterBodies, dryLand, lakeIslands, waterPath, waterStyle, waterLines, linePath, landEdges, hasRelief } from '@/data/atlas/water'
import { resolveMood, WATERFRONT_LANTERN_CITIES } from '@/data/atlas/lighting'
import { resolveSeason } from '@/data/atlas/seasons'
import oceanGeography from '@/data/atlas/ocean-geometry.json'
import { landmarkModels } from './atlas/landmark-models'
const props = defineProps({ active: Boolean, selected: String, hover: String, phase: String, counts: Object, recent: String, reduced: Boolean, waterFocus: String, mood: { type: String, default: 'noon' }, season: { type: String, default: 'none' } })
const emit = defineEmits(['select', 'hover', 'ready', 'water-select'])
const activeMood = computed(() => resolveMood(props.mood))
const activeSeason = computed(() => resolveSeason(props.season))
const waterTip=ref(null),tipPosition=ref({x:0,y:0})
const oceanPath = waterPath(oceanGeography.polygons)
const flatViewBox=computed(()=>{const f=waterStories[props.waterFocus];return f ? `${f.center[0]-f.span[0]/2} ${-f.center[1]-f.span[1]/2} ${f.span[0]} ${f.span[1]}` : mapViewBox})
function showWaterTip(id,event) {
  if(!props.active || props.phase!=='overview' || !waterStories[id]){waterTip.value=null;return}
  const rect=host.value.getBoundingClientRect()
  waterTip.value=id
  tipPosition.value={x:Math.max(8,Math.min(rect.width-166,event.clientX-rect.left+14)),y:Math.max(8,Math.min(rect.height-60,event.clientY-rect.top-60))}
}
const host = ref(null), canvas = ref(null), flatMap = ref(null), fallback = ref(false), ready = ref(false)
const cityLabels = shallowRef([])
const labelsVisible = computed(() => ready.value && props.active && props.phase === 'overview' && !props.waterFocus)
const debugOcean = import.meta.env.DEV && new URLSearchParams(window.location.search).get('waterDebug') === '1'
const oceanPanel = ref(null)
let T, renderer, scene, camera, observer, frame = 0, disposed = false, previous = 0, meshes = [], raycaster, pointer, target, started = false
let grainTexture = null, lanternTexture = null, lanternBeadGeometry = null
let skyLight = null, sunLight = null, islandsMesh = null, baseMeshes = []
let lanternLevel = 0, bloomBoost = 0, moodSnapped = false
let moodChangeElapsed = 0, lastMoodId = ''
let water = null, elapsed = 0, lastDraw = 0, pickMeshes = [], landMeshes = [], scratchColor, scratchTint, scratchVec
let ocean, stage, miniatures = [], unmountOceanControls, oceanOpacity = 1
let width = 1, height = 1, homeX = 0, homeY = 0, viewHeight = 500, zoom = 1
let cameraSouth = 225
const cameraElevation = 750
const overviewCameraSouth = () => width <= 720 ? 405 : 540
let labelPoint, layoutKey = ''
const midX = (bounds.minX + bounds.maxX) / 2, midY = (bounds.minY + bounds.maxY) / 2
function choose(id,event) {
  if (props.phase !== 'overview' || !props.active || props.waterFocus) return
  const rect = host.value.getBoundingClientRect()
  emit('select', { id, x: event ? event.clientX-rect.left : width/2, y: event ? event.clientY-rect.top : height/2 })
}
function highlightLabel(id) {
  waterTip.value = null
  water?.hover(null)
  ocean?.clearPointer()
  emit('hover', id)
  schedule()
}
function clearLabel(id) {
  if (props.hover === id) clearHover()
}
function placeLabels(projectPoint, landmarkBounds = []) {
  const rect = host.value.getBoundingClientRect()
  const obstacles = [...host.value.parentElement.querySelectorAll('.atlas-heading, .discovery-card, .theme-stories, .atlas-bottom, .roam-entry, .water-entries, .city-index-panel, .atmosphere-bar, .season-bar, .atlas-solar-popover')]
    .filter(element => element.getClientRects().length)
    .map(element => {
      const box = element.getBoundingClientRect()
      return { left: box.left - rect.left, right: box.right - rect.left, top: box.top - rect.top, bottom: box.bottom - rect.top }
    })
  obstacles.push(...landmarkBounds)
  const fontSize = width <= 720 ? 14 : 16
  const anchors = regions.map(region => {
    const footprint = landmarkBounds.find(box => box.id === region.id)
    const height = width <= 360 ? 26 : 30
    const labelWidth = Math.max(44, Math.ceil(region.name.length * fontSize * 1.12) + 4)
    const point = projectPoint(region.center)
    const side = landmarkModels[region.id]?.labelSide
    if (footprint && side === 'below') {
      point.x = (footprint.left + footprint.right) / 2
      point.y = footprint.bottom + height / 2 + 5
    } else if (footprint && side === 'right') {
      point.x = footprint.right + labelWidth / 2 + 5
      point.y = (footprint.top + footprint.bottom) / 2
    }
    return { id: region.id, name: region.name, ...point, footprint, width: labelWidth, height }
  })
  cityLabels.value = layoutCityLabels(anchors, width, height, obstacles)
}
function placeFlatLabels() {
  const matrix = flatMap.value?.getScreenCTM()
  if (!matrix || !labelsVisible.value) return
  const rect = host.value.getBoundingClientRect()
  placeLabels(([x, y]) => ({ x: matrix.a * x - matrix.c * y + matrix.e - rect.left,
    y: matrix.b * x - matrix.d * y + matrix.f - rect.top }))
}
function miniatureLabelObstacle({ mesh, id, body, profile, profilePitch }) {
  if (profile && Math.abs(profilePitch - Math.atan2(cameraSouth, cameraElevation)) < .0001) {
    const origin = labelPoint.setFromMatrixPosition(mesh.matrixWorld).project(camera)
    const x = (origin.x + 1) * width / 2, y = (1 - origin.y) * height / 2
    const scale = height / viewHeight * camera.zoom * body.scale.x
    const horizontal = profile[0], vertical = profile[silhouetteAxes.length / 2]
    return { id, left: x + horizontal.min * scale, right: x + horizontal.max * scale,
      top: y - vertical.max * scale, bottom: y - vertical.min * scale }
  }
  const { min, max } = mesh.geometry.boundingBox
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) {
        const point = labelPoint.set(x, y, z).applyMatrix4(mesh.matrixWorld).project(camera)
        const screenX = (point.x + 1) * width / 2
        const screenY = (1 - point.y) * height / 2
        box.left = Math.min(box.left, screenX)
        box.right = Math.max(box.right, screenX)
        box.top = Math.min(box.top, screenY)
        box.bottom = Math.max(box.bottom, screenY)
      }
    }
  }
  return { ...box, id }
}
function pick(event, click = false) {
  if (!renderer || props.phase !== 'overview' || !props.active) return
  const rect = canvas.value.getBoundingClientRect()
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2)
  raycaster.setFromCamera(pointer, camera)
  const hitLandmark = raycaster.intersectObjects(miniatures
    .filter(model => model.group.visible).map(model => model.mesh), false)[0]
  if (hitLandmark) {
    const city = hitLandmark.object.userData.id
    highlightLabel(city)
    if (click) choose(city, event)
    return
  }
  const waterHit=raycaster.intersectObjects(water?.meshes || [])[0]
  const oceanHit = ocean?.mesh.visible && !props.waterFocus && !props.reduced && !click && event.pointerType !== 'touch'
    ? raycaster.intersectObject(ocean.mesh)[0] : null
  const landHit=waterHit || oceanHit ? raycaster.intersectObjects(landMeshes)[0] : null
  const onWater=waterHit && (!landHit || waterHit.distance<landHit.distance)
  const onOcean = oceanHit && !onWater && (!landHit || oceanHit.distance < landHit.distance)
  if (onOcean) ocean.sample(oceanHit.point, elapsed)
  else if (!click) ocean?.clearPointer()
  water?.hover(onWater ? waterHit : null)
  if(onWater)showWaterTip(waterHit.object.userData.water,event)
  else waterTip.value=null
  const id = raycaster.intersectObjects(pickMeshes)[0]?.object.userData.id || null
  emit('hover', onWater || props.waterFocus ? null : id)
  schedule()
  if(click && onWater && waterStories[waterHit.object.userData.water]) { waterTip.value=null;emit('water-select',waterHit.object.userData.water) }
  else if (click && id) choose(id,event)
}
function clearHover() { waterTip.value=null;water?.hover(null);ocean?.clearPointer();emit('hover', null); schedule() }
// Check the space between sloping roofs as well as horizontal and vertical gaps.
const silhouetteAxes = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)])
function projectSilhouette(model, pitch) {
  if (model.profilePitch === pitch) return model.profile
  const positions = model.mesh.geometry.getAttribute('position')
  const cos = Math.cos(pitch), sin = Math.sin(pitch)
  const profile = silhouetteAxes.map(() => ({ min: Infinity, max: -Infinity }))
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i) * cos + positions.getZ(i) * sin
    for (let j = 0; j < silhouetteAxes.length; j++) {
      const [u, v] = silhouetteAxes[j]
      const d = x * u + y * v
      profile[j].min = Math.min(profile[j].min, d)
      profile[j].max = Math.max(profile[j].max, d)
    }
  }
  model.profilePitch = pitch
  model.profile = profile
  return profile
}
function sizeMiniatures(pitch) {
  const unitsPerPixel = viewHeight / height
  const sin = Math.sin(pitch)
  const cos = Math.cos(pitch)
  const sizes = miniatures.map(model => {
    return {
      body: model.body,
      x: model.group.position.x + model.body.position.x,
      y: (model.group.position.y + model.body.position.y) * cos,
      profile: projectSilhouette(model, pitch),
      scale: (width <= 720 ? model.mobileWidth : model.desktopWidth) * unitsPerPixel / model.modelWidth,
    }
  })
  // Keep the geographic anchors fixed and leave room for a hovered city to rise.
  const gap = 2 * unitsPerPixel
  const hoverRise = 7 * sin
  for (let i = 0; i < sizes.length; i++) {
    const a = sizes[i]
    for (let j = i + 1; j < sizes.length; j++) {
      const b = sizes[j]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const fit = Math.max(...silhouetteAxes.map(([u, v], k) => {
        const distance = dx * u + dy * v
        const p = a.profile[k], q = b.profile[k]
        const reach = distance >= 0 ? p.max * a.scale - q.min * b.scale : q.max * b.scale - p.min * a.scale
        return (Math.abs(distance) - gap - hoverRise * Math.abs(v)) / reach
      }))
      if (fit >= 1) continue
      const factor = Math.max(.15, fit)
      a.scale *= factor
      b.scale *= factor
    }
  }
  for (const { body, scale } of sizes) body.scale.setScalar(scale)
}
function createLanternTexture() {
  const size = 128
  const texCanvas = document.createElement('canvas')
  texCanvas.width = size
  texCanvas.height = size
  const ctx = texCanvas.getContext('2d')
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2)
  grad.addColorStop(0, 'rgba(255, 246, 210, 0.96)')
  grad.addColorStop(0.2, 'rgba(255, 206, 114, 0.62)')
  grad.addColorStop(0.5, 'rgba(241, 146, 52, 0.16)')
  grad.addColorStop(0.82, 'rgba(241, 146, 52, 0.02)')
  grad.addColorStop(1, 'rgba(241, 146, 52, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  const texture = new T.CanvasTexture(texCanvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}
function attachMiniature(region, cityGroup, landmark, index) {
  const { group: body, mesh } = landmark.build(T)
  // Present the entrance and one flank together. Bake the display transform so
  // picking, scale limits and projected label obstacles use the same silhouette.
  const bearing = -.40
  mesh.geometry.rotateZ(bearing)
  mesh.castShadow = true
  mesh.receiveShadow = true
  const rawBox = mesh.geometry.boundingBox
  const modelWidth = rawBox.max.x - rawBox.min.x
  // Low gatehouses need extra height for the arch to read beneath the eaves.
  mesh.geometry.scale(1, 1, rawBox.max.z < modelWidth * .85 ? 1.48 : 1.22)
  mesh.geometry.computeBoundingBox()
  const box = mesh.geometry.boundingBox
  const shadow = body.children.find(child => child !== mesh)
  shadow.rotation.z = bearing
  shadow.position.applyAxisAngle(new T.Vector3(0, 0, 1), bearing)

  // Architectural warm lantern rig (illuminates during dusk & night moods).
  const spanX = box.max.x - box.min.x
  const spanY = box.max.y - box.min.y
  const spanZ = box.max.z - box.min.z
  const span = Math.max(spanX, spanY)
  const cx = (box.min.x + box.max.x) / 2
  const cy = (box.min.y + box.max.y) / 2
  const lanternGroup = new T.Group()
  lanternGroup.visible = false

  const poolMat = new T.MeshBasicMaterial({
    map: lanternTexture, transparent: true, opacity: 0, depthWrite: false,
    blending: T.AdditiveBlending, toneMapped: false,
  })
  const pool = new T.Mesh(new T.PlaneGeometry(span * 1.56, span * 1.56), poolMat)
  pool.position.set(cx, cy, .12)
  lanternGroup.add(pool)

  const haloMat = new T.SpriteMaterial({
    map: lanternTexture, transparent: true, opacity: 0, depthWrite: false,
    blending: T.AdditiveBlending, toneMapped: false,
  })
  const halo = new T.Sprite(haloMat)
  halo.position.set(cx, cy, box.min.z + spanZ * .46)
  halo.scale.set(span * 1.18, span * 1.18, 1)
  lanternGroup.add(halo)

  const beadMat = new T.MeshBasicMaterial({
    color: new T.Color(1.9, 1.36, 0.62), transparent: true, opacity: 0, toneMapped: false,
  })
  const beadScale = Math.max(0.32, span * .058)
  const eaveZ = box.min.z + spanZ * .34
  const offsets = [
    [-spanX * .34, -spanY * .32, eaveZ],
    [spanX * .34, -spanY * .32, eaveZ],
    [-spanX * .32, spanY * .32, eaveZ],
    [spanX * .32, spanY * .32, eaveZ],
  ]
  if (spanZ > span * .72) offsets.push([0, 0, box.min.z + spanZ * .74])
  for (const [ox, oy, oz] of offsets) {
    const bead = new T.Mesh(lanternBeadGeometry, beadMat)
    bead.position.set(cx + ox, cy + oy, oz)
    bead.scale.setScalar(beadScale)
    lanternGroup.add(bead)
  }

  // Waterfront cities add gentle floating river-lantern & rising warm firefly motes (秦淮灯彩 / 清名桥河灯).
  const riverLanterns = []
  if (WATERFRONT_LANTERN_CITIES.has(region.id)) {
    const riverCoords = [
      [-span * .58, -span * .62, .22, false],
      [span * .12, -span * .78, .22, false],
      [span * .62, -span * .54, .22, false],
      [-span * .26, span * .24, box.min.z + spanZ * .62, true],
      [span * .36, -span * .18, box.min.z + spanZ * .52, true],
    ]
    for (let k = 0; k < riverCoords.length; k++) {
      const mat = new T.SpriteMaterial({
        map: lanternTexture, transparent: true, opacity: 0, depthWrite: false,
        blending: T.AdditiveBlending, toneMapped: false,
      })
      const mote = new T.Sprite(mat)
      const [rx, ry, rz, airborne] = riverCoords[k]
      mote.position.set(cx + rx, cy + ry, rz)
      const size = span * (airborne ? .19 : k === 1 ? .32 : .24)
      mote.scale.set(size, size, 1)
      lanternGroup.add(mote)
      riverLanterns.push({ sprite: mote, mat, baseX: cx + rx, baseY: cy + ry, baseZ: rz, airborne, phase: index * 1.3 + k * 2.1 })
    }
  }

  body.add(lanternGroup)

  const group = new T.Group()
  group.name = body.name
  group.position.set(...landmarks[region.id].point, 7.03)
  mesh.userData.id = region.id
  group.add(body)
  if (landmark.offset) {
    const [x, y] = landmark.offset
    body.position.set(x, y, 0)
    const geometry = new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, .035), new T.Vector3(x, y, .035)])
    const line = new T.Line(geometry, new T.LineBasicMaterial({ color: '#e9e5c8', transparent: true, opacity: .62 }))
    const site = new T.Mesh(new T.CircleGeometry(1.15, 12), new T.MeshBasicMaterial({ color: '#e9e5c8' }))
    site.position.z = .04
    group.add(line, site)
  }
  cityGroup.add(group)
  const northOrder = (bounds.maxY - landmarks[region.id].point[1]) / Math.max(1, bounds.maxY - bounds.minY)
  miniatures.push({
    id: region.id, ...landmark, group, body, mesh, shadow, modelWidth,
    lantern: {
      group: lanternGroup, poolMat, haloMat, beadMat, riverLanterns,
      phase: index * .95, delay: northOrder * .55, level: 0,
    },
  })
}
function resize() {
  if (!host.value || disposed) return
  width = host.value.clientWidth; height = host.value.clientHeight
  if (!width || !height) return
  layoutKey = ''
  if (fallback.value) { placeFlatLabels(); return }
  if (!renderer) return
  const pitch = Math.atan2(overviewCameraSouth(), cameraElevation)
  renderer.shadowMap.needsUpdate = true
  const verticalSpan = (bounds.maxY - bounds.minY) * Math.cos(pitch)
  viewHeight = Math.max(verticalSpan / .84, (bounds.maxX-bounds.minX)/(width/height * (width < 720 ? .91 : .67)))
  homeX = midX - (width < 720 ? 0 : viewHeight * width/height * .12); homeY = midY
  sizeMiniatures(pitch)
  camera.left = -viewHeight*width/height/2; camera.right = -camera.left
  camera.top = viewHeight/2; camera.bottom = -camera.top
  const dpr = Math.min(window.devicePixelRatio, width < 720 ? 1 : 1.5)
  renderer.setPixelRatio(dpr)
  renderer.setSize(width, height, false)
  stage?.resize(width, height, dpr)
  if (!started) { target.set(homeX, homeY, 0); cameraSouth = overviewCameraSouth(); started = true }
  camera.updateProjectionMatrix(); schedule()
}
function schedule() { if (!frame && renderer && props.active && !document.hidden && !disposed) frame = requestAnimationFrame(draw) }
function draw(now) {
  frame = 0
  if (disposed || !renderer || !props.active || document.hidden) return
  const waterVisible = !['city','item','closing-item'].includes(props.phase)
  const interval=1000/(width<720 ? waterStyle.mobileFps : waterStyle.desktopFps)
  if(!props.reduced && lastDraw && now-lastDraw<interval-1) { schedule(); return }
  const dt = previous ? Math.min((now-previous)/1000, .1) : 0; previous = now; lastDraw=now
  if(!props.reduced && waterVisible) elapsed+=dt
  water?.update(elapsed,dt,props.reduced,zoom,cameraSouth)
  const focus=waterStories[props.waterFocus]
  const speed = props.reduced ? 1 : 1 - Math.exp(-dt * (focus ? 2.8 : 7))
  const oceanTarget = props.phase === 'overview' && !focus ? 1 : 0
  oceanOpacity += (oceanTarget - oceanOpacity) * speed
  const selected = regions.find(r => r.id === props.selected)
  const close = selected && ['focusing', 'entering', 'city', 'item', 'closing-item', 'leaving', 'switching'].includes(props.phase)
  const focusHeight=focus ? Math.max(focus.span[1],focus.span[0]/(width/height*(width<720?.88:.62))) : viewHeight
  const tx = close ? selected.center[0] : focus ? focus.center[0]-(width<720?0:focusHeight*width/height*.13) : homeX
  const ty = close ? selected.center[1] : focus ? focus.center[1] : homeY
  const tz = close ? 2.25 : focus ? viewHeight/focusHeight : 1
  const south = close || focus ? 225 : overviewCameraSouth()
  target.x += (tx-target.x)*speed; target.y += (ty-target.y)*speed; zoom += (tz-zoom)*speed
  cameraSouth += (south - cameraSouth) * speed
  let moving = Math.abs(tx-target.x)+Math.abs(ty-target.y)+Math.abs(tz-zoom)+Math.abs(oceanTarget-oceanOpacity)+Math.abs(south-cameraSouth) > .01
  camera.position.set(target.x, target.y - cameraSouth, cameraElevation); camera.lookAt(target); camera.zoom = zoom; camera.updateProjectionMatrix(); camera.updateMatrixWorld()

  // Smoothly interpolate scene lighting, water, ocean, land palette, and landmark lanterns to active mood.
  const mood = activeMood.value
  if (mood.id !== lastMoodId) {
    lastMoodId = mood.id
    moodChangeElapsed = 0
  } else {
    moodChangeElapsed += dt
  }
  const moodSpeed = props.reduced || !moodSnapped ? 1 : 1 - Math.exp(-dt * 2.8)
  moodSnapped = true
  if (skyLight) {
    scratchColor.set(mood.sky.top)
    if (Math.abs(skyLight.color.r - scratchColor.r) + Math.abs(skyLight.color.g - scratchColor.g) + Math.abs(skyLight.color.b - scratchColor.b) > .002) moving = true
    skyLight.color.lerp(scratchColor, moodSpeed)
    scratchColor.set(mood.sky.ground)
    if (Math.abs(skyLight.groundColor.r - scratchColor.r) + Math.abs(skyLight.groundColor.g - scratchColor.g) + Math.abs(skyLight.groundColor.b - scratchColor.b) > .002) moving = true
    skyLight.groundColor.lerp(scratchColor, moodSpeed)
    if (Math.abs(skyLight.intensity - mood.sky.intensity) > .003) moving = true
    skyLight.intensity += (mood.sky.intensity - skyLight.intensity) * moodSpeed
  }
  if (sunLight) {
    scratchColor.set(mood.sun.color)
    if (Math.abs(sunLight.color.r - scratchColor.r) + Math.abs(sunLight.color.g - scratchColor.g) + Math.abs(sunLight.color.b - scratchColor.b) > .002) moving = true
    sunLight.color.lerp(scratchColor, moodSpeed)
    if (Math.abs(sunLight.intensity - mood.sun.intensity) > .003) moving = true
    sunLight.intensity += (mood.sun.intensity - sunLight.intensity) * moodSpeed
    scratchVec.set(...mood.sun.position)
    if (sunLight.position.distanceTo(scratchVec) > .4) {
      sunLight.position.lerp(scratchVec, moodSpeed)
      renderer.shadowMap.needsUpdate = true
      moving = true
    } else {
      sunLight.position.copy(scratchVec)
    }
    if (Math.abs(sunLight.shadow.intensity - mood.sun.shadowIntensity) > .003) {
      sunLight.shadow.intensity += (mood.sun.shadowIntensity - sunLight.shadow.intensity) * moodSpeed
      moving = true
    }
  }
  const seasonPreset = activeSeason.value
  const seasonTintAmt = seasonPreset.landTint ? (mood.isDark ? seasonPreset.nightTintAmount : seasonPreset.tintAmount) : 0
  if (seasonTintAmt > 0) scratchTint.set(seasonPreset.landTint)

  if (islandsMesh) {
    scratchColor.set(mood.land.island)
    if (seasonTintAmt > 0) scratchColor.lerp(scratchTint, seasonTintAmt)
    const mat = islandsMesh.material
    if (Math.abs(mat.color.r - scratchColor.r) + Math.abs(mat.color.g - scratchColor.g) + Math.abs(mat.color.b - scratchColor.b) > .002) moving = true
    mat.color.lerp(scratchColor, moodSpeed)
  }
  if (baseMeshes.length) {
    scratchColor.set(mood.land.base)
    for (const bm of baseMeshes) bm.material.color.lerp(scratchColor, moodSpeed)
  }
  if (water?.applyMood(mood.water, moodSpeed)) moving = true
  if (ocean?.applyMood(mood.ocean, moodSpeed)) moving = true
  if (Math.abs(lanternLevel - mood.lantern.intensity) > .002) moving = true
  lanternLevel += (mood.lantern.intensity - lanternLevel) * moodSpeed
  if (Math.abs(bloomBoost - mood.lantern.bloomBoost) > .002) moving = true
  bloomBoost += (mood.lantern.bloomBoost - bloomBoost) * moodSpeed

  for (const m of meshes) {
    const elevated = m.id === props.hover || m.id === props.selected
    const z = elevated && props.phase !== 'retreating' ? 7 : 0, dimmed = (close && m.id !== props.selected) || (props.counts && !props.counts[m.id])
    m.group.position.z = Math.abs(z - m.group.position.z) < .01 ? z : m.group.position.z + (z - m.group.position.z) * speed
    const baseColor = mood.land.palette[m.paletteIndex % mood.land.palette.length]
    const color = scratchColor.set(elevated ? mood.land.highlight : dimmed ? mood.land.dimmed : baseColor)
    if (seasonTintAmt > 0 && !dimmed) color.lerp(scratchTint, elevated ? seasonTintAmt * .6 : seasonTintAmt)
    if (Math.abs(z-m.group.position.z) > .01) moving = true
    // Color changes are interpolated along with spatial emphasis.
    const old = m.mesh.material[0].color
    if (Math.abs(old.r-color.r)+Math.abs(old.g-color.g)+Math.abs(old.b-color.b) > .003) moving = true
    old.lerp(color, moodSpeed)
    scratchColor.set(mood.land.side)
    m.mesh.material[1].color.lerp(scratchColor, moodSpeed)
    scratchColor.set(mood.land.edge)
    m.edge.material.color.lerp(scratchColor, moodSpeed)
    m.edge.material.opacity = elevated ? .92 : dimmed ? .14 : mood.land.edgeOpacity
  }
  for (const model of miniatures) {
    const visible = props.phase === 'overview' && !focus && (!props.counts || !!props.counts[model.id])
    const groundZ = model.group.parent.position.z
    if (model.group.visible !== visible || (visible && groundZ !== model.lastGroundZ)) renderer.shadowMap.needsUpdate = true
    model.lastGroundZ = groundZ
    model.group.visible = visible
    const rig = model.lantern
    const targetGlow = visible ? mood.lantern.intensity : 0
    // Stagger lantern ignition north-to-south when entering dusk/night for a warm wave across Jiangsu.
    const canIgnite = props.reduced || targetGlow <= rig.level || moodChangeElapsed >= rig.delay
    const lanternStep = props.reduced ? 1 : 1 - Math.exp(-dt * (targetGlow > rig.level ? 4.4 : 5.2))
    if (canIgnite) rig.level += (targetGlow - rig.level) * lanternStep
    if (Math.abs(targetGlow - rig.level) > .003) moving = true
    const glow = visible ? rig.level : 0
    const pulse = !props.reduced && glow > .02 ? .92 + .08 * Math.sin(elapsed * 2.1 + rig.phase) : 1
    model.mesh.material.emissiveIntensity = mood.lantern.emissive * glow * pulse
    if (model.shadow) model.shadow.material.opacity = 1 - glow * .45
    rig.group.visible = glow > .01
    if (rig.group.visible) {
      rig.poolMat.opacity = glow * .50 * pulse
      rig.haloMat.opacity = glow * .48 * pulse
      rig.beadMat.opacity = Math.min(1, glow * 1.18)
      for (const mote of rig.riverLanterns) {
        const wave = !props.reduced ? Math.sin(elapsed * 1.45 + mote.phase) : 0
        if (mote.airborne) {
          const drift = !props.reduced ? ((elapsed * .32 + mote.phase) % 1) : .5
          const envelope = Math.sin(drift * Math.PI)
          mote.mat.opacity = glow * (.18 + .58 * envelope)
          mote.sprite.position.x = mote.baseX + Math.sin(elapsed * 1.1 + mote.phase) * .45
          mote.sprite.position.y = mote.baseY + Math.cos(elapsed * .95 + mote.phase) * .25
          mote.sprite.position.z = mote.baseZ + drift * 2.2
        } else {
          mote.mat.opacity = glow * (.56 + .24 * wave)
          mote.sprite.position.x = mote.baseX + wave * .32
          mote.sprite.position.y = mote.baseY + Math.cos(elapsed * 1.2 + mote.phase) * .18
        }
      }
    }
  }
  let staged
  try {
    staged = stage?.draw(now, elapsed, props.reduced, oceanOpacity, bloomBoost)
    if (!staged && ready.value) {
      ocean?.update(elapsed, props.reduced, oceanOpacity, camera, scene.environment)
      renderer.render(scene, camera)
    }
  } catch {
    enableFallback()
    return
  }
  if (staged && !ready.value) { ready.value = true; emit('ready') }
  if (labelsVisible.value) {
    const visibleLandmarks = miniatures.filter(model => model.group.visible)
    const landmarkLift = visibleLandmarks.map(model => `${model.id}:${Math.round(model.group.parent.position.z / 2)}`).join(',')
    const key = `${width}:${height}:${Math.round(target.x * 2)}:${Math.round(target.y * 2)}:${Math.round(zoom * 500)}:${Math.round(cameraSouth)}:${landmarkLift}`
    if (key !== layoutKey) {
      layoutKey = key
      placeLabels(([x, y]) => {
        const point = labelPoint.set(x, y, 7).project(camera)
        return { x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2 }
      }, visibleLandmarks.map(miniatureLabelObstacle))
    }
  }
  if (moving || (waterVisible && !props.reduced)) schedule()
}
// Project the actual selected-region boundary into the exhibition viewport.
// The same captured contour is used in reverse when returning to the map.
function getPortal(id, panelRect) {
  const region=regions.find(r=>r.id===id)
  if(!region || !host.value)return null
  const ring=region.polygons.flatMap(p=>[p[0]]).sort((a,b)=>b.length-a.length)[0]
  const hostRect=host.value.getBoundingClientRect()
  const w=bounds.maxX-bounds.minX+16,h=bounds.maxY-bounds.minY+16
  const scale=Math.min(width/w,height/h)*.92
  const points=ring.filter((_,i)=>i%Math.max(1,Math.floor(ring.length/100))===0).map(([x,y])=>{
    if(renderer){const p=new T.Vector3(x,y,14).project(camera);return [(p.x+1)*width/2+hostRect.left-panelRect.left,(1-p.y)*height/2+hostRect.top-panelRect.top]}
    return [width/2+(x-midX)*scale+hostRect.left-panelRect.left,height/2-(y-midY)*scale+hostRect.top-panelRect.top]
  })
  // Morph the geographic outline onto a rectangular perimeter of equal vertex count.
  // Arc-length indexing preserves winding and prevents self-intersections at the end.
  const area=points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1]},0)
  if(area<0)points.reverse()
  const top=points.reduce((best,p,i)=>p[1]<points[best][1]?i:best,0)
  const ordered=[...points.slice(top),...points.slice(0,top)]
  const W=panelRect.width,H=panelRect.height,P=2*(W+H)
  const perimeter=t=>{let d=(t*P+W/2)%P;if(d<W)return [d,0];d-=W;if(d<H)return [W,d];d-=H;if(d<W)return [W-d,H];return [0,H-(d-W)]}
  const css=pts=>`polygon(${pts.map(p=>`${p[0].toFixed(2)}px ${p[1].toFixed(2)}px`).join(',')})`
  return {closed:css(ordered),open:css(ordered.map((_,i)=>perimeter(i/ordered.length)))}
}
defineExpose({getPortal})
function visibility() { previous=0; if (document.hidden) { cancelAnimationFrame(frame); frame = 0 } else schedule() }
function enableFallback() {
  cancelAnimationFrame(frame);frame=0;releaseScene()
  renderer?.dispose(); renderer = null; fallback.value = true; ready.value = true
  requestAnimationFrame(() => { if (!disposed) { emit('ready') } })
}
onMounted(async () => {
  observer = new ResizeObserver(resize); observer.observe(host.value)
  document.addEventListener('visibilitychange', visibility)
  try {
    const { THREE, createOcean } = await import('@/data/atlas/ocean')
    if (disposed) return
    T = THREE
    renderer = new T.WebGLRenderer({ canvas: canvas.value, alpha: true, antialias: true, powerPreference: 'low-power' })
    renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = T.SRGBColorSpace
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    scene = new T.Scene(); camera = new T.OrthographicCamera(-300,300,250,-250,1,2000)
    camera.manual = true
    target = new T.Vector3(); raycaster = new T.Raycaster(); pointer = new T.Vector2()
    scratchColor=new T.Color(); scratchTint=new T.Color(); scratchVec=new T.Vector3(); labelPoint=new T.Vector3()
    lanternTexture = createLanternTexture()
    lanternBeadGeometry = new T.SphereGeometry(1, 8, 8)
    const initialMood = activeMood.value
    lanternLevel = initialMood.lantern.intensity
    bloomBoost = initialMood.lantern.bloomBoost
    moodSnapped = false
    skyLight = new T.HemisphereLight(initialMood.sky.top, initialMood.sky.ground, initialMood.sky.intensity)
    skyLight.position.set(0, 0, 1)
    scene.add(skyLight)
    sunLight = new T.DirectionalLight(initialMood.sun.color, initialMood.sun.intensity)
    sunLight.position.set(...initialMood.sun.position)
    sunLight.castShadow = true
    sunLight.shadow.mapSize.set(1024, 1024)
    Object.assign(sunLight.shadow.camera, { left: -330, right: 330, top: 330, bottom: -330, far: 1200 })
    sunLight.shadow.camera.updateProjectionMatrix()
    sunLight.shadow.bias = -.0003
    sunLight.shadow.normalBias = .18
    sunLight.shadow.intensity = initialMood.sun.shadowIntensity
    scene.add(sunLight)
    // Deterministic fine mineral grain shared by all regions; no remote texture.
    const grain = new Uint8Array(128*128*4)
    for(let i=0;i<128*128;i++) { const shade=205+((i*73^(i>>3)*151)%37);grain.set([shade,shade,shade,255],i*4) }
    grainTexture=new T.DataTexture(grain,128,128,T.RGBAFormat)
    grainTexture.wrapS=grainTexture.wrapT=T.RepeatWrapping
    grainTexture.repeat.set(.065,.065)
    grainTexture.magFilter=T.LinearFilter;grainTexture.minFilter=T.LinearMipmapLinearFilter
    grainTexture.generateMipmaps=true;grainTexture.needsUpdate=true
    regions.forEach((r,i) => {
      const shapes = makeShapes(T,dryLand[r.id].filter(hasRelief))
      const geometry = new T.ExtrudeGeometry(shapes, { depth: 7, bevelEnabled: false, curveSegments: 1, steps: 1 })
      const color = initialMood.land.palette[i % initialMood.land.palette.length]
      const materials = [new T.MeshStandardMaterial({ color, roughness: 1, map:grainTexture }), new T.MeshStandardMaterial({ color: initialMood.land.side, roughness: 1 })]
      const mesh = new T.Mesh(geometry, materials); mesh.userData.id = r.id
      mesh.receiveShadow = true
      const group = new T.Group(); group.add(mesh)
      const thin=dryLand[r.id].filter(p=>!hasRelief(p))
      if(thin.length) {
        const top=new T.Mesh(new T.ShapeGeometry(makeShapes(T,thin)),materials[0]);top.position.z=7;top.receiveShadow=true;group.add(top);landMeshes.push(top)
      }
      // Original administrative hit surface preserves city picking over waterways.
      const hit=new T.Mesh(new T.ShapeGeometry(makeShapes(T,r.polygons)),new T.MeshBasicMaterial({visible:false}))
      hit.position.z=7;hit.userData.id=r.id;group.add(hit);pickMeshes.push(hit);landMeshes.push(mesh)
      const lineGeometry = new T.BufferGeometry(), vertices = []
      for (const ring of landEdges?.[r.id] || r.polygons.flat()) for (let j=1;j<ring.length;j++) vertices.push(...ring[j-1],7.15,...ring[j],7.15)
      lineGeometry.setAttribute('position', new T.Float32BufferAttribute(vertices,3))
      const edge = new T.LineSegments(lineGeometry, new T.LineBasicMaterial({ color: initialMood.land.edge, transparent: true, opacity: initialMood.land.edgeOpacity })); group.add(edge)
      // Dark, offset lower silhouette gives the shallow relief a grounded edge.
      const base = new T.Mesh(new T.ShapeGeometry(shapes), new T.MeshBasicMaterial({ color: initialMood.land.base, transparent: true, opacity: .22 })); base.position.set(2,-4,-2); group.add(base); baseMeshes.push(base)
      const landmark = landmarkModels[r.id]
      if (landmark) attachMiniature(r, group, landmark, i)
      scene.add(group); meshes.push({ id:r.id, group, mesh, edge, paletteIndex: i })
    })
    islandsMesh=new T.Mesh(new T.ExtrudeGeometry(makeShapes(T,lakeIslands),{depth:7,bevelEnabled:false}),new T.MeshStandardMaterial({color:initialMood.land.island,roughness:1,map:grainTexture}))
    scene.add(islandsMesh);landMeshes.push(islandsMesh)
    water=createWater(T, initialMood.water);scene.add(water.group)
    for(const city of meshes)water.attachCity(city.id,city.group)
    ocean = createOcean(schedule)
    ocean.applyMood(initialMood.ocean, 1)
    scene.add(ocean.mesh)
    canvas.value.addEventListener('webglcontextlost', contextLost)
    resize()

    const { createAtlasStage } = await import('./atlas/atlas-stage')
    if (disposed || fallback.value) return
    stage = createAtlasStage(canvas.value)
    await stage.mount({ renderer, scene, camera, ocean, width, height, requestDraw: schedule })
    if (debugOcean && !disposed && !fallback.value) {
      const { mountOceanControls } = await import('./atlas/ocean-controls')
      if (!disposed && !fallback.value) unmountOceanControls = mountOceanControls(oceanPanel.value, ocean.settings, schedule)
    }
  } catch { if (!disposed) enableFallback() }
})
function contextLost(event) { event.preventDefault(); enableFallback() }
watch(() => props.waterFocus, clearHover)
watch([labelsVisible, fallback, () => props.counts], ([visible]) => {
  layoutKey = ''
  if (!visible) return
  if (fallback.value) placeFlatLabels()
  else schedule()
}, { flush: 'post' })
watch(() => [props.active, props.selected, props.hover, props.phase, props.counts, props.reduced, props.mood, props.season], () => {
  if(!props.active || props.phase!=='overview'){waterTip.value=null}
  if (!props.active) { cancelAnimationFrame(frame); frame = 0; previous=0 }
  else schedule()
})
function releaseScene() {
  unmountOceanControls?.();unmountOceanControls=null
  stage?.dispose();stage=null
  ocean?.dispose();ocean=null
  const geometries=new Set(),materials=new Set()
  scene?.traverse(object => object.shadow?.dispose())
  scene?.traverse(object => { if(object.geometry)geometries.add(object.geometry);if(object.material)for(const m of [].concat(object.material))materials.add(m) })
  for(const g of geometries)g.dispose()
  for(const m of materials)m.dispose()
  grainTexture?.dispose();grainTexture=null
  lanternTexture?.dispose();lanternTexture=null
  lanternBeadGeometry?.dispose();lanternBeadGeometry=null
  skyLight=null;sunLight=null;islandsMesh=null;baseMeshes=[]
  scene=null;water=null;miniatures=[];meshes=[];pickMeshes=[];landMeshes=[]
}
onBeforeUnmount(() => {
  disposed = true; cancelAnimationFrame(frame); observer?.disconnect(); document.removeEventListener('visibilitychange', visibility)
  canvas.value?.removeEventListener('webglcontextlost', contextLost)
  releaseScene()
  renderer?.dispose()
})
</script>

<style scoped>
@font-face{font-family:"Atlas City Serif";src:url('/fonts/atlas-city-serif.woff2') format('woff2');font-weight:600;font-style:normal;font-display:swap}
.atlas-map{position:absolute;inset:80px 0 100px;isolation:isolate}
.atlas-map canvas{width:100%;height:100%;display:block;opacity:0}
.map-ready canvas{opacity:1}
.city-labels,.city-label-leaders{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.city-labels{
  --city-annotation-color:#243d37;
  z-index:2;
}
.city-label-leaders{overflow:visible;color:var(--city-annotation-color)}
.city-label-leaders line{stroke:currentColor;stroke-width:.7;opacity:.55}
.city-label-leaders circle{fill:currentColor;opacity:.6}
.city-map-label{
  position:absolute;pointer-events:auto;box-sizing:border-box;display:grid;place-items:center;
  transform:translate(-50%,-50%);padding:0;border:0;background:none;cursor:pointer;
  color:var(--city-annotation-color);font:600 16px/1 "Atlas City Serif",var(--brand-serif);
  letter-spacing:.12em;text-indent:.12em;white-space:nowrap;
  text-underline-offset:4px;transition:color .18s;
}
.city-map-label:is(.label-muted,.label-highlighted,:focus-visible){
  color:#792f38;
}
.city-map-label.label-muted:not(.label-highlighted,:focus-visible){color:#536457}
.city-map-label:focus-visible{outline:none;text-decoration:underline;text-decoration-thickness:2px}
.map-night .city-labels{--city-annotation-color:#f0e4cc}
.map-night .city-map-label{text-shadow:0 1px 6px rgb(8 18 24 / 85%)}
.map-night .city-map-label:is(.label-highlighted,:focus-visible){color:#f8c86c}
.map-night .city-map-label.label-muted:not(.label-highlighted,:focus-visible){color:#7d959a}
.map-night .water-tip{background:#182b34;border-color:#34515c;border-left-color:#f0b254;color:#f3ead7}
.map-night .water-tip small{color:#a9bfc4}
.flat-lanterns{pointer-events:none}
.flat-ocean{fill:#88aeb1;pointer-events:none}
.ocean-panel{position:absolute;z-index:10;left:6%;top:62px;width:min(270px,88%)}
.flat-map{position:absolute;inset:4%;width:92%;height:92%;filter:drop-shadow(3px 6px 0 #66705d55)}
.flat-map path{fill:#bdcbb9;stroke:#879685;stroke-width:.45;cursor:pointer;transition:fill .18s}
.flat-map path.highlighted{fill:#b2bea4}
.flat-map path.muted{fill:#c1c4b6}
.flat-map path.flat-water{stroke:none;cursor:default}
.flat-map path.flat-land{stroke:none}
.flat-map path.flat-boundary{fill:none;stroke-width:.25;pointer-events:none}
.flat-map .flat-channels path{fill:none;stroke-width:1;vector-effect:non-scaling-stroke;opacity:.36;pointer-events:none}
.flat-map .flat-channels path.major{opacity:.72}
.flat-map .flat-channels path.seasonal{opacity:.3}
.flat-map path.flat-islands{stroke-width:.15;cursor:default}
.flat-map path.flat-hit{fill:transparent;stroke:none;pointer-events:all}
.flat-map path.flat-water-hit{fill:transparent;stroke:none;pointer-events:fill;cursor:pointer}
.water-tip{position:absolute;z-index:4;pointer-events:none;background:var(--brand-surface);border:1px solid var(--brand-line);border-left:2px solid var(--brand-red);padding:9px 12px;font:16px var(--brand-serif);color:var(--brand-deep-green)}
.water-tip small{display:block;margin-top:4px;font:10px var(--brand-sans);color:var(--brand-muted)}
@media(max-width:720px){.atlas-map{inset:165px 0 168px}.city-map-label{font-size:14px}

}
@media(prefers-reduced-motion:reduce){.atlas-map canvas,.city-map-label{transition:none!important}
}


@media(max-width:720px) and (max-height:780px){
  .atlas-map{inset:242px 0 259px}
}
</style>
