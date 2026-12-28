import data from './water-geometry.json'

// All coordinates are in the same local map space as geometry.js.
export const waterBodies = data.water
export const dryLand = data.land
export const lakeIslands = data.islands
export const waterLines = data.waterLines || {}
export const landEdges = data.landEdges
// Subpixel shoreline remnants retain their exact top faces, without tall,
// needle-like side walls in lake close-ups. No geographic polygon is removed.
export function hasRelief(rings) {
  const ring=rings[0];let area=0,perimeter=0
  for(let i=1;i<ring.length;i++) {const a=ring[i-1],b=ring[i];area+=a[0]*b[1]-b[0]*a[1];perimeter+=Math.hypot(b[0]-a[0],b[1]-a[1])}
  return Math.abs(area)/2/Math.max(perimeter,.00001)>.04
}
const pathCache=new WeakMap()
export function linePath(lines) {
  if(!pathCache.has(lines))pathCache.set(lines,lines.map(line => line.map(([x,y],i) => `${i?'L':'M'}${x},${-y}`).join(' ')).join(' '))
  return pathCache.get(lines)
}
export function waterPath(polygons) {
  if(!pathCache.has(polygons))pathCache.set(polygons,polygons.map(p => p.map(r => r.map(([x,y],i) => `${i ? 'L' : 'M'}${x},${-y}`).join(' ')+'Z').join(' ')).join(' '))
  return pathCache.get(polygons)
}
export const waterStyle = Object.freeze({
  level: 6.85,
  river: '#7fa19c', riverDeep: '#4d7877',
  lake: '#8baba5', lakeDeep: '#598581',
  canal: '#749892', canalDeep: '#477370',
  seasonal: '#8da193', detail: '#85a59f',
  channel: '#6f928c', channelMajor: '#5f847e', channelMinor: '#88a7a1',
  skyTint: '#c5dcd7', bankTint: '#5e7a70',
  light: '#ecefd9', glintTint: '#fafbef',
  speed: .52, reflection: .14,
  desktopFps: 40, mobileFps: 24,
})

export function makeShapes(T, polygons) {
  return polygons.map(rings => {
    const shape = new T.Shape(rings[0].map(p => new T.Vector2(...p)))
    shape.holes = rings.slice(1).map(ring => new T.Path(ring.map(p => new T.Vector2(...p))))
    return shape
  })
}

// Chainage is tied to the surveyed OSM main/side channels, not screen X.
// Branch endpoints share the main channel's chainage, so flow is continuous at joins.
const segments = data.flow.flatMap(line => line.slice(1).map((b,i) => {
  const a=line[i], dx=b[0]-a[0],dy=b[1]-a[1], length=Math.hypot(dx,dy)
  return { a,b,dx,dy,length, length2:length*length }
})).filter(s => s.length > 0)
const canalSegments = (data.canalFlow || []).flatMap(line => line.slice(1).map((b,i) => {
  const a=line[i], dx=b[0]-a[0],dy=b[1]-a[1], length=Math.hypot(dx,dy)
  return { a,b,dx,dy,length, length2:length*length }
})).filter(s => s.length > 0)
// Spatial bins keep province-wide flow sampling local (rather than scanning
// every stream per vertex). Unknown flow stays calm; it never borrows Yangtze UVs.
const flowGrid=new Map(), cell=8, radius=2
for(const line of data.networkFlow || []) for(let i=1;i<line.length;i++) {
  const a=line[i-1],b=line[i],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
  if(!length)continue
  const s={a,b,dx,dy,length,length2:length*length}
  for(let x=Math.floor((Math.min(a[0],b[0])-radius)/cell);x<=Math.floor((Math.max(a[0],b[0])+radius)/cell);x++)
    for(let y=Math.floor((Math.min(a[1],b[1])-radius)/cell);y<=Math.floor((Math.max(a[1],b[1])+radius)/cell);y++) {
      const key=((x+2048)<<12)|(y+2048)
      let bucket=flowGrid.get(key);if(!bucket){bucket=[];flowGrid.set(key,bucket)}
      bucket.push(s)
    }
}
export function flowAt(x,y,mode=false) {
  const isNetwork = mode === true || mode === 'network'
  const isCanal = mode === 'canal'
  let nearest=isNetwork?radius*radius:Infinity, result=isNetwork?[0,0,0,0]:[0,0,1,0]
  const key=((Math.floor(x/cell)+2048)<<12)|(Math.floor(y/cell)+2048)
  const candidates=isNetwork?(flowGrid.get(key)||[]):isCanal?canalSegments:segments
  for(const s of candidates) {
    const t=Math.max(0,Math.min(1,((x-s.a[0])*s.dx+(y-s.a[1])*s.dy)/s.length2))
    const dx=x-s.a[0]-t*s.dx,dy=y-s.a[1]-t*s.dy, distance=dx*dx+dy*dy
    if(distance<nearest) {
      nearest=distance
      result=[s.a[2]+t*(s.b[2]-s.a[2]),(s.dx*dy-s.dy*dx)/s.length,s.dx/s.length,s.dy/s.length]
    }
  }
  return result
}

