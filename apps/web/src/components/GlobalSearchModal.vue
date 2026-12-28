<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import { get } from '@/utils/api/request'
import { cities, items as atlasItems } from '@/data/atlas/content'
import { cityGuidesById } from '@/data/cultureCityGuide'
import {
  heritageCatalogGuide,
  artsCatalogGuide,
  celebritiesCatalogGuide,
} from '@/data/cultureCatalogGuides'
import { curatedNewsArticles } from '@/data/newsArticles'

const props = defineProps({
  modelValue: Boolean,
})
const emit = defineEmits(['update:modelValue'])

const router = useRouter()
const inputRef = ref(null)
const keyword = ref('')
const activeTab = ref('all')
const remoteLoading = ref(false)
const remoteError = ref('')
const remoteRecords = ref([])
const nextPage = ref(0)
let searchTimer = null
let requestSeq = 0

const open = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const hotKeywords = [
  '南京云锦',
  '拙政园',
  '昆曲',
  '蓝印花布',
  '扬州雕版印刷',
  '宜兴紫砂',
  '张謇',
  '苏轼',
  '东台发绣',
  '大运河',
]

const tabs = [
  { id: 'all', label: '全部' },
  { id: 'city', label: '城市风物' },
  { id: 'heritage', label: '非遗技艺' },
  { id: 'art', label: '传统艺术' },
  { id: 'celebrity', label: '历史人物' },
  { id: 'news', label: '文化动态' },
  { id: 'work', label: '社区作品' },
]

const typeLabels = {
  city: '城市风物',
  heritage: '非遗技艺',
  art: '传统艺术',
  celebrity: '历史人物',
  news: '文化动态',
  work: '社区作品',
}

const cityNameById = new Map(cities.map(c => [c.id, c.name]))

const localIndex = [
  ...cities.map(city => ({
    key: `city-${city.id}`,
    type: 'city',
    title: `${city.name} · ${city.tagline}`,
    subtitle: city.keywords.join(' · '),
    summary: city.intro,
    meta: '江苏十三城',
    searchText: `${city.name} ${city.tagline} ${city.keywords.join(' ')} ${city.intro}`.toLowerCase(),
    route: { path: '/', query: { atlas: '1', city: city.id } },
  })),
  ...atlasItems.map(item => {
    const cityName = cityNameById.get(item.cityId) || ''
    return {
      key: `atlas-${item.id}`,
      type: 'city',
      title: item.title,
      subtitle: `${cityName} · ${item.category}`,
      summary: item.summary,
      meta: cityName,
      searchText: `${item.title} ${cityName} ${item.category} ${item.summary} ${(item.body || []).join(' ')}`.toLowerCase(),
      route: { path: '/', query: { atlas: '1', city: item.cityId, item: item.id } },
    }
  }),
  ...Object.values(cityGuidesById).flat()
    .filter(entry => !entry.atlasId)
    .map(entry => ({
      key: `guide-city-${entry.id}`,
      type: 'city',
      title: entry.name,
      subtitle: `${entry.city} · ${entry.featureType === 'food' ? '风味手记' : entry.featureType === 'attraction' ? '山水胜迹' : '在地日常'}`,
      summary: entry.description || '',
      meta: entry.city,
      searchText: `${entry.name} ${entry.city} ${entry.description || ''} ${entry.taste || ''} ${entry.history || ''} ${(entry.paragraphs || []).join(' ')}`.toLowerCase(),
      route: { path: '/culture', query: { city: entry.city, item: entry.id }, hash: '#cities' },
    })),
  ...heritageCatalogGuide.map(item => ({
    key: `heritage-${item.id}`,
    type: 'heritage',
    title: item.name,
    subtitle: [item.region, item.category, item.level].filter(Boolean).join(' · '),
    summary: item.description || item.history || '',
    meta: item.region || '江苏',
    searchText: `${item.name} ${item.region} ${item.category} ${item.level} ${(item.tags || []).join(' ')} ${item.description} ${item.history || ''}`.toLowerCase(),
    route: { path: '/feiyi', query: { id: String(item.id) } },
  })),
  ...artsCatalogGuide.map(item => ({
    key: `art-${item.id}`,
    type: 'art',
    title: item.name,
    subtitle: [item.region, item.type, item.level].filter(Boolean).join(' · '),
    summary: item.brief || item.description || '',
    meta: item.type || '传统艺术',
    searchText: `${item.name} ${item.region} ${item.type} ${item.level} ${item.brief || ''} ${item.history || ''}`.toLowerCase(),
    route: { path: '/traditional-arts', query: { id: String(item.id) } },
  })),
  ...celebritiesCatalogGuide.map(item => ({
    key: `celebrity-${item.id}`,
    type: 'celebrity',
    title: item.name,
    subtitle: [item.dynasty, item.city, item.field].filter(Boolean).join(' · '),
    summary: item.brief || item.description || '',
    meta: item.dynasty || '江苏先贤',
    searchText: `${item.name} ${item.city} ${item.dynasty} ${item.field} ${item.title || ''} ${item.brief || ''} ${item.description || ''} ${(item.works || []).join(' ')}`.toLowerCase(),
    route: { path: '/celebrities', query: { id: String(item.id) } },
  })),
  ...curatedNewsArticles.map(item => ({
    key: `news-${item.id}`,
    type: 'news',
    title: item.title,
    subtitle: [item.category, item.city, item.source].filter(Boolean).join(' · '),
    summary: item.summary || '',
    meta: item.category || '文化动态',
    searchText: `${item.title} ${item.category} ${item.city} ${(item.cities || []).join(' ')} ${item.summary} ${(item.sections || []).map(s => `${s.heading} ${(s.paragraphs || []).join(' ')}`).join(' ')}`.toLowerCase(),
    route: { path: '/news', query: { id: String(item.id) } },
  })),
]

