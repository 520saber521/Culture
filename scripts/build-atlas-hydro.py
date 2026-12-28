"""Build province-wide surface water, carved Grand Canal river, and honest centreline-only cartography.
Run extract-atlas-hydro.py first to refresh the committed source snapshot.
"""
import gzip,json,importlib.util,collections,math
from pathlib import Path
from shapely.geometry import shape,LineString,Point
from shapely.ops import unary_union,transform
from shapely import make_valid,STRtree
spec=importlib.util.spec_from_file_location('base',Path(__file__).with_name('build-atlas-water.py'))
b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)

# Ordered north-to-south OpenStreetMap waterways forming the Jiangsu reach of
# the Beijing-Hangzhou Grand Canal (Xuzhou -> Suqian -> Huaian -> Yangzhou ->
# Yangtze crossing -> Zhenjiang -> Changzhou -> Wuxi -> Suzhou).
GRAND_CANAL_WAYS = [
    # Xuzhou: Weishan Lake -> Bulaohe -> Pizhou -> Yaowan
    'way/304792817', 'way/738287125', 'way/87913959', 'way/666877585',
    # Luoma Lake lock channel -> Suqian Zaohe -> Siyang
    'way/87913963', 'way/843903867', 'way/843903866',
    'way/242343310', 'way/298838659', 'way/242343313', 'way/243644337',
    'way/243643177', 'way/651534014', 'way/651534015',
    # Huaian: Qingjiangpu -> Hexia -> Baoying -> Gaoyou
    'way/911503381', 'way/50234905', 'way/966404520', 'way/966404519',
    'way/395549104', 'way/512839937', 'way/395549105',
    # Yangzhou: Gaoyou -> Shaobo -> Sanwan -> Guazhou
    'way/512839934', 'way/817347160', 'way/1359296029', 'way/600430926',
    # Yangtze crossing (Guazhou -> Zhenjiang Jianbi Lock) -> Zhenjiang / Danyang
    'way/1180294627', 'way/651522545', 'way/651522547', 'way/146134693',
    # Changzhou: historic urban Grand Canal
    'way/695511761', 'way/695511758', 'way/651522550', 'way/261232969',
    'way/695511757', 'way/651522552',
    # Wuxi: Grand Canal through Wuxi
    'way/234978094',
    # Suzhou: Grand Canal through Suzhou -> Wujiang
    'way/243535091', 'way/1546883826', 'way/148701483',
]
# Smooth north-to-south cartographic half-width profile (in local map units,
# 1 unit ~= 1.11 km) reflecting real hydraulic proportions: broad northern
# freight trunk (Xuzhou/Suqian) -> embanked Huai-Yang Li Canal -> flared
# lake/Yangtze confluences -> slender Jiangnan Canal (Zhenjiang -> Suzhou),
# staying legible (~2px at overview) without oblique terrain relief occlusion.
def canal_half_width(s):
    if s <= 240.0:
        base = 0.86 - 0.08 * (s / 240.0)
    elif s <= 395.0:
        base = 0.78 - 0.06 * ((s - 240.0) / 155.0)
    elif s <= 415.0:
        t = (s - 395.0) / 20.0
        base = 0.72 - 0.08 * (t * t * (3.0 - 2.0 * t))
    else:
        t = min(1.0, (s - 415.0) / 165.0)
        base = 0.64 - 0.08 * t
    # Natural confluence flares at Yangtze crossing (Guazhou/Zhenjiang) and major lake mouths.
    yangtze_flare = 0.30 * math.exp(-((s - 404.4) / 7.5) ** 2)
    lake_flare = (
        0.16 * math.exp(-((s - 118.0) / 5.5) ** 2)
        + 0.16 * math.exp(-((s - 159.0) / 5.5) ** 2)
        + 0.16 * math.exp(-((s - 322.0) / 5.5) ** 2)
        + 0.16 * math.exp(-((s - 382.0) / 5.5) ** 2)
    )
    return base + yangtze_flare + lake_flare