// Spatial grid of true physical land shorelines (dryLand + lakeIslands, or Taihu's own
// complete shoreline) so bathymetric shading and bank reflections read naturally at every
// shore and island while staying completely seamless across water-to-water confluences.
function buildShoreGrid(polygonLists, gridCell = 4) {
  const grid = new Map()
  const landVerts = new Set()
  for (const polygons of polygonLists) {
    for (const poly of polygons) {
      for (const ring of poly) {
        for (let i = 0; i < ring.length; i++) {
          landVerts.add((Math.round(ring[i][0] * 1000) + 524288) * 1048576 + (Math.round(ring[i][1] * 1000) + 524288))
        }
        for (let i = 1; i < ring.length; i++) {
          const ax = ring[i - 1][0], ay = ring[i - 1][1], bx = ring[i][0], by = ring[i][1]
          const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy
          if (len2 < 1e-8) continue
          const seg = { ax, ay, dx, dy, len2 }
          const x0 = Math.floor(Math.min(ax, bx) / gridCell), x1 = Math.floor(Math.max(ax, bx) / gridCell)
          const y0 = Math.floor(Math.min(ay, by) / gridCell), y1 = Math.floor(Math.max(ay, by) / gridCell)
          for (let gx = x0; gx <= x1; gx++) {
            for (let gy = y0; gy <= y1; gy++) {
              const key = ((gx + 2048) << 12) | (gy + 2048)
              let list = grid.get(key)
              if (!list) { list = []; grid.set(key, list) }
              list.push(seg)
            }
          }
        }
      }
    }
  }
  return { grid, cell: gridCell, landVerts }
}

function queryShoreDistance(x, y, { grid, cell: gridCell, landVerts }, maxDist) {
  const vk = (Math.round(x * 1000) + 524288) * 1048576 + (Math.round(y * 1000) + 524288)
  if (landVerts.has(vk)) return 0
  const cx = Math.floor(x / gridCell), cy = Math.floor(y / gridCell)
  let bestSq = maxDist * maxDist
  const maxRing = Math.ceil(maxDist / gridCell)
  for (let r = 0; r <= maxRing; r++) {
    if (r > 1 && ((r - 1) * gridCell) * ((r - 1) * gridCell) >= bestSq) break
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        if (r > 0 && Math.abs(dx) !== r && Math.abs(dy) !== r) continue
        const list = grid.get(((cx + dx + 2048) << 12) | (cy + dy + 2048))
        if (!list) continue
        for (let i = 0; i < list.length; i++) {
          const s = list[i]
          const t = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (y - s.ay) * s.dy) / s.len2))
          const px = x - s.ax - t * s.dx, py = y - s.ay - t * s.dy
          const dSq = px * px + py * py
          if (dSq < bestSq) {
            bestSq = dSq
            if (bestSq < 1e-4) return 0
          }
        }
      }
    }
  }
  return Math.sqrt(bestSq)
}