function mapRemoteItem(item) {
  const type = item.type === 'arts' ? 'art' : item.type
  let route = { path: '/culture' }
  if (type === 'news') route = { path: '/news', query: { id: String(item.id) } }
  else if (type === 'work') route = { path: '/gallery', query: { id: String(item.id) } }
  else if (type === 'heritage') route = { path: '/feiyi', query: { id: String(item.id) } }
  else if (type === 'art') route = { path: '/traditional-arts', query: { id: String(item.id) } }
  else if (type === 'celebrity') route = { path: '/celebrities', query: { id: String(item.id) } }
  return {
    key: `remote-${type}-${item.id}`,
    type: typeLabels[type] ? type : 'city',
    title: item.title || '未命名条目',
    subtitle: [item.city, item.category].filter(Boolean).join(' · ') || typeLabels[type] || '在线档案',
    summary: item.description || '',
    meta: typeLabels[type] || '在线档案',
    route,
  }
}

const localMatches = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  if (!q) return []
  const tokens = q.split(/\s+/).filter(Boolean)
  return localIndex
    .filter(entry => tokens.every(token => entry.searchText.includes(token)))
    .sort((a, b) => {
      const aExact = a.title.toLowerCase().includes(q) ? 1 : 0
      const bExact = b.title.toLowerCase().includes(q) ? 1 : 0
      return bExact - aExact
    })
})

const mergedResults = computed(() => {
  // Only collapse a static guide when the online catalog has the same title.
  // Distinct published records keep their own detail URLs even with equal names.
  const key = item => `${item.type}::${item.title}`
  const published = new Set(remoteRecords.value.map(key))
  return [...remoteRecords.value, ...localMatches.value.filter(item => !published.has(key(item)))]
})

const filteredResults = computed(() => {
  if (activeTab.value === 'all') return mergedResults.value
  return mergedResults.value.filter(item => item.type === activeTab.value)
})

const tabCounts = computed(() => {
  const counts = { all: mergedResults.value.length }
  for (const item of mergedResults.value) {
    counts[item.type] = (counts[item.type] || 0) + 1
  }
  return counts
})

async function fetchRemote(q, pageNum = 1) {
  const seq = ++requestSeq
  remoteLoading.value = true
  remoteError.value = ''
  try {
    const res = await get('/search', { keyword: q, searchType: 'all', pageSize: 20, pageNum })
    if (seq !== requestSeq) return
    if (res.code === 200 && Array.isArray(res.data?.records)) {
      remoteRecords.value.push(...res.data.records.map(mapRemoteItem))
      nextPage.value = pageNum < res.data.pages ? pageNum + 1 : 0
    } else {
      remoteError.value = res.message || '在线检索失败'
    }
  } catch {
    if (seq === requestSeq) {
      remoteError.value = '在线检索失败'
    }
  } finally {
    if (seq === requestSeq) remoteLoading.value = false
  }
}

watch(keyword, (val) => {
  clearTimeout(searchTimer)
  const q = val.trim()
  requestSeq++
  remoteLoading.value = Boolean(q)
  remoteError.value = ''
  remoteRecords.value = []
  nextPage.value = 0
  if (!q) return
  searchTimer = setTimeout(() => fetchRemote(q), 220)
})

