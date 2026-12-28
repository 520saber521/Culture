<template>
  <main class="culture-library">
    <div class="culture-width">
      <header class="atlas-cover">
        <div class="cover-copy">
          <h1>走进江苏<span>。</span></h1>
          <p class="cover-lead">从一城的山水、手艺与烟火风味，读懂江苏十三市的深厚日常。</p>
          <div class="cover-links">
            <BrandButton class="cover-action" @click="openCities">选择城市</BrandButton>
            <RouterLink class="ui-btn-text" to="/pavilion">十三馆总览 ↗</RouterLink>
            <RouterLink class="ui-btn-text" to="/passport">文化护照 ↗</RouterLink>
          </div>
        </div>
        <div class="cover-art">
          <CultureMedia role="hero" />
        </div>
      </header>

      <CultureChapterNav current="city" />

      <div id="cities" class="city-layout">
        <nav class="city-index" aria-labelledby="city-index-title">
          <div class="city-index-head">
            <h2 id="city-index-title" tabindex="-1">十三市目录</h2>
            <span>{{ cities.length }} 城</span>
          </div>
          <div class="city-tabs">
            <button
              v-for="city in cities"
              :key="city.id"
              type="button"
              :aria-pressed="city.id === selectedCity.id"
              @click="selectCity(city)"
            >{{ city.name }}</button>
          </div>

          <div class="city-rail-card" :style="cityTheme">
            <p class="rail-eyebrow">{{ selectedCity.name }} · 共 {{ totalCityItems }} 篇风物志</p>
            <p class="rail-tagline">{{ selectedCity.tagline }}</p>
            <div v-if="selectedCity.keywords?.length" class="rail-keywords">
              <span v-for="word in selectedCity.keywords" :key="word">{{ word }}</span>
            </div>
            <ul v-if="cityAnchors.length" class="rail-anchors" aria-label="本城章节跳转">
              <li v-for="anchor in cityAnchors" :key="anchor.href">
                <a :href="anchor.href">{{ anchor.label }}</a>
              </li>
            </ul>
            <div class="rail-actions">
              <RouterLink
                class="rail-link rail-link--primary"
                :to="{ path: '/', query: { atlas: '1', city: selectedCity.id } }"
              >展开沉浸城市展 ↗</RouterLink>
              <RouterLink class="rail-link" :to="pavilions[selectedCity.id].path">数字展馆 · {{ pavilions[selectedCity.id].title }} ↗</RouterLink>
              <RouterLink
                class="rail-link"
                :to="{ path: '/design', query: { prompt: cityDesignPrompt, city: selectedCity.id } }"
              >以{{ selectedCity.name }}灵感创作 ↗</RouterLink>
            </div>
          </div>
        </nav>

        <section class="city-content" :aria-busy="loading" aria-labelledby="city-title">
          <header class="city-opening" :style="cityTheme">
            <div class="city-copy">
              <div class="city-title-row">
                <h2 id="city-title">{{ selectedCity.name }}<small>风物志</small></h2>
                <a href="#cities" class="city-change">换一座城 ↑</a>
              </div>
              <p class="city-lead-intro">{{ cityIntroParagraphs[0] }}</p>
              <p v-for="para in cityIntroParagraphs.slice(1)" :key="para" class="city-sub-intro">{{ para }}</p>
              <div class="city-stats-bar">
                <span v-for="group in visibleGroups" :key="group.key">
                  <strong>{{ group.items.length }}</strong> 篇{{ group.title }}
                </span>
                <span><strong>{{ cityPhotoCount }}</strong> 幅实景图录</span>
              </div>
            </div>
            <div class="city-opening-media">
              <img v-media-guard loading="lazy" :src="cityCover.src" :alt="cityCover.alt" :style="{ objectPosition: cityCover.position }">
              <figcaption v-if="cityCover.alt">{{ cityCover.alt }}</figcaption>
            </div>
          </header>

          <section v-if="spotlightPhotos.length" class="city-spotlight" aria-label="本城风物精选图集">
            <div class="spotlight-head">
              <h3>{{ selectedCity.name }}风物图览</h3>
              <span>点击任意实景图直读全文</span>
            </div>
            <div class="spotlight-strip">
              <button
                v-for="spot in spotlightPhotos"
                :key="spot.item.id"
                type="button"
                class="spotlight-card"
                @click="openDetail(spot.item)"
              >
                <img v-media-guard loading="lazy" :src="spot.media.src" :alt="spot.media.alt || spot.item.name">
                <span class="spotlight-badge">{{ groupLabel(spot.item.featureType) }}</span>
                <span class="spotlight-title">{{ spot.item.name }}</span>
              </button>
            </div>
          </section>

          <p v-if="loadError && !loading && visibleGroups.length" class="ui-sync-notice" role="status">
            <span>在线城市风物资料暂不可用，当前展示站内静态编研目录。</span>
            <button type="button" class="ui-btn-text" @click="loadFeatures">重新加载</button>
          </p>

          <div v-if="loading && !visibleGroups.length" class="city-state" role="status">正在加载城市资料…</div>
          <div v-else-if="loadError && !visibleGroups.length" class="city-state" role="status">
            <p>暂时无法获取最新城市资料。</p>
            <button type="button" class="text-action" @click="loadFeatures">重新加载 ↗</button>
          </div>
          <div v-else-if="!visibleGroups.length" class="city-state" role="status">
            <p>{{ selectedCity.name }}的风物资料尚未发布。</p>
            <button type="button" class="text-action" @click="openCities">返回城市目录 ↑</button>
          </div>

          <section v-for="group in visibleGroups" :id="'city-section-' + group.key" :key="group.key" class="city-group" :class="'group-' + group.key">
            <header class="group-heading">
              <div>
                <h3>{{ group.title }}</h3>
                <p v-if="group.subtitle" class="group-subtitle">{{ group.subtitle }}</p>
              </div>
              <span class="group-count">共 {{ group.items.length }} 篇深度图文</span>
            </header>
            <div
              class="feature-grid"
              :class="{
                'one-item': group.items.length === 1,
                'has-lead': group.items.length >= 3 && group.items.length % 2 === 1,
              }"
            >
              <button
                v-for="item in group.items"
                :key="item.id"
                type="button"
                class="feature-card"
                @click="openDetail(item)"
              >
                <div v-if="cultureMedia(item).src" class="feature-media">
                  <CultureMedia :item="item" />
                  <span v-if="itemGalleryCount(item) > 1" class="feature-photo-pill">{{ itemGalleryCount(item) }} 图</span>
                </div>
                <div class="feature-copy">
                  <span class="feature-meta">
                    <span class="ui-source-tag" :class="item.isLive ? 'ui-source-tag--live' : 'ui-source-tag--static'">
                      {{ item.isLive ? '平台已审发布' : '静态编研目录' }}
                    </span>
                    <template v-if="item.level"> · {{ item.level }}</template>
                    <template v-if="item.paragraphs?.length"> · {{ item.paragraphs.length }} 段深读</template>
                  </span>
                  <h4>{{ item.name }}</h4>
                  <p v-if="item.description || item.history">{{ item.description || item.history }}</p>
                  <span v-if="item.taste || item.season || item.crowd" class="feature-cue">
                    {{ item.taste || item.season || item.crowd }}
                  </span>
                  <span class="read-link">阅读图文详情 ↗</span>
                </div>
              </button>
            </div>
          </section>

          <CityMuseumLinks :city="selectedCity.id" compact />
        </section>
      </div>
    </div>

    <el-dialog
      v-model="showDetail"
      :title="selectedItem?.name || '风物详情'"
      width="min(820px, calc(100vw - 32px))"
      class="culture-detail-dialog"
      destroy-on-close
    >
      <article v-if="selectedItem" class="detail-body">
        <p class="detail-source-row">
          <span class="ui-source-tag" :class="selectedItem.isLive ? 'ui-source-tag--live' : 'ui-source-tag--static'">
            {{ selectedItem.isLive ? '平台已审发布' : '静态编研目录' }}
          </span>
          <span class="detail-tag-chip">{{ selectedCity.name }} · {{ groupLabel(selectedItem.featureType) }}</span>
          <span v-if="detailGallery.length" class="detail-tag-chip">配图 {{ detailGallery.length }} 幅</span>
        </p>
        <div v-if="detailGallery.length" class="detail-gallery-strip" :class="{ 'is-multi': detailGallery.length > 1 }">
          <figure v-for="img in detailGallery" :key="img.src" class="detail-gallery-item">
            <img v-media-guard loading="lazy" :src="img.src" :alt="img.alt || selectedItem.name" />
            <figcaption v-if="img.alt">{{ img.alt }}</figcaption>
          </figure>
        </div>
        <div class="detail-paragraphs">
          <p
            v-for="(para, idx) in detailParagraphs"
            :key="para"
            :class="{ 'detail-lead-p': idx === 0 }"
          >{{ para }}</p>
        </div>
        <section v-if="selectedItem.highlights?.length" class="detail-highlights-box">
          <h3>细读与寻味看点</h3>
          <ul>
            <li v-for="point in selectedItem.highlights" :key="point">{{ point }}</li>
          </ul>
        </section>
        <section v-for="field in detailFields.filter(field => selectedItem[field.key] && !(field.key === 'history' && detailParagraphs.includes(selectedItem[field.key])))" :key="field.key">
          <h3>{{ field.label }}</h3>
          <p>{{ selectedItem[field.key] }}</p>
        </section>
        <section v-if="relatedCityItems.length" class="detail-related-box">
          <h3>同城更多推荐</h3>
          <div class="detail-related-chips">
            <button
              v-for="rel in relatedCityItems"
              :key="rel.id"
              type="button"
              class="detail-related-btn"
              @click="openDetail(rel)"
            >
              <span>{{ groupLabel(rel.featureType) }}</span>
              <strong>{{ rel.name }}</strong>
            </button>
          </div>
        </section>
        <section v-if="selectedItem.sources?.length">
          <h3>延伸阅读</h3>
          <ul>
            <li v-if="selectedItem.atlasId">
              <RouterLink :to="{ path: '/', query: { atlas: '1', city: selectedCity.id, item: selectedItem.atlasId } }" @click="showDetail = false">在沉浸式文化图鉴中细读 ↗</RouterLink>
            </li>
            <li v-for="source in selectedItem.sources" :key="source.url">
              <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.title }} ↗</a>
            </li>
          </ul>
        </section>
        <section v-if="photoCredits.length">
          <h3>图片来源</h3>
          <ul>
            <li v-for="photo in photoCredits" :key="photo.key">
              <a :href="photo.sourceUrl" target="_blank" rel="noopener noreferrer">{{ photo.alt }} · {{ photo.credit }}</a>
              <template v-if="photo.licenseUrl">
                <span> · </span><a :href="photo.licenseUrl" target="_blank" rel="noopener noreferrer">{{ photo.license }}</a>
              </template>
              <template v-else-if="photo.license">
                <span> · {{ photo.license }}</span>
              </template>
            </li>
          </ul>
        </section>
      </article>
    </el-dialog>
  </main>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandButton from '@/components/BrandButton.vue'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import CultureChapterNav from '@/components/CultureChapterNav.vue'
