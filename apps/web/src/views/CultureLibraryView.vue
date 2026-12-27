<template>
  <main class="culture-library">
    <div class="culture-width">
      <header class="atlas-cover">
        <div class="cover-copy">
          <h1>走进江苏<span>。</span></h1>
          <p class="cover-lead">从一城的山水、手艺与日常，读懂江苏。</p>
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
            <p class="rail-eyebrow">{{ selectedCity.name }}</p>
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
              <p>{{ selectedCity.intro }}</p>
            </div>
            <img v-media-guard loading="lazy" :src="cityCover.src" :alt="cityCover.alt" :style="{ objectPosition: cityCover.position }">
          </header>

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
              <h3>{{ group.title }}</h3>
            </header>
            <div class="feature-grid" :class="{ 'one-item': group.items.length === 1 }">
              <button
                v-for="item in group.items"
                :key="item.id"
                type="button"
                class="feature-card"
                @click="openDetail(item)"
              >
                <div v-if="cultureMedia(item).src" class="feature-media">
                  <CultureMedia :item="item" />
                </div>
                <div class="feature-copy">
                  <span class="feature-meta">
                    <span class="ui-source-tag" :class="item.isLive ? 'ui-source-tag--live' : 'ui-source-tag--static'">
                      {{ item.isLive ? '平台已审发布' : '静态编研目录' }}
                    </span>
                    <template v-if="item.level"> · {{ item.level }}</template>
                  </span>
                  <h4>{{ item.name }}</h4>
                  <p v-if="item.description || item.history">{{ item.description || item.history }}</p>
                  <span v-if="item.season || item.crowd || item.taste" class="feature-meta">
                    {{ [item.season, item.crowd, item.taste].filter(Boolean).join(' · ') }}
                  </span>
                  <span class="read-link">阅读详情 ↗</span>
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
      width="min(760px, calc(100vw - 32px))"
      class="culture-detail-dialog"
      destroy-on-close
    >
      <article v-if="selectedItem" class="detail-body">
        <p class="detail-source-row">
          <span class="ui-source-tag" :class="selectedItem.isLive ? 'ui-source-tag--live' : 'ui-source-tag--static'">
            {{ selectedItem.isLive ? '平台已审发布' : '静态编研目录' }}
          </span>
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
          <h3>细读看点</h3>
          <ul>
            <li v-for="point in selectedItem.highlights" :key="point">{{ point }}</li>
          </ul>
        </section>
        <section v-for="field in detailFields.filter(field => selectedItem[field.key] && !(field.key === 'history' && detailParagraphs.includes(selectedItem[field.key])))" :key="field.key">
          <h3>{{ field.label }}</h3>
          <p>{{ selectedItem[field.key] }}</p>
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
              <span> · </span><a :href="photo.licenseUrl" target="_blank" rel="noopener noreferrer">{{ photo.license }}</a>
            </li>
          </ul>
        </section>
      </article>
    </el-dialog>
  </main>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandButton from '@/components/BrandButton.vue'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import CultureChapterNav from '@/components/CultureChapterNav.vue'
import CultureMedia from '@/components/CultureMedia.vue'
import CityMuseumLinks from '@/components/CityMuseumLinks.vue'
import { pavilions } from '@/data/atlas/pavilions'
import { cities } from '@/data/atlas/content'
import { atlasMedia, cityVisuals, exhibitionItems, getMedia } from '@/data/atlas/visuals'
import { cultureMedia } from '@/data/cultureMedia'
import { cityGuideFor, suzhouGuide } from '@/data/cultureCityGuide'
import { get } from '@/utils/api/request'

const groups = [
  { key: 'attraction', title: '山水胜迹' },
  { key: 'activity', title: '在地日常' },
  { key: 'food', title: '风味手记' },
]
const detailFields = [
  { key: 'history', label: '历史背景' },
  { key: 'taste', label: '口味特点' },
  { key: 'restaurant', label: '推荐餐厅' },
  { key: 'crowd', label: '适宜人群' },
  { key: 'season', label: '适宜时节' },
  { key: 'tips', label: '游览贴士' },
]

const route = useRoute()
const router = useRouter()
const selectedCity = computed(() => (
  cities.find(city => city.name === route.query.city) || cities.find(city => city.id === 'suzhou')
))
const cityCover = computed(() => atlasMedia[selectedCity.value.id])
const picturedEntries = computed(() => exhibitionItems(selectedCity.value)
  .map(entry => ({ entry, media: getMedia(entry.id) }))
  .filter(({ media }) => media.src))
const cityTheme = computed(() => {
  const { ink, paper } = cityVisuals[selectedCity.value.id]
  return { '--city-ink': ink, '--city-paper': paper }
})
const cityDesignPrompt = computed(() => {
  const city = selectedCity.value
  const tags = (city.keywords || []).slice(0, 3).join('、')
  return `以江苏「${city.name}」为题创作一幅当代国风文创插画，呼应「${city.tagline}」的意境${tags ? `，融入${tags}元素` : ''}。采用宣纸暖白底色与细腻工笔设色，构图雅致留白。`
})
const cityAnchors = computed(() => {
  const anchors = [{ href: '#city-title', label: `${selectedCity.value.name}风物志` }]
  for (const group of visibleGroups.value) {
    anchors.push({ href: `#city-section-${group.key}`, label: `${group.title} (${group.items.length})` })
  }
  return anchors
})
const records = ref([])
const loading = ref(true)
const loadError = ref(false)
const selectedItem = ref(null)
const showDetail = ref(false)
const detailParagraphs = computed(() => {
  const item = selectedItem.value
  if (!item) return []
  if (Array.isArray(item.paragraphs) && item.paragraphs.length) return item.paragraphs
  if (item.description) return String(item.description).split(/\n\n+/).filter(Boolean)
  return []
})
const detailGallery = computed(() => {
  const item = selectedItem.value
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
})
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

function openCities() {
  document.getElementById('city-index-title')?.focus({ preventScroll: true })
  document.getElementById('cities')?.scrollIntoView({ block: 'start' })
}

function selectCity(city) {
  router.replace({ path: '/culture', query: { ...route.query, city: city.name }, hash: route.hash })
}

function openDetail(item) {
  selectedItem.value = item
  showDetail.value = true
}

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
      return {
        ...item,
        city: normalizedCity || item.city,
        mediaId: curated?.id,
        atlasId: curated?.atlasId,
        sources: item.sourceUrl ? [{ title: '资料来源', url: item.sourceUrl }] : (curated?.sources || []),
      }
    })
  } catch {
    if (!disposed) loadError.value = true
  } finally {
    if (!disposed) loading.value = false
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