watch(open, (isOpen) => {
  if (isOpen) {
    nextTick(() => inputRef.value?.focus())
  }
})

function pickHotKeyword(word) {
  keyword.value = word
  activeTab.value = 'all'
  nextTick(() => inputRef.value?.focus())
}

function goResult(item) {
  open.value = false
  router.push(item.route)
}

function goCreateWithKeyword() {
  const q = keyword.value.trim()
  open.value = false
  router.push({
    path: '/design',
    query: q ? { prompt: `以江苏「${q}」文化为灵感，创作一幅宣纸水墨与工笔设色结合的当代文创插画，构图典雅克制。` } : {},
  })
}

function handleGlobalShortcut(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    open.value = !open.value
  }
}

onMounted(() => window.addEventListener('keydown', handleGlobalShortcut))
onUnmounted(() => {
  clearTimeout(searchTimer)
  window.removeEventListener('keydown', handleGlobalShortcut)
})
</script>

<template>
  <el-dialog
    v-model="open"
    title="全站文化检索"
    width="min(760px, calc(100vw - 24px))"
    class="global-search-dialog"
    :append-to-body="true"
  >
    <div class="search-shell">
      <div class="search-bar">
        <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="7.5" stroke="currentColor" stroke-width="1.8" />
          <path d="M20 20L16.65 16.65" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
        <input
          ref="inputRef"
          v-model="keyword"
          type="search"
          class="search-input"
          placeholder="搜索十三城风物、非遗技艺、传统艺术、历史人物、动态或社区作品…"
          aria-label="搜索江苏文化内容"
        />
        <button v-if="keyword" type="button" class="search-clear" aria-label="清空搜索" @click="keyword = ''">清空</button>
        <kbd class="search-kbd">Esc</kbd>
      </div>

      <div v-if="!keyword.trim()" class="search-discover">
        <div class="discover-block">
          <p class="discover-label">常用文化线索</p>
          <div class="hot-chips">
            <button v-for="word in hotKeywords" :key="word" type="button" class="hot-chip" @click="pickHotKeyword(word)">
              {{ word }}
            </button>
          </div>
        </div>
        <div class="discover-block">
          <p class="discover-label">直达文化篇章</p>
          <div class="quick-links">
            <router-link to="/culture" class="quick-link" @click="open = false">
              <strong>江苏十三城图鉴</strong>
              <span>按地市浏览风物与工艺脉络</span>
            </router-link>
            <router-link to="/feiyi" class="quick-link" @click="open = false">
              <strong>非物质文化遗产</strong>
              <span>18 项江苏代表性非遗目录</span>
            </router-link>
            <router-link to="/news" class="quick-link" @click="open = false">
              <strong>文化动态</strong>
              <span>浏览已发布的文化资讯与专题</span>
            </router-link>
            <router-link to="/gallery" class="quick-link" @click="open = false">
              <strong>社区作品图库</strong>
              <span>鉴赏影像、样机预览与灵感再创作</span>
            </router-link>
          </div>
        </div>
      </div>

      <div v-else class="search-results">
        <div class="result-tabs" role="tablist" aria-label="检索分类筛选">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            role="tab"
            class="result-tab"
            :class="{ active: activeTab === tab.id }"
            :aria-selected="activeTab === tab.id"
            @click="activeTab = tab.id"
          >
            <span>{{ tab.label }}</span>
            <small>{{ tabCounts[tab.id] || 0 }}</small>
          </button>
        </div>

        <p v-if="remoteLoading" class="search-status" role="status">正在同步检索在线作品与文化动态…</p>
        <p v-else-if="remoteError" class="search-status">{{ remoteError }}（已展示本地馆藏目录结果）</p>

        <ul v-if="filteredResults.length" class="result-list">
          <li v-for="item in filteredResults" :key="item.key">
            <button type="button" class="result-item" @click="goResult(item)">
              <span class="result-badge">{{ typeLabels[item.type] || '档案' }}</span>
              <span class="result-copy">
                <strong>{{ item.title }}</strong>
                <small>{{ item.subtitle }}</small>
                <span v-if="item.summary" class="result-summary">{{ item.summary }}</span>
              </span>
              <span class="result-arrow" aria-hidden="true">↗</span>
            </button>
          </li>
        </ul>

        <button v-if="nextPage && !remoteLoading" type="button" class="ui-btn-secondary" @click="fetchRemote(keyword.trim(), nextPage)">加载更多在线结果</button>
        <div v-if="!filteredResults.length && !remoteLoading && !nextPage" class="search-empty">
          <p>未在当前分类下找到与「{{ keyword.trim() }}」直接匹配的条目。</p>
          <div class="search-empty-actions">
            <button v-if="activeTab !== 'all'" type="button" class="ui-btn-secondary" @click="activeTab = 'all'">查看全部分类</button>
            <button type="button" class="ui-btn-secondary" @click="goCreateWithKeyword">用「{{ keyword.trim() }}」去 AI 创作 ↗</button>
          </div>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.search-shell {
  display: grid;
  gap: var(--sp-4);
  font-family: var(--brand-sans);
  color: var(--ink-primary);
}
.search-bar {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  padding: 0 var(--sp-3);
  min-height: 48px;
  background: var(--surface-card);
  border: 1px solid var(--border-control);
  border-radius: var(--radius-sm);
}
.search-bar:focus-within {
  border-color: var(--brand-red);
}
.search-icon {
  color: var(--ink-muted);
  flex-shrink: 0;
}
.search-input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ink-primary);
  font: 400 15px/1.5 var(--brand-sans);
  padding: var(--sp-2) 0;
}
.search-clear {
  border: 0;
  background: transparent;
  color: var(--ink-muted);
  font-size: 12px;
  padding: 6px 8px;
  cursor: pointer;
}
.search-clear:hover {
  color: var(--brand-red);
}
.search-kbd {
  font: 400 12px/1 var(--brand-sans);
  color: var(--ink-muted);
  padding: 4px 6px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-inset);
  flex-shrink: 0;
}
.search-discover {
  display: grid;
  gap: var(--sp-6);
}
.discover-block {
  display: grid;
  gap: var(--sp-3);
}
.discover-label {
  margin: 0;
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--ink-muted);
}
.hot-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
.hot-chip {
  min-height: 32px;
  padding: 0 var(--sp-3);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-secondary);
  font: 400 13px/1 var(--brand-sans);
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-ui), color var(--duration-fast) var(--ease-ui);
}
.hot-chip:hover {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.quick-links {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-3);
}
.quick-link {
  display: grid;
  gap: 4px;
  padding: var(--sp-3) var(--sp-4);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  text-decoration: none;
  transition: border-color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.quick-link strong {
  font: 600 14px/1.4 var(--brand-serif);
  color: var(--ink-primary);
}
.quick-link span {
  font-size: 12px;
  line-height: 1.5;
  color: var(--ink-muted);
}
.quick-link:hover {
  border-color: var(--brand-red);
  background: var(--surface-paper-warm);
}
.result-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
  padding-bottom: var(--sp-3);
  border-bottom: 1px solid var(--border-subtle);
}
.result-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 var(--sp-3);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-secondary);
  font: 400 12px/1 var(--brand-sans);
  cursor: pointer;
}
.result-tab small {
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}
.result-tab.active {
  border-color: var(--brand-red);
  background: var(--brand-red);
  color: #fff;
}
.result-tab.active small {
  color: rgb(255 255 255 / 85%);
}
.search-status {
  margin: 0;
  font-size: 12px;
  color: var(--ink-muted);
}
.result-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: min(52vh, 420px);
  overflow-y: auto;
  display: grid;
}
.result-list li {
  border-bottom: 1px solid var(--border-subtle);
}
.result-item {
  width: 100%;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--sp-3);
  padding: var(--sp-3) var(--sp-2);
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-ui);
}
.result-item:hover {
  background: var(--surface-inset);
}
.result-badge {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 8px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--brand-deep-green);
  font-size: 12px;
  white-space: nowrap;
}
.result-copy {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.result-copy strong {
  font: 600 15px/1.4 var(--brand-serif);
  color: var(--ink-primary);
}
.result-copy small {
  font-size: 12px;
  color: var(--ink-muted);
}
.result-summary {
  font-size: 13px;
  line-height: 1.6;
  color: var(--ink-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.result-arrow {
  color: var(--brand-red);
  font-size: 14px;
  padding-top: 2px;
}
.search-empty {
  padding: var(--sp-8) var(--sp-4);
  text-align: center;
  border: 1px solid var(--border-subtle);
  background: var(--surface-card);
  border-radius: var(--radius-sm);
}
.search-empty p {
  margin: 0 0 var(--sp-4);
  font-size: 14px;
  color: var(--ink-secondary);
}
.search-empty-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--sp-3);
}
@media (max-width: 767px) {
  .quick-links {
    grid-template-columns: 1fr;
  }
  .search-kbd {
    display: none;
  }
}
</style>