import CultureMedia from '@/components/CultureMedia.vue'
import CityMuseumLinks from '@/components/CityMuseumLinks.vue'
import { pavilions } from '@/data/atlas/pavilions'
import { cities } from '@/data/atlas/content'
import { atlasMedia, cityVisuals, getMedia } from '@/data/atlas/visuals'
import { cultureMedia } from '@/data/cultureMedia'
import { cityGuideFor, cityRichIntros, suzhouGuide } from '@/data/cultureCityGuide'
import { get } from '@/utils/api/request'

const groups = [
  { key: 'attraction', title: '山水胜迹', subtitle: '古迹名园、江河湖海与千年城市空间' },
  { key: 'activity', title: '在地日常', subtitle: '非遗手作、地方戏曲、节俗与街巷文脉' },
  { key: 'food', title: '风味手记', subtitle: '从清晨早茶、街头烟火到时令名菜的在地至味' },
]
const detailFields = [
  { key: 'taste', label: '风味与口感' },
  { key: 'history', label: '历史渊源' },
  { key: 'restaurant', label: '推荐寻味地' },
  { key: 'season', label: '最佳时节' },
  { key: 'crowd', label: '适宜人群' },
  { key: 'tips', label: '寻访与品鉴贴士' },
]

function groupLabel(key) {
  return groups.find(g => g.key === key)?.title || '风物'
}