const vertexShader = /* glsl */`
  attribute vec4 flow;
  attribute float shore;
  varying vec2 vMap;
  varying vec4 vFlow;
  varying float vShore;
  void main() {
    vMap = position.xy;
    vFlow = flow;
    vShore = shore;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const fragmentShader = /* glsl */`
  uniform float uTime;
  uniform float uLake;
  uniform float uDetail;
  uniform float uSpeed;
  uniform float uScale;
  uniform float uDepthScale;
  uniform float uReflection;
  uniform float uHover;
  uniform vec2 uPointer;
  uniform vec3 uColor;
  uniform vec3 uDeepColor;
  uniform vec3 uSkyTint;
  uniform vec3 uBankTint;
  uniform vec3 uLight;
  uniform vec3 uGlint;
  uniform vec3 uLightDir;
  uniform vec3 uViewDir;
  varying vec2 vMap;
  varying vec4 vFlow;
  varying float vShore;

  float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p) {
    vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * (noise(p) - 0.5);
      p = rot * p * 2.07 + vec2(11.3, 7.1);
      a *= 0.5;
    }
    return v;
  }
  float river(vec2 p, float micro) {
    // Fastest near the thalweg; gentle lateral shear, strongly domain-warped
    // directional current streaks, and organic close-up capillary fBm ripples.
    vec2 q = p * uScale;
    float speed = uSpeed * (0.76 + 0.24 * exp(-p.y * p.y * 0.14));
    float s = q.x - uTime * speed * uScale * 1.15;
    float bend = 2.6 * (noise(vec2(s * 0.14, q.y * 0.36)) - 0.5)
      + 1.35 * (noise(vec2(s * 0.31, q.y * 0.68 + uTime * 0.05)) - 0.5);
    float baseWave =
      sin(s * 1.45 + bend * 1.3 + q.y * 0.32) * 0.040 +
      sin(s * 2.55 - q.y * 0.78 + bend * 2.1 - uTime * 0.11) * 0.020 +
      fbm(vec2(s * 0.52, q.y * 0.92)) * 0.072;
    // Anisotropic close-up current micro-ripples (non-periodic fBm + softly warped wavelet).
    float capWave = micro * (
      fbm(vec2(s * 1.65, q.y * 2.85 + bend * 0.45)) * 0.024 +
      sin(s * 4.4 + q.y * 1.55 + bend * 3.4 - uTime * 0.28) * 0.0042
    );
    return baseWave + capWave;
  }
  float lake(vec2 p, float micro) {
    // Organic wind-driven swells with strong non-orthogonal phase warping and
    // fBm micro-texture so broad lakes (Taihu, Hongze, Gaoyou) never form grid patterns.
    vec2 q = p * uScale;
    float t = uTime;
    float gust = mix(0.62, 1.28, noise(vMap * 0.032 - vec2(t * 0.024, -t * 0.011)));
    float bend = (noise(q * 0.075 + vec2(-t * 0.045, t * 0.016)) - 0.5) * 4.8;
    float crossBend = (noise(q * 0.135 + vec2(t * 0.022, -t * 0.038)) - 0.5) * 3.6;
    float baseWave =
      sin(dot(q, vec2(0.54, 0.31)) - t * 0.58 + bend) * 0.038 +
      sin(dot(q, vec2(-0.18, 0.62)) + t * 0.44 + crossBend) * 0.026 +
      sin(dot(q, vec2(0.89, -0.42)) - t * 0.72 + bend * 0.8 + crossBend * 0.6) * 0.014 +
      fbm(q * 0.28 + vec2(-t * 0.08, t * 0.05)) * 0.044;
    // Close-up wind facets use rotated multi-octave fBm + gently sloped non-orthogonal wavelet.
    float capWave = micro * (
      fbm(q * 1.15 + vec2(-t * 0.16, t * 0.11)) * 0.020 +
      sin(dot(q, vec2(1.72, 0.78)) - t * 1.05 + bend * 1.5 + crossBend) * 0.0045
    );
    return (baseWave + capWave) * gust;
  }
  bool calm() { return uLake > 0.5 || dot(vFlow.zw, vFlow.zw) < 0.25; }
  float surface(vec2 p, float micro) { return calm() ? lake(p, micro) : river(p, micro); }
  void main() {
    float pixel = max(length(dFdx(vMap)), length(dFdy(vMap)));
    float micro = smoothstep(0.62, 0.14, pixel) * (1.0 - uDetail * 0.7);
    float midLod = 1.0 - 0.52 * smoothstep(0.55, 1.45, pixel);
    float depth = smoothstep(0.0, max(uDepthScale, 0.05), vShore);
    float shoalWave = mix(0.52, 1.0, smoothstep(0.0, max(uDepthScale * 0.45, 0.12), vShore));

    vec2 p = calm() ? vMap : vFlow.xy;
    float eps = mix(0.13, 0.055, micro);
    float h = surface(p, micro) * shoalWave;
    vec2 slope = vec2(
      surface(p + vec2(eps, 0.0), micro) - surface(p - vec2(eps, 0.0), micro),
      surface(p + vec2(0.0, eps), micro) - surface(p - vec2(0.0, eps), micro)
    ) / (2.0 * eps) * shoalWave;
    if (!calm()) {
      vec2 tangent = normalize(vFlow.zw);
      slope = tangent * slope.x + vec2(-tangent.y, tangent.x) * slope.y;
    }

    vec3 normal = normalize(vec3(-slope * mix(1.48, 2.05, micro) * midLod, 1.0));
    vec3 light = normalize(uLightDir);
    vec3 view = normalize(uViewDir);
    vec3 halfVec = normalize(light + view);
    float ndh = max(dot(normal, halfVec), 0.0);
    float diffuse = dot(normal, light);
    float facing = clamp(dot(view, normal), 0.0, 1.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - facing, 4.0);

    // Bathymetric depth gradient from shallow celadon banks to deeper channel/lake basins.
    vec3 waterBase = mix(uColor, uDeepColor, pow(depth, 0.86));
    // Ripple-broken shoreline bank shadow & subtle bank reflection right beside land walls.
    float bankBand = (1.0 - smoothstep(0.0, max(0.30, uDepthScale * 0.24), vShore)) * (1.0 - uDetail);
    float bankRipple = clamp(0.76 + h * 4.0, 0.45, 1.15);
    waterBase = mix(waterBase, uBankTint, bankBand * 0.34 * bankRipple);

    // Delicate shoreline meniscus / lapping highlight visible cleanly in close-ups.
    float rimZone = smoothstep(0.03, 0.13, vShore)
      * (1.0 - smoothstep(0.15, max(0.40, uDepthScale * 0.30), vShore))
      * (1.0 - uDetail);
    float rimWave = 0.5 + 0.5 * sin(vShore * 7.2 - uTime * 1.15 + noise(vMap * 0.34) * 2.4);

    float sheen = pow(ndh, 22.0);
    float glint = pow(ndh, mix(72.0, 128.0, micro));
    float cloud = (noise(vMap * 0.052) - 0.5) * 0.052;
    float touch = exp(-dot(vMap - uPointer, vMap - uPointer) * 0.032) * uHover;

    vec3 color = waterBase * (0.94 + diffuse * 0.11 + h * 0.46 + cloud);
    float skyAmount = clamp((0.05 + fresnel * 1.4) * (0.35 + uReflection * 1.55) * (0.45 + 0.55 * depth), 0.0, 0.42);
    color = mix(color, uSkyTint, skyAmount);
    color += mix(uColor, uLight, 0.65) * rimZone * rimWave * (0.04 + micro * 0.07);
    color += uLight * sheen * (uReflection * 0.90 + touch * 0.055);
    color += uGlint * glint * (uReflection * (0.28 + micro * 0.60) + touch * 0.12);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// Split long triangles without moving their boundary. This keeps interpolated
// flow frames local through river bends and gives lakes smooth interior shore depth.
function refineMesh(T, geometry, maxEdge = 4) {
  const source=geometry.toNonIndexed(), p=source.getAttribute('position'), vertices=[], origFlags=[]
  const split=(a,b,c,oa,ob,oc,depth=0) => {
    const ab=Math.hypot(a[0]-b[0],a[1]-b[1]),bc=Math.hypot(b[0]-c[0],b[1]-c[1]),ca=Math.hypot(c[0]-a[0],c[1]-a[1])
    if(Math.max(ab,bc,ca)<=maxEdge || depth>=10) {
      vertices.push(...a,...b,...c)
      origFlags.push(oa,ob,oc)
      return
    }
    if(bc>ab && bc>=ca) { [a,b,c]=[b,c,a]; [oa,ob,oc]=[ob,oc,oa] }
    else if(ca>ab && ca>bc) { [a,b,c]=[c,a,b]; [oa,ob,oc]=[oc,oa,ob] }
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2,0]
    split(a,mid,c,oa,0,oc,depth+1);split(mid,b,c,0,ob,oc,depth+1)
  }
  for(let i=0;i<p.count;i+=3) split([p.getX(i),p.getY(i),0],[p.getX(i+1),p.getY(i+1),0],[p.getX(i+2),p.getY(i+2),0],1,1,1)
  source.dispose();geometry.dispose()
  const result=new T.BufferGeometry()
  result.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  return { geometry: result, origFlags }
}