def build_tapered_corridor(proj_line):
    chunks = []
    s = 0.0
    step = 3.2
    for part in lineparts(proj_line):
        length = part.length
        if length < 1e-4:
            continue
        n = max(1, int(math.ceil(length / step)))
        for i in range(n):
            d0 = length * i / n
            d1 = length * (i + 1) / n
            p0 = part.interpolate(d0)
            p1 = part.interpolate(d1)
            mid_s = s + (d0 + d1) * 0.5
            seg = LineString([p0, p1])
            chunks.append(seg.buffer(canal_half_width(mid_s), cap_style='round', join_style='round'))
        s += length
    return unary_union(chunks) if chunks else proj_line.buffer(0.72, cap_style='flat', join_style='round')

def lineparts(g):
    if g.is_empty:return []
    if g.geom_type=='LineString':return [g]
    if hasattr(g,'geoms'):return [p for child in g.geoms for p in lineparts(child)]
    return []
def poly(coords):
    from shapely.geometry import Polygon
    return unary_union([Polygon(p[0],p[1:]) for p in coords])

def build_grand_canal(src, province):
    """Assemble the north-to-south OSM Grand Canal centerline, directed flow,
    and carved water-channel surface from hydro-source.geo.json.gz."""
    by_id = {f['properties']['id']: f for f in src['features']}
    prev_end = None
    ordered_coords = []
    for osm_id in GRAND_CANAL_WAYS:
        feat = by_id.get(osm_id)
        if feat is None:
            raise RuntimeError(f'Missing OSM Grand Canal way in hydro-source: {osm_id}')
        coords = list(feat['geometry']['coordinates'])
        if prev_end is not None:
            d0 = math.hypot(coords[0][0] - prev_end[0], coords[0][1] - prev_end[1])
            d1 = math.hypot(coords[-1][0] - prev_end[0], coords[-1][1] - prev_end[1])
            if d1 < d0:
                coords.reverse()
        for pt in coords:
            if not ordered_coords or math.hypot(pt[0] - ordered_coords[-1][0], pt[1] - ordered_coords[-1][1]) > 1e-6:
                ordered_coords.append(pt)
        prev_end = coords[-1]

    raw_line = LineString(ordered_coords)
    proj_line = transform(b.gcj, raw_line).intersection(province)
    # Build continuous north-to-south flow chainage for river shader animation.
    canal_flow = []
    chainage = 0.0
    for part in lineparts(proj_line):
        simp = part.simplify(0.04)
        pts = list(simp.coords)
        if len(pts) < 2:
            continue
        encoded = []
        for j, p in enumerate(pts):
            if j:
                chainage += math.dist(pts[j - 1], p)
            encoded.append([round(p[0], 4), round(p[1], 4), round(chainage, 4)])
        canal_flow.append(encoded)

    # Combine surveyed OSM canal riverbank polygons (excluding broad natural lakes
    # and the Yangtze) with the legible minimum carved channel corridor along the
    # exact OSM centerline.
    bank_polys = []
    for f in src['features']:
        if f['properties']['shape'] != 'area':
            continue
        tags = f['properties']['tags']
        if tags.get('water') == 'lake':
            continue
        g = make_valid(shape(f['geometry']))
        if not g.intersects(raw_line):
            continue
        if g.intersection(raw_line).length < 0.0005:
            continue
        gp = transform(b.gcj, g).intersection(province)
        if gp.is_empty or gp.area > 35:
            continue
        bank_polys.append(gp)

    corridor = build_tapered_corridor(proj_line)
    canal_surface = unary_union([corridor, *bank_polys]).intersection(province)
    canal_surface = make_valid(canal_surface.simplify(0.02, preserve_topology=True)).intersection(province)
    return canal_surface, canal_flow