const route = useRoute()
const router = useRouter()
const selectedCity = computed(() => (
  cities.find(city => city.name === route.query.city || city.id === route.query.city)
  || cities.find(city => city.id === 'suzhou')
))
const cityCover = computed(() => atlasMedia[selectedCity.value.id])
const cityIntroParagraphs = computed(() => {
  const rich = cityRichIntros[selectedCity.value.id]
  return Array.isArray(rich) && rich.length ? rich : [selectedCity.value.intro]
})
const cityTheme = computed(() => {
  const { ink, paper } = cityVisuals[selectedCity.value.id]
  return { '--city-ink': ink, '--city-paper': paper }
})
const cityDesignPrompt = computed(() => {
  const city = selectedCity.value
  const tags = (city.keywords || []).slice(0, 3).join('、')
  return `以江苏「${city.name}」为题创作一幅当代国风文创插画，呼应「${city.tagline}」的意境${tags ? `，融入${tags}元素` : ''}。采用宣纸暖白底色与细腻工笔设色，构图雅致留白。`
})
const records = ref([])
const loading = ref(true)
const loadError = ref(false)
const selectedItem = ref(null)
const showDetail = ref(false)

function galleryFor(item) {
  if (!item) return []
  const seen = new Set()
  const out = []
  const push = (media) => {
    if (!media?.src || seen.has(media.src)) return
    seen.add(media.src)
    out.push(media)
  }
  push(cultureMedia(item, 'cover'))
  push(cultureMedia(item, 'detail'))
  if (item.atlasId) {
    push(getMedia(item.atlasId, 'supplement'))
  }
  return out.slice(0, 3)
}