function bodyTuning(body) {
  if (body.id === 'yangtze') return { maxEdge: 3.2, scale: 1.0, speed: 1.06, depthScale: 2.5, maxDist: 4.5, shallowKey: 'river', deepKey: 'riverDeep' }
  if (body.id === 'canal') return { maxEdge: 2.2, scale: 1.78, speed: 0.82, depthScale: 0.72, maxDist: 2.0, shallowKey: 'canal', deepKey: 'canalDeep' }
  if (body.id === 'taihu') return { maxEdge: 6.5, scale: 1.0, speed: 1.0, depthScale: 5.4, maxDist: 10.0, shallowKey: 'lake', deepKey: 'lakeDeep' }
  if (body.id === 'network-lake') return { maxEdge: 10.0, scale: 1.16, speed: 1.0, depthScale: 4.4, maxDist: 9.0, shallowKey: 'lake', deepKey: 'lakeDeep' }
  if (body.id === 'network-river') return { maxEdge: 4.5, scale: 1.55, speed: 0.78, depthScale: 0.78, maxDist: 2.2, shallowKey: 'river', deepKey: 'riverDeep' }
  if (body.seasonal) return { maxEdge: 0, scale: 1.2, speed: 0, depthScale: 1.0, maxDist: 0, shallowKey: 'seasonal', deepKey: 'seasonal' }
  return { maxEdge: 0, scale: 1.35, speed: 0.6, depthScale: 1.0, maxDist: 0, shallowKey: 'detail', deepKey: 'lakeDeep' }
}