def disjoint_details(data):
    # Contradictory overlapping OSM records must not create coplanar z-fighting.
    # Retain the seasonal classification conservatively; the wet footprint stays identical.
    from shapely.geometry import Polygon,MultiPolygon
    by_id={w['id']:w for w in data['water']}
    for city in data['land']:
        permanent=by_id.get('detail-permanent-'+city);seasonal=by_id.get('detail-seasonal-'+city)
        if not permanent or not seasonal:continue
        a=MultiPolygon([Polygon(p[0],p[1:]) for p in permanent['polygons']])
        c=MultiPolygon([Polygon(p[0],p[1:]) for p in seasonal['polygons']])
        if a.intersection(c).area>0:
            permanent['polygons']=b.coordinates(a.difference(c))
def main():
    data=b.build(write=False)
    src=json.load(gzip.open(b.DEST/'hydro-source.geo.json.gz','rt',encoding='utf8'))
    geo=json.loads((b.DEST/'jiangsu.geo.json').read_text(encoding='utf8'))
    cities={b.IDS[int(f['properties']['adcode'])//100-3201]:transform(b.project,make_valid(shape(f['geometry']))) for f in geo['features']}
    province=unary_union(list(cities.values()));existing=unary_union([poly(w['polygons']) for w in data['water']])
    print('Building carved OpenStreetMap Grand Canal river',flush=True)
    canal_raw_surface, canal_flow = build_grand_canal(src, province)
    groups=collections.defaultdict(list);details=collections.defaultdict(list);lines=[];counts=collections.Counter();names=[];flow=[]
    for i,f in enumerate(src['features']):
        tags=f['properties']['tags'];g=transform(b.gcj,make_valid(shape(f['geometry'])))
        if not g.intersects(province):continue
        g=g.intersection(province)
        if g.is_empty:continue
        if f['properties']['shape']=='area':
            counts['areas']+=1
            if existing.intersects(g):g=g.difference(existing)
            if g.is_empty:continue
            # Do not enlarge shorelines; simplify below overview pixel scale.
            g=g.simplify(.025,preserve_topology=True).intersection(g)
            kind='river' if tags.get('water') in ('river','canal') or tags.get('waterway')=='riverbank' else 'lake'
            if tags.get('intermittent')=='yes' or tags.get('seasonal') not in [None,'no']:kind='seasonal'
            for part in b.polygons(g):
                if part.area>=.3:groups[kind].append(part)
                else:details['seasonal' if kind=='seasonal' else 'permanent'].append(part)
            if tags.get('name'):names.append({'id':f['properties']['id'],'name':tags['name'],'kind':kind,'area':round(g.area,4)})
        else:
            counts['lines']+=1
            ww=tags.get('waterway')
            has_name=bool(tags.get('name'))
            # Reserve `major` for named regional rivers/canals and long trunk waterways so
            # thousands of unnamed local irrigation canals stay subtle in `minor`.
            major=(ww=='river' and (has_name or g.length>=2.0)) or (ww=='canal' and (has_name or g.length>=3.5))
            directed=(ww in ['river','stream'] or (ww=='canal' and major)) and tags.get('flow_direction')!='both' and tags.get('tidal')!='yes'
            for part in lineparts(g):
                part=part.simplify(.025)
                coords=list(part.coords)
                if tags.get('flow_direction')=='backward':coords.reverse()
                s=0;encoded=[]
                for j,p in enumerate(coords):
                    if j:s+=Point(coords[j-1]).distance(Point(p))
                    encoded.append([round(p[0],4),round(p[1],4),round(s,4)])
                if directed:flow.append(encoded)
                lines.append((part,major,tags.get('intermittent')=='yes'))
        if i%5000==0:print('Processed',i,flush=True)
    # Distinct families, union to deduplicate overlapping multipolygon/way records.
    # Natural lakes are placed before the Grand Canal so lake shorelines (Luoma,
    # Gaoyou, Shaobo, Hongze) remain exact; the canal joins them edge-to-edge.
    occupied=existing;new=[]
    lake_g=unary_union(groups['lake']).difference(occupied);occupied=unary_union([occupied,lake_g])
    new.append({'id':'network-lake','kind':'lake','seasonal':False,'polygons':b.coordinates(lake_g),'network':True})

    canal_g=canal_raw_surface.difference(occupied)
    # Absorb tiny pinched land slivers trapped strictly between the canal bank and
    # adjacent lakes/Yangtze so embankments join cleanly without jagged micro-spikes.
    canal_plus_water=unary_union([occupied,canal_g])
    slivers=[]
    for city_g in cities.values():
        for part in b.polygons(city_g.difference(canal_plus_water)):
            if part.area>=0.35:continue
            halo=part.buffer(0.03)
            if halo.intersects(canal_g) and (halo.intersects(lake_g) or halo.intersects(existing)):
                slivers.append(part)
    if slivers:
        print('Absorbing canal-shore micro-slivers:',len(slivers),flush=True)
        canal_g=make_valid(unary_union([canal_g,*slivers])).intersection(province).difference(occupied)
    occupied=unary_union([occupied,canal_g])
    new.append({'id':'canal','kind':'river','seasonal':False,'polygons':b.coordinates(canal_g),'network':True})

    for kind in ['river','seasonal']:
        g=unary_union(groups[kind]).difference(occupied);occupied=unary_union([occupied,g])
        new.append({'id':'network-'+kind,'kind':'river' if kind=='river' else 'lake','seasonal':kind=='seasonal','polygons':b.coordinates(g),'network':True})
    print('Carving geographic water from all cities',dict(counts),flush=True)
    data['land']={key:b.coordinates(g.difference(occupied)) for key,g in cities.items()}
    data['landEdges']={key:[[[round(x,5),round(y,5)] for x,y in line.coords] for line in lineparts(g.boundary.difference(occupied))] for key,g in cities.items()}
    data['water']+=new;data['canalFlow']=canal_flow;data['networkFlow']=flow
    print('Partitioning small surface waters',flush=True)
    area_parts=b.polygons(occupied)
    for family,parts in details.items():
        family_water=unary_union(parts).difference(occupied)
        area_parts.extend(b.polygons(family_water))
        for key,city in cities.items():
            detail=family_water.intersection(city)
            if not detail.is_empty:data['water'].append({'id':'detail-'+family+'-'+key,'kind':'lake','seasonal':family=='seasonal','detail':True,'city':key,'polygons':b.coordinates(detail),'network':True})
    # Lines are paths only, never buffered into invented banks. Partition by city
    # so they follow its existing lift animation. Hide portions covered by real areas.
    data['waterLines']={key:{'major':[],'minor':[],'seasonal':[]} for key in cities}
    # Index the existing groups directly; union only the nearby candidates for
    # each line, not all provincial polygons a second time.
    areas=area_parts;tree=STRtree(areas)
    print('Clipping centreline-only waterways',len(lines),flush=True)
    for index,(part,major,seasonal) in enumerate(lines):
        if index%5000==0:print('Waterway',index,flush=True)
        nearby=tree.query(part,predicate='intersects')
        rest=part.difference(unary_union([areas[i] for i in nearby])) if len(nearby) else part
        if rest.is_empty:continue
        for key,city in cities.items():
            if not rest.intersects(city):continue
            for segment in lineparts(rest.intersection(city)):
                data['waterLines'][key]['seasonal' if seasonal else 'major' if major else 'minor'].append([[round(x,4),round(y,4)] for x,y in segment.coords])
    data['hydroCoverage']={'timestamp':src['timestamp'],'source':src['source'],'counts':dict(counts),'sourceErrors':src['errors'],'namedAreas':sorted(names,key=lambda n:-n['area']),'grandCanalWays':GRAND_CANAL_WAYS}
    data['version']=2
    disjoint_details(data)
    pending=b.DEST/'water-geometry.pending.json'
    pending.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    pending.replace(b.DEST/'water-geometry.json')
    print('DONE',dict(counts),'bytes',(b.DEST/'water-geometry.json').stat().st_size,flush=True)
if __name__=='__main__':main()