function itemGalleryCount(item) {
  return galleryFor(item).length
}

const detailParagraphs = computed(() => {
  const item = selectedItem.value
  if (!item) return []
  if (Array.isArray(item.paragraphs) && item.paragraphs.length) return item.paragraphs
  if (item.description) return String(item.description).split(/\n\n+/).filter(Boolean)
  return []
})
const detailGallery = computed(() => galleryFor(selectedItem.value))
const photoCredits = computed(() => (
  detailGallery.value.filter(media => media.sourceUrl)
))
let disposed = false

const cityRecords = computed(() => (
  records.value.filter(item => item.city?.replace(/市$/, '') === selectedCity.value.name)
))
const visibleGroups = computed(() => {
  const guide = cityGuideFor(selectedCity.value.id)
  return groups.map(group => {
    const liveItems = cityRecords.value
      .filter(item => item.featureType === group.key)
      .map(item => ({ ...item, isLive: true }))
    const guideItems = guide
      .filter(item => item.featureType === group.key)
      .map(item => ({ ...item, isLive: false }))
    if (liveItems.length) {
      const seenNames = new Set(liveItems.map(item => item.name))
      const extras = guideItems.filter(item => !seenNames.has(item.name))
      return { ...group, items: [...liveItems, ...extras], curated: extras.length > 0 }
    }
    return { ...group, items: guideItems, curated: guideItems.length > 0 }
  }).filter(group => group.items.length)
})

const allVisibleCityItems = computed(() => visibleGroups.value.flatMap(g => g.items))
const totalCityItems = computed(() => allVisibleCityItems.value.length)
const cityPhotoCount = computed(() => {
  const srcs = new Set()
  if (cityCover.value?.src) srcs.add(cityCover.value.src)
  for (const item of allVisibleCityItems.value) {
    for (const m of galleryFor(item)) srcs.add(m.src)
  }
  return srcs.size
})

// Curated 5-photo visual strip mixing signature foods, landmarks, and activities
const spotlightPhotos = computed(() => {
  const picks = []
  const seenSrc = new Set()
  const byType = {
    food: visibleGroups.value.find(g => g.key === 'food')?.items || [],
    attraction: visibleGroups.value.find(g => g.key === 'attraction')?.items || [],
    activity: visibleGroups.value.find(g => g.key === 'activity')?.items || [],
  }
  const ordered = [
    byType.food[0],
    byType.food[1],
    byType.attraction[0],
    byType.food[2],
    byType.activity[0],
    byType.attraction[1],
    byType.food[3],
  ].filter(Boolean)
  for (const item of ordered) {
    if (picks.length >= 5) break
    const media = cultureMedia(item, 'cover')
    if (!media?.src || seenSrc.has(media.src)) continue
    seenSrc.add(media.src)
    picks.push({ item, media })
  }
  return picks
})