export function createWater(T, options={}) {
  const config={...waterStyle,...options}, group=new T.Group(), meshes=[], cityLayers=[], lineMaterials=[]
  const scratchColor = new T.Color(), scratchDeep = new T.Color(), scratchSky = new T.Color()
  const scratchBank = new T.Color(), scratchLight = new T.Color(), scratchGlint = new T.Color()
  const scratchDir = new T.Vector3(), scratchView = new T.Vector3(0, -225, 750)
  // Build one shared physical land-shore grid (dryLand + lakeIslands) for seamless
  // water-to-water confluences inside Jiangsu; Taihu uses its own complete shore rings
  // because its southern Zhejiang basin lies outside Jiangsu's dryLand polygons.
  const landShoreGrid = buildShoreGrid([...Object.values(dryLand), lakeIslands], 4.5)

  for(const body of waterBodies) {
    const tune = bodyTuning(body)
    let geometry=new T.ShapeGeometry(makeShapes(T,body.polygons))
    let origFlags=null
    if(!body.detail && tune.maxEdge > 0) {
      const refined = refineMesh(T, geometry, tune.maxEdge)
      geometry = refined.geometry
      origFlags = refined.origFlags
    }
    const pos=geometry.getAttribute('position')
    const flow=new Float32Array(pos.count*4)
    const shore=new Float32Array(pos.count)
    const flowMode = body.id === 'canal' ? 'canal' : body.network
    for(let i=0;i<pos.count;i++) {
      flow.set(body.kind==='river' ? flowAt(pos.getX(i),pos.getY(i),flowMode) : [0,0,1,0], i*4)
    }
    if (body.detail || body.seasonal || tune.maxDist <= 0) {
      shore.fill(0.45)
    } else {
      const grid = body.id === 'taihu' ? buildShoreGrid([body.polygons], 5.0) : landShoreGrid
      const cache = new Map()
      for (let i = 0; i < pos.count; i++) {
        // Taihu's original boundary vertices sit strictly on land; for Jiangsu rivers/lakes
        // we query landShoreGrid even on boundary vertices so river-lake and canal-Yangtze
        // confluence seams evaluate to open water (> 0) instead of drawing a dark dam line.
        if (body.id === 'taihu' && origFlags && origFlags[i]) {
          shore[i] = 0
          continue
        }
        const x = pos.getX(i), y = pos.getY(i)
        const key = (Math.round(x * 50) + 65536) * 131072 + (Math.round(y * 50) + 65536)
        let d = cache.get(key)
        if (d === undefined) {
          d = queryShoreDistance(x, y, grid, tune.maxDist)
          cache.set(key, d)
        }
        shore[i] = d
      }
    }
    geometry.setAttribute('flow',new T.BufferAttribute(flow,4))
    geometry.setAttribute('shore',new T.BufferAttribute(shore,1))

    const shallowHex = config[tune.shallowKey] || config.river
    const deepHex = config[tune.deepKey] || shallowHex
    const material=new T.ShaderMaterial({ vertexShader,fragmentShader,uniforms:{
      uTime:{value:0},
      uLake:{value:body.kind==='lake'?1:0},
      uDetail:{value:body.detail?1:0},
      uSpeed:{value:config.speed * tune.speed},
      uScale:{value:tune.scale},
      uDepthScale:{value:tune.depthScale},
      uReflection:{value:body.seasonal?0:config.reflection},
      uColor:{value:new T.Color(shallowHex)},
      uDeepColor:{value:new T.Color(deepHex)},
      uSkyTint:{value:new T.Color(config.skyTint || waterStyle.skyTint)},
      uBankTint:{value:new T.Color(config.bankTint || waterStyle.bankTint)},
      uLight:{value:new T.Color(config.light)},
      uGlint:{value:new T.Color(config.glintTint || config.light)},
      uLightDir:{value:new T.Vector3(...(config.lightDir || [-240,120,400]))},
      uViewDir:{value:new T.Vector3(0,-225,750)},
      uHover:{value:0},
      uPointer:{value:new T.Vector2(-1000,-1000)},
    } })
    const mesh=new T.Mesh(geometry,material);mesh.position.z=body.detail?7.025:config.level
    mesh.userData.water=body.id
    mesh.userData.seasonal=body.seasonal
    mesh.userData.shallowKey=tune.shallowKey
    mesh.userData.deepKey=tune.deepKey
    group.add(mesh);meshes.push(mesh)
    if(body.city)cityLayers.push({city:body.city,object:mesh})
  }
  // Centreline-only records remain thin survey paths: no invented river width.
  // Shared materials and merged city geometry keep tens of thousands of paths
  // to at most three draw calls per city. Seasonal channels remain static/muted.
  for(const family of ['major','minor','seasonal']) {
    const colorKey = family === 'seasonal' ? 'seasonal' : family === 'major' ? 'channelMajor' : 'channelMinor'
    const material=new T.LineBasicMaterial({color:config[colorKey] || config.channel,transparent:true,depthWrite:false})
    lineMaterials.push({family,colorKey,material})
    for(const [city,families] of Object.entries(waterLines)) {
      const vertices=[]
      for(const line of families[family] || [])for(let i=1;i<line.length;i++)vertices.push(...line[i-1],7.04,...line[i],7.04)
      if(!vertices.length)continue
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
      const object=new T.LineSegments(geometry,material);group.add(object);cityLayers.push({city,object})
    }
  }
  let hovered=null
  // Only the story water surfaces participate in pointer raycasts. The dense
  // province network remains visual; city hit surfaces still work beneath it.
  return { group,meshes:meshes.filter(mesh=>['yangtze','taihu','canal'].includes(mesh.userData.water)),
    attachCity(city,parent) { for(const layer of cityLayers)if(layer.city===city)parent.add(layer.object) },
    hover(hit) {
      hovered=hit?.object || null
      if(hit) hovered.material.uniforms.uPointer.value.copy(hit.point)
    },
    update(time,dt,reduced,zoom=1,cameraSouth=225) {
      const detail = Math.max(0, Math.min(1, (zoom - 1) / 1.4))
      const closeup = Math.max(0, Math.min(1, (zoom - 1.35) / 1.8))
      for(const {family,material} of lineMaterials) {
        material.opacity = family === 'major'
          ? .30 + detail * .48
          : family === 'seasonal'
            ? .03 + closeup * .15
            : .04 + closeup * .24
      }
      scratchView.set(0, -cameraSouth, 750)
      for(const mesh of meshes) {
        const u=mesh.material.uniforms
        u.uTime.value=mesh.userData.seasonal?0:time
        u.uViewDir.value.copy(scratchView)
        const amount=!reduced && mesh===hovered ? 1 : 0
        u.uHover.value+=(amount-u.uHover.value)*(1-Math.exp(-dt*5))
      }
    },
    applyMood(moodWater, factor = 1) {
      let moving = false
      scratchLight.set(moodWater.light)
      scratchGlint.set(moodWater.glintTint || moodWater.light)
      scratchSky.set(moodWater.skyTint || waterStyle.skyTint)
      scratchBank.set(moodWater.bankTint || waterStyle.bankTint)
      const [lx, ly, lz] = moodWater.lightDir || [-240, 120, 400]
      scratchDir.set(lx, ly, lz)
      for (const mesh of meshes) {
        const u = mesh.material.uniforms
        const shallowHex = moodWater[mesh.userData.shallowKey] || moodWater.river
        const deepHex = moodWater[mesh.userData.deepKey] || shallowHex
        scratchColor.set(shallowHex)
        scratchDeep.set(deepHex)
        if (Math.abs(u.uColor.value.r - scratchColor.r) + Math.abs(u.uColor.value.g - scratchColor.g) + Math.abs(u.uColor.value.b - scratchColor.b) > .002) moving = true
        u.uColor.value.lerp(scratchColor, factor)
        if (Math.abs(u.uDeepColor.value.r - scratchDeep.r) + Math.abs(u.uDeepColor.value.g - scratchDeep.g) + Math.abs(u.uDeepColor.value.b - scratchDeep.b) > .002) moving = true
        u.uDeepColor.value.lerp(scratchDeep, factor)
        if (Math.abs(u.uSkyTint.value.r - scratchSky.r) + Math.abs(u.uSkyTint.value.g - scratchSky.g) + Math.abs(u.uSkyTint.value.b - scratchSky.b) > .002) moving = true
        u.uSkyTint.value.lerp(scratchSky, factor)
        if (Math.abs(u.uBankTint.value.r - scratchBank.r) + Math.abs(u.uBankTint.value.g - scratchBank.g) + Math.abs(u.uBankTint.value.b - scratchBank.b) > .002) moving = true
        u.uBankTint.value.lerp(scratchBank, factor)
        if (Math.abs(u.uLight.value.r - scratchLight.r) + Math.abs(u.uLight.value.g - scratchLight.g) + Math.abs(u.uLight.value.b - scratchLight.b) > .002) moving = true
        u.uLight.value.lerp(scratchLight, factor)
        if (Math.abs(u.uGlint.value.r - scratchGlint.r) + Math.abs(u.uGlint.value.g - scratchGlint.g) + Math.abs(u.uGlint.value.b - scratchGlint.b) > .002) moving = true
        u.uGlint.value.lerp(scratchGlint, factor)
        if (u.uLightDir.value.distanceTo(scratchDir) > .5) moving = true
        u.uLightDir.value.lerp(scratchDir, factor)
        const targetRef = mesh.userData.seasonal ? 0 : moodWater.reflection
        if (Math.abs(u.uReflection.value - targetRef) > .001) moving = true
        u.uReflection.value += (targetRef - u.uReflection.value) * factor
      }
      for (const { family, colorKey, material } of lineMaterials) {
        scratchColor.set(moodWater[colorKey] || (family === 'seasonal' ? moodWater.seasonal : moodWater.channel))
        if (Math.abs(material.color.r - scratchColor.r) + Math.abs(material.color.g - scratchColor.g) + Math.abs(material.color.b - scratchColor.b) > .002) moving = true
        material.color.lerp(scratchColor, factor)
      }
      return moving
    },
  }
}