const relatedCityItems = computed(() => {
  if (!selectedItem.value) return []
  const currentId = selectedItem.value.id
  const sameType = allVisibleCityItems.value.filter(i => i.id !== currentId && i.featureType === selectedItem.value.featureType)
  const others = allVisibleCityItems.value.filter(i => i.id !== currentId && i.featureType !== selectedItem.value.featureType)
  return [...sameType.slice(0, 3), ...others.slice(0, 2)].slice(0, 4)
})

const cityAnchors = computed(() => {
  const anchors = [{ href: '#city-title', label: `${selectedCity.value.name}风物志` }]
  for (const group of visibleGroups.value) {
    anchors.push({ href: `#city-section-${group.key}`, label: `${group.title} (${group.items.length})` })
  }
  return anchors
})

function openCities() {
  document.getElementById('city-index-title')?.focus({ preventScroll: true })
  document.getElementById('cities')?.scrollIntoView({ block: 'start' })
}

function selectCity(city) {
  const nextQuery = { ...route.query, city: city.name }
  delete nextQuery.item
  router.replace({ path: '/culture', query: nextQuery, hash: route.hash })
}

function openDetail(item) {
  selectedItem.value = item
  showDetail.value = true
}

function syncItemFromQuery() {
  const itemId = typeof route.query.item === 'string' ? route.query.item.trim() : ''
  if (!itemId) return
  const hit = allVisibleCityItems.value.find(i => String(i.id) === itemId || i.atlasId === itemId)
  if (hit) openDetail(hit)
}

watch(() => [route.query.city, route.query.item], () => {
  syncItemFromQuery()
})

async function loadFeatures() {
  loading.value = true
  loadError.value = false
  try {
    const items = []
    for (let pageNum = 1; ; pageNum++) {
      const result = await get('/city-features/list', { pageNum, pageSize: 100 })
      if (disposed) return
      if (result.code !== 200 || !Array.isArray(result.data?.records)) throw new Error('City data unavailable')
      items.push(...result.data.records)
      if (pageNum >= (Number(result.data.pages) || 1)) break
    }
    records.value = items.map(item => {
      const normalizedCity = item.city?.replace(/市$/, '') || ''
      const cityKey = cities.find(c => c.name === normalizedCity)?.id
      const guideList = cityKey ? cityGuideFor(cityKey) : suzhouGuide
      const curated = guideList.find(entry => entry.city === normalizedCity && entry.featureType === item.featureType && entry.name === item.name)
      const liveDesc = String(item.description || '').trim()
      const useCuratedEssay = curated && curated.paragraphs?.length && liveDesc.length < 220
      return {
        ...curated,
        ...item,
        city: normalizedCity || item.city,
        mediaId: curated?.id,
        atlasId: curated?.atlasId,
        description: useCuratedEssay ? curated.description : (liveDesc || curated?.description || ''),
        paragraphs: useCuratedEssay ? curated.paragraphs : (liveDesc ? liveDesc.split(/\n\n+/).filter(Boolean) : (curated?.paragraphs || [])),
        history: item.history || curated?.history || '',
        taste: item.taste || curated?.taste || '',
        season: item.season || curated?.season || '',
        crowd: item.crowd || curated?.crowd || '',
        tips: item.tips || curated?.tips || '',
        highlights: Array.isArray(item.highlights) && item.highlights.length ? item.highlights : (curated?.highlights || []),
        sources: item.sourceUrl ? [{ title: '资料来源', url: item.sourceUrl }, ...(curated?.sources || [])] : (curated?.sources || []),
      }
    })
  } catch {
    if (!disposed) loadError.value = true
  } finally {
    if (!disposed) {
      loading.value = false
      syncItemFromQuery()
    }
  }
}

onMounted(loadFeatures)
onUnmounted(() => { disposed = true })
</script>

<style scoped src="@/styles/culture-library.css"></style>
<style>
.culture-detail-dialog.el-dialog { background: #fffcf6; border-radius: 2px; }
.culture-detail-dialog .el-dialog__title { font-family: var(--brand-serif); color: var(--brand-ink); }
</style>
