<template>
  <div class="feiyi-container culture-chapter" data-chapter-art="heritage">
    <CultureChapterHeader kind="heritage" />
    <main class="main-content heritage-catalogue">
      <div class="left-content">
        <section class="catalogue-tools" aria-label="搜索和筛选项目">
          <input v-model.trim="searchKeyword" type="search" aria-label="搜索项目、传承人或地区" placeholder="搜索项目、传承人或地区">
          <div class="catalogue-selects">
            <label>地区
              <select v-model="filter.region"><option value="">全部地区</option><option v-for="region in regions" :key="region">{{ region }}</option></select>
            </label>
            <label>级别
              <select v-model="filter.level"><option value="">全部级别</option><option v-for="level in levels" :key="level">{{ level }}</option></select>
            </label>
            <button v-if="filtersActive" type="button" class="catalogue-reset" @click="resetFilter">清除筛选</button>
          </div>
          <div v-if="categories.length" class="catalogue-categories" role="group" aria-label="项目分类">
            <button v-for="category in ['', ...categories]" :key="category" type="button"
              :aria-pressed="filter.category === category" @click="filter.category = category">{{ category || '全部' }}</button>
          </div>
        </section>
        <section class="projects-section">
          <div class="section-header">
            <h3 class="section-title">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M19 3H5C3.89543 3 3 3.89543 3 5V19C3 20.1046 3.89543 21 5 21H19C20.1046 21 21 20.1046 21 19V5C21 3.89543 20.1046 3 19 3Z" stroke="currentColor" stroke-width="2"/>
                <path d="M3 9H21" stroke="currentColor" stroke-width="2"/>
                <path d="M9 21V9" stroke="currentColor" stroke-width="2"/>
              </svg>
              项目图录
            </h3>
            <div class="view-controls">
              <span aria-live="polite" class="result-count" v-if="!pageLoading && !loadError">共 <strong>{{ filteredItems.length }}</strong> 项结果</span>
              <div class="view-modes">
                <button 
                  class="view-mode-btn" 
                  :class="{ active: viewMode === 'grid' }"
                  :aria-pressed="viewMode === 'grid'"
                  @click="viewMode = 'grid'"
                  title="网格视图"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/>
                    <rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/>
                    <rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/>
                    <rect x="14" y="14" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/>
                  </svg>
                </button>
                <button 
                  class="view-mode-btn" 
                  :class="{ active: viewMode === 'list' }"
                  :aria-pressed="viewMode === 'list'"
                  @click="viewMode = 'list'"
                  title="列表视图"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M8 6H21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    <path d="M8 12H21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    <path d="M8 18H21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    <circle cx="4" cy="6" r="1" fill="currentColor"/>
                    <circle cx="4" cy="12" r="1" fill="currentColor"/>
                    <circle cx="4" cy="18" r="1" fill="currentColor"/>
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <p v-if="liveSyncError && !pageLoading" class="ui-sync-notice" role="status">
            <span>{{ liveSyncError }}</span>
            <button type="button" class="ui-btn-text" @click="loadPage">重新加载</button>
          </p>

          <TransitionGroup 
            :name="viewMode === 'grid' ? 'grid-fade' : 'list-fade'" 
            tag="div" 
            :class="['projects-container', viewMode === 'grid' ? 'projects-grid' : 'projects-list']"
          >
            <div 
              v-for="item in paginatedItems"
              :key="item.id" 
              class="project-card"
              @click="goToDetail(item)"
            >
              <div v-if="coverFor(item)" class="card-image">
                <img v-media-guard :src="coverFor(item).src" :alt="coverFor(item).alt" loading="lazy" @error="markUnavailable($event)">
              </div>
              <div class="card-content">
                <p class="print-meta">
                  <span>{{ [item.category, item.level].filter(Boolean).join(' · ') }}</span>
                  <span class="ui-source-tag" :class="item.curated ? 'ui-source-tag--static' : 'ui-source-tag--live'">
                    {{ item.curated ? '静态编研目录' : '平台已审发布' }}
                  </span>
                </p>
                <h4 class="project-title"><button type="button" class="project-open" @click.stop="goToDetail(item)">{{ item.name }}</button></h4>
                <div class="project-meta">
                  <span class="meta-item">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <path d="M21 10C21 17 12 23 12 23C12 23 3 17 3 10C3 7.61305 3.94821 5.32387 5.63604 3.63604C7.32387 1.94821 9.61305 1 12 1C14.3869 1 16.6761 1.94821 18.364 3.63604C20.0518 5.32387 21 7.61305 21 10Z" stroke="currentColor" stroke-width="2"/>
                      <circle cx="12" cy="10" r="3" stroke="currentColor" stroke-width="2"/>
                    </svg>
                    {{ item.region }}
                  </span>
                  <span class="meta-item" v-if="item.inheritor">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21" stroke="currentColor" stroke-width="2"/>
                      <circle cx="12" cy="7" r="4" stroke="currentColor" stroke-width="2"/>
                    </svg>
                    {{ item.inheritor }}
                  </span>
                </div>
                <p class="project-description">{{ item.description }}</p>
                <div class="card-footer">
                  <div class="card-tags">
                    <span v-for="tag in (item.tags || []).slice(0, 3)" :key="tag" class="card-tag">{{ tag }}</span>
                  </div>
                  <div class="print-actions">
                    <button v-if="!item.curated" type="button" :aria-pressed="item.isFavorite" @click.stop="toggleFavorite(item)">{{ item.isFavorite ? '已收藏' : '收藏' }}</button>
                    <button type="button" @click.stop="shareItem(item)">分享</button>
                  </div>
                </div>
              </div>
            </div>
          </TransitionGroup>

          <nav v-if="totalPages > 1" class="ui-pager heritage-pager" aria-label="非遗图录分页">
            <button type="button" class="ui-btn-secondary" :disabled="currentPage <= 1" @click="handleCurrentChange(currentPage - 1)">上一页</button>
            <div class="pager-pages" role="group" aria-label="页码">
              <button
                v-for="page in totalPages"
                :key="page"
                type="button"
                class="pager-num"
                :aria-current="currentPage === page ? 'page' : undefined"
                @click="handleCurrentChange(page)"
              >{{ page }}</button>
            </div>
            <button type="button" class="ui-btn-secondary" :disabled="currentPage >= totalPages" @click="handleCurrentChange(currentPage + 1)">下一页</button>
            <span class="ui-pager__info">第 {{ currentPage }} / {{ totalPages }} 页 · 共 {{ filteredItems.length }} 项</span>
          </nav>

          <CulturePageState :loading="pageLoading" :error="loadError" :empty="!filteredItems.length" :filtered="filtersActive" unpublished="非遗项目尚未发布" @retry="loadPage" @reset="resetFilter" />
        </section>
      </div>

    </main>

    <el-dialog
      v-model="showDetailDialog"
      :title="selectedItem?.name || '项目详情'"
      width="min(800px, calc(100vw - 32px))"
      class="detail-dialog"
      destroy-on-close
    >
      <div v-if="selectedItem" class="detail-content">
        <div class="detail-header">
          <div v-if="coverFor(selectedItem)" class="detail-image">
            <img v-media-guard loading="lazy" :src="coverFor(selectedItem).src" :alt="coverFor(selectedItem).alt" @error="markUnavailable($event)">
          </div>
          <div class="detail-info">

            <p v-if="coverFor(selectedItem)?.credit" class="print-credit">
              {{ coverFor(selectedItem).credit }}
              <a v-if="coverFor(selectedItem).sourceUrl" :href="coverFor(selectedItem).sourceUrl" target="_blank" rel="noopener noreferrer">图源</a>
              <a v-if="coverFor(selectedItem).licenseUrl" :href="coverFor(selectedItem).licenseUrl" target="_blank" rel="noopener noreferrer">{{ coverFor(selectedItem).license }}</a>
            </p>
            <div class="detail-meta">
              <span class="ui-source-tag" :class="selectedItem.curated ? 'ui-source-tag--static' : 'ui-source-tag--live'">
                {{ selectedItem.curated ? '静态编研目录' : '平台已审发布' }}
              </span>
              <span v-if="selectedItem.level" class="meta-tag">{{ selectedItem.level }}</span>
              <span class="meta-tag">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M4 19.5C4 18.837 4.26339 18.2011 4.73223 17.7322C5.20107 17.2634 5.83696 17 6.5 17H20" stroke="currentColor" stroke-width="2"/>
                  <path d="M6.5 2H20V22H6.5C5.83696 22 5.20107 21.7366 4.73223 21.2678C4.26339 20.7989 4 20.163 4 19.5V4.5C4 3.83696 4.26339 3.20107 4.73223 2.73223C5.20107 2.26339 5.83696 2 6.5 2Z" stroke="currentColor" stroke-width="2"/>
                </svg>
                {{ selectedItem.category }}
              </span>
              <span class="meta-tag">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M21 10C21 17 12 23 12 23C12 23 3 17 3 10C3 7.61305 3.94821 5.32387 5.63604 3.63604C7.32387 1.94821 9.61305 1 12 1C14.3869 1 16.6761 1.94821 18.364 3.63604C20.0518 5.32387 21 7.61305 21 10Z" stroke="currentColor" stroke-width="2"/>
                  <circle cx="12" cy="10" r="3" stroke="currentColor" stroke-width="2"/>
                </svg>
                {{ selectedItem.region }}
              </span>
              <span class="meta-tag" v-if="selectedItem.inheritor">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21" stroke="currentColor" stroke-width="2"/>
                  <circle cx="12" cy="7" r="4" stroke="currentColor" stroke-width="2"/>
                </svg>
                {{ selectedItem.inheritor }}
              </span>
            </div>
            <div class="detail-tags" v-if="selectedItem.tags && selectedItem.tags.length">
              <span v-for="tag in selectedItem.tags" :key="tag" class="detail-tag">{{ tag }}</span>
            </div>
          </div>
        </div>
        <div class="detail-body">
          <div class="detail-section">
            <h4>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" stroke-width="2"/>
                <path d="M14 2V8H20" stroke="currentColor" stroke-width="2"/>
              </svg>
              项目深度解读
            </h4>
            <p v-for="para in detailParagraphs(selectedItem)" :key="para" class="detail-para">{{ para }}</p>
          </div>
          <div v-if="selectedItem.figures.length" class="detail-section">
            <h4>项目图录（{{ selectedItem.figures.length }} 张细部与延伸影像）</h4>
            <div class="craft-images">
              <CatalogFigure v-for="media in selectedItem.figures" :key="media.src" :media="media" />
            </div>
          </div>
          <div class="detail-section" v-if="selectedItem.history">
            <h4>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
                <path d="M12 6V12L16 14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
              历史渊源
            </h4>
            <p>{{ selectedItem.history }}</p>
          </div>
          <div class="detail-section" v-if="selectedItem.protection">
            <h4>保护与当代传承</h4>
            <p>{{ selectedItem.protection }}</p>
          </div>
          <div class="detail-section" v-if="selectedItem.features && selectedItem.features.length">
            <h4>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M22 11.08V12C21.9988 14.1564 21.3005 16.2547 20.0093 17.9818C18.7182 19.709 16.9033 20.9725 14.8354 21.5839C12.7674 22.1953 10.5573 22.1219 8.53447 21.3746C6.51168 20.6273 4.78465 19.2461 3.61096 17.4371C2.43727 15.628 1.87979 13.4881 2.02168 11.3363C2.16356 9.18455 2.99721 7.13631 4.39828 5.49706C5.79935 3.85781 7.69279 2.71537 9.79619 2.24013C11.8996 1.7649 14.1003 1.98232 16.07 2.85999" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                <path d="M22 4L12 14.01L9 11.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
              主要特征
            </h4>
            <ul class="feature-list">
              <li v-for="(feature, index) in selectedItem.features" :key="index">
                <span class="feature-icon">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <path d="M20 6L9 17L4 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </span>
                {{ feature }}
              </li>
            </ul>
          </div>
        </div>
        <CatalogInspiration :entry="selectedItem" :guide="heritageCatalogGuide" />
        <div class="detail-actions">
          <button v-if="!selectedItem.curated" class="action-btn primary" @click="toggleFavorite(selectedItem)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M20.84 4.61C20.3292 4.099 19.7228 3.69364 19.0554 3.41708C18.3879 3.14052 17.6725 2.99817 16.95 2.99817C16.2275 2.99817 15.5121 3.14052 14.8446 3.41708C14.1772 3.69364 13.5708 4.099 13.06 4.61L12 5.67L10.94 4.61C9.9083 3.57831 8.50903 2.99871 7.05 2.99871C5.59096 2.99871 4.19169 3.57831 3.16 4.61C2.1283 5.64169 1.54871 7.04097 1.54871 8.5C1.54871 9.95903 2.1283 11.3583 3.16 12.39L4.22 13.45L12 21.23L19.78 13.45L20.84 12.39" 
                :fill="selectedItem.isFavorite ? '#C00C00' : 'none'"
                :stroke="selectedItem.isFavorite ? '#C00C00' : 'currentColor'"
                stroke-width="2"/>
            </svg>
            {{ selectedItem.isFavorite ? '已收藏' : '收藏项目' }}
          </button>
          <button class="action-btn" @click="shareItem(selectedItem)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <circle cx="18" cy="5" r="3" stroke="currentColor" stroke-width="2"/>
              <circle cx="6" cy="12" r="3" stroke="currentColor" stroke-width="2"/>
              <circle cx="18" cy="19" r="3" stroke="currentColor" stroke-width="2"/>
              <path d="M8.59 13.51L15.42 17.49" stroke="currentColor" stroke-width="2"/>
              <path d="M15.41 6.51L8.59 10.49" stroke="currentColor" stroke-width="2"/>
            </svg>
            分享
          </button>
        </div>
      </div>
    </el-dialog>

    <transition name="fade">
      <div class="back-to-top" v-show="showBackTop" @click="scrollToTop">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M12 19V5M5 12L12 5L19 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
    </transition>
  </div>
</template>

<script setup>
import CatalogInspiration from '@/components/CatalogInspiration.vue'
import { useDetailRoute } from '@/utils/useDetailRoute'
import { catalogueMedia, catalogueFigures } from "@/data/assets.config.js"
import CatalogFigure from "@/components/CatalogFigure.vue"
import { heritageCatalogGuide } from "@/data/cultureCatalogGuides.js"
import CultureChapterHeader from "@/components/CultureChapterHeader.vue"
import CulturePageState from "@/components/CulturePageState.vue"
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { ElDialog, ElMessage } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/message/style/css'
import { get, post, getToken } from '@/utils/api/request'

const filter = ref({
  level: '',
  category: '',
  region: ''
})

const searchKeyword = ref('')
const currentPage = ref(1)
const pageSize = ref(9)
const viewMode = ref('grid')
const showDetailDialog = ref(false)
const selectedItem = ref(null)
const showBackTop = ref(false)

const heritageItems = ref(heritageCatalogGuide.map(mapGuideItem))
const filtersActive = computed(() => Boolean(searchKeyword.value || Object.values(filter.value).some(Boolean)))
const categories = computed(() => distinctValues('category'))
const regions = computed(() => distinctValues('region'))
const levels = computed(() => distinctValues('level'))
const pageLoading = ref(false)
const loadError = ref('')

function distinctValues(field) {
  return [...new Set(heritageItems.value.map(item => item[field]).filter(Boolean))]
}

watch([searchKeyword, () => filter.value.category, () => filter.value.level, () => filter.value.region], () => {
  currentPage.value = 1
})

const filteredItems = computed(() => {
  let result = heritageItems.value
  if (filter.value.level) {
    result = result.filter(item => item.level === filter.value.level)
  }
  if (filter.value.category) {
    result = result.filter(item => item.category === filter.value.category)
  }
  if (filter.value.region) {
    result = result.filter(item => item.region === filter.value.region)
  }
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase()
    result = result.filter(item => 
      (item.name || '').toLowerCase().includes(keyword) ||
      (item.category || '').toLowerCase().includes(keyword) ||
      (item.inheritor || '').toLowerCase().includes(keyword) ||
      (item.region || '').toLowerCase().includes(keyword) ||
      (item.tags && item.tags.some(tag => tag.toLowerCase().includes(keyword)))
    )
  }
  return result
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredItems.value.length / pageSize.value)))

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  const end = start + pageSize.value
  return filteredItems.value.slice(start, end)
})

function resetFilter() {
  filter.value = { level: '', category: '', region: '' }
  searchKeyword.value = ''
  currentPage.value = 1
}

function handleSizeChange(size) {
  pageSize.value = size
  currentPage.value = 1
}

function handleCurrentChange(current) {
  currentPage.value = current
  scrollToTop()
}

const goToDetail = useDetailRoute({
  selected: selectedItem, visible: showDetailDialog, endpoint: 'heritage',
  local: heritageCatalogGuide, map: item => item.curated ? mapGuideItem(item) : mapLiveItem(item),
})

async function toggleFavorite(item) {
  if (!getToken()) { ElMessage.warning('请先登录'); return }
  const result = await post('/collections/toggle', { targetType: 'heritage', targetId: item.id })
  if (result.code !== 200) { ElMessage.error(result.message || '收藏失败'); return }
  item.isFavorite = result.data
  ElMessage.success(result.message)
}

async function shareItem(item) {
  const url = new URL(window.location.href)
  url.searchParams.set('id', item.id)
  try {
    if (navigator.share) {
      await navigator.share({ title: item.name, text: item.description, url: url.href })
    } else {
      await navigator.clipboard.writeText(url.href)
      ElMessage.success('链接已复制')
    }
  } catch (error) {
    if (error.name !== 'AbortError') ElMessage.warning('分享失败，请复制页面地址')
  }
}

const unavailable = ref(new Set())

function coverFor(item) {
  if (item.imageUrl && !unavailable.value.has(item.imageUrl)) {
    return { src: item.imageUrl, alt: item.name }
  }
  const asset = catalogueMedia(item.atlasId || item.name)
  return asset && !unavailable.value.has(asset.src) ? asset : null
}

function markUnavailable(event) {
  unavailable.value.add(event.currentTarget.getAttribute('src'))
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function handleScroll() {
  showBackTop.value = window.scrollY > 300
}

function detailParagraphs(item) {
  if (!item) return []
  if (Array.isArray(item.paragraphs) && item.paragraphs.length) return item.paragraphs
  const raw = item.content || item.description || ''
  return String(raw).replace(/<\/?p>/gi, '\n\n').replace(/<[^>]+>/g, '').split(/\n\n+/).map(s => s.trim()).filter(Boolean)
}

function mapGuideItem(item) {
  return {
    ...item,
    curated: true,
    imageUrl: '',
    figures: catalogueFigures(item),
    isFavorite: false,
  }
}

function mapLiveItem(item) {
  const levelNames = { 1: '国家级', 2: '省级', 3: '市级' }
  const guideMatch = heritageCatalogGuide.find(g => g.name === item.name || (item.atlasId && g.atlasId === item.atlasId))
  return {
    ...guideMatch,
    ...item,
    curated: false,
    level: levelNames[item.level] || guideMatch?.level || '',
    region: item.city || item.region || guideMatch?.region || '',
    inheritor: item.inheritor || guideMatch?.inheritor || '',
    description: item.description && item.description.length >= 28 ? item.description : (guideMatch?.description || item.description || ''),
    history: item.history || guideMatch?.history || '',
    features: Array.isArray(item.features) && item.features.length ? item.features : (guideMatch?.features || []),
    tags: Array.isArray(item.tags) && item.tags.length ? item.tags : (guideMatch?.tags || []),
    imageUrl: item.coverImage || '',
    figures: catalogueFigures({ ...guideMatch, ...item }),
    isFavorite: false,
  }
}

const liveSyncError = ref('')

async function loadPage() {
  loadError.value = ''
  liveSyncError.value = ''
  const all = []
  try {
    for (let pageNum = 1; ; pageNum++) {
      const result = await get('/heritage/list', { pageNum, pageSize: 100 })
      if (result.code !== 200 || !Array.isArray(result.data?.records)) {
        throw new Error(result.message || '非遗数据加载失败')
      }
      all.push(...result.data.records)
      if (pageNum >= (Number(result.data.pages) || 1)) break
    }
  } catch (err) {
    loadError.value = all.length ? '' : (err?.message || '')
    liveSyncError.value = '在线非遗资料暂不可用，当前展示站内静态编研目录。'
  }
  const liveItems = all.map(mapLiveItem)
  const seenNames = new Set(liveItems.map(item => item.name))
  const guideExtras = heritageCatalogGuide
    .filter(item => !seenNames.has(item.name))
    .map(mapGuideItem)
  heritageItems.value = [...liveItems, ...guideExtras]
  if (heritageItems.value.length) loadError.value = ''
  pageLoading.value = false
}
onMounted(() => { loadPage(); window.addEventListener('scroll', handleScroll) })

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
})
</script>

<style scoped>
.feiyi-container {
  --primary-color: #1a1a1a;
  --accent-color: #C00C00;
  --accent-light: #ff4d4d;
  --accent-gradient: linear-gradient(135deg, #C00C00 0%, #8B0000 100%);
  --background-color: #FAFAFA;
  --card-bg: #FFFFFF;
  --text-color: #333333;
  --light-text: #666666;
  --border-color: #E8E8E8;
  --sidebar-bg: #F5F5F5;
  --shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.06);
  --shadow-md: 0 4px 16px rgba(0, 0, 0, 0.1);
  --shadow-lg: 0 8px 32px rgba(0, 0, 0, 0.12);
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  min-height: 100vh;
  background-color: var(--background-color);
  font-family: var(--brand-sans);
  color: var(--text-color);
  padding-top: 70px;
  position: relative;
  overflow-x: hidden;
}

.floating-particles {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.particle {
  position: absolute;
  background: var(--accent-color);
  border-radius: 50%;
  opacity: 0.1;
  animation: floatParticle 20s infinite linear;
}

@keyframes floatParticle {
  0% {
    transform: translateY(100vh) rotate(0deg);
    opacity: 0;
  }
  10% {
    opacity: 0.1;
  }
  90% {
    opacity: 0.1;
  }
  100% {
    transform: translateY(-100px) rotate(360deg);
    opacity: 0;
  }
}

.page-header {
  background-image: url('/background4.png');
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  color: white;
  padding: 80px 0 100px;
  position: relative;
  overflow: hidden;
}

.header-bg-pattern {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.3) 0%, rgba(0, 0, 0, 0.5) 100%);
  z-index: 0;
  pointer-events: none;
}

.header-wave {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  line-height: 0;
}

.header-wave svg {
  width: 100%;
  height: 80px;
}

.header-content {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
  text-align: center;
  position: relative;
  z-index: 2;
}

.page-title {
  font-size: 42px;
  font-weight: 700;
  margin: 0 0 12px 0;
  letter-spacing: 4px;
  color: white;
  position: relative;
  z-index: 2;
}

.title-char {
  display: inline-block;
  animation: charFadeIn 0.6s ease forwards;
  opacity: 0;
}

@keyframes charFadeIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.page-subtitle {
  font-size: 18px;
  margin: 0 0 40px 0;
  opacity: 0.9;
  letter-spacing: 2px;
  color: white;
  position: relative;
  z-index: 2;
}

.header-stats {
  display: flex;
  justify-content: center;
  gap: 60px;
  margin-bottom: 40px;
  position: relative;
  z-index: 2;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 16px;
  background: rgba(255, 255, 255, 0.1);
  padding: 16px 24px;
  border-radius: var(--radius-md);
  background: var(--brand-overlay);
  transition: transform 0.3s ease, background 0.3s ease;
}

.stat-item:hover {
  transform: translateY(-4px);
  background: rgba(255, 255, 255, 0.15);
}

.stat-icon {
  width: 48px;
  height: 48px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-info {
  display: flex;
  flex-direction: column;
  text-align: left;
}

.stat-number {
  font-size: 32px;
  font-weight: 700;
  line-height: 1;
}

.stat-label {
  font-size: 14px;
  opacity: 0.8;
  margin-top: 4px;
}

.header-search {
  max-width: 600px;
  margin: 0 auto;
  position: relative;
  z-index: 2;
}

.search-wrapper {
  display: flex;
  background: white;
  border-radius: var(--radius-md);
  padding: 6px;
  box-shadow: none;
}

.search-icon {
  width: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--light-text);
}

.search-input {
  flex: 1;
  border: none;
  outline: none;
  font-size: 16px;
  padding: 12px 0;
  color: var(--text-color);
  background: transparent;
}

.search-input::placeholder {
  color: var(--ink-muted);
}

.search-btn {
  background: var(--accent-gradient);
  color: white;
  border: none;
  border-radius: var(--radius-sm);
  padding: 12px 28px;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-ui);
}

.search-btn:hover {
  background: var(--brand-red-dark);
}

.hot-tags {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: 16px;
  flex-wrap: wrap;
}

.hot-label {
  font-size: 14px;
  opacity: 0.8;
}

.hot-tag {
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: white;
  padding: 6px 16px;
  border-radius: var(--radius-sm);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.3s ease;
}

.hot-tag:hover {
  background: rgba(255, 255, 255, 0.25);
  transform: translateY(-2px);
}

.main-content {
  max-width: 1400px;
  margin: 0 auto;
  padding: 40px 20px;
  display: flex;
  gap: 30px;
  position: relative;
  z-index: 1;
}

.left-content {
  flex: 1;
  min-width: 0;
}

.right-sidebar {
  width: 340px;
  flex-shrink: 0;
}

.category-section {
  background: var(--card-bg);
  padding: 24px;
  border-radius: var(--radius-md);
  margin-bottom: 24px;
  box-shadow: var(--shadow-sm);
  border: 1px solid var(--border-color);
}

.category-header {
  margin-bottom: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 18px;
  font-weight: 600;
  margin: 0;
  color: var(--primary-color);
}

.section-title svg {
  color: var(--accent-color);
}

.category-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
}

.category-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 12px;
  background: var(--sidebar-bg);
  border: 2px solid transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all 0.3s ease;
}

.category-card:hover {
  background: #fff5f5;
  border-color: rgba(192, 12, 0, 0.3);
}

.category-card.active {
  background: linear-gradient(135deg, #fff5f5 0%, #ffe8e8 100%);
  border-color: var(--accent-color);
}

.cat-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-color);
  margin-bottom: 8px;
}

.cat-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-color);
  margin-bottom: 4px;
}

.cat-count {
  font-size: 12px;
  color: var(--light-text);
}

.filter-section {
  background: var(--card-bg);
  padding: 24px;
  border-radius: var(--radius-md);
  margin-bottom: 24px;
  box-shadow: var(--shadow-sm);
  border: 1px solid var(--border-color);
}

.filter-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 2px solid var(--accent-color);
}

.filter-icon {
  width: 36px;
  height: 36px;
  background: var(--accent-gradient);
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
}

.filter-form {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-end;
}

.filter-form :deep(.el-form-item) {
  margin-bottom: 0;
}

.filter-form :deep(.el-form-item__label) {
  font-weight: 500;
  color: var(--text-color);
}

.custom-select :deep(.el-input__wrapper) {
  border-radius: var(--radius-sm);
  box-shadow: none;
  border: 1px solid var(--border-color);
  transition: all 0.3s ease;
}

.custom-select :deep(.el-input__wrapper:hover) {
  border-color: var(--accent-color);
}

.custom-select :deep(.el-input__wrapper.is-focus) {
  border-color: var(--accent-color);
  box-shadow: 0 0 0 3px rgba(192, 12, 0, 0.1);
}

.filter-buttons {
  margin-left: auto;
}

.filter-btn {
  background: var(--accent-gradient);
  border: none;
  border-radius: var(--radius-sm);
  padding: 10px 24px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: all 0.3s ease;
}

.filter-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(192, 12, 0, 0.3);
}

.reset-btn {
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-color);
  transition: all 0.3s ease;
}

.reset-btn:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.projects-section {
  margin-bottom: 40px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 2px solid var(--accent-color);
}

.view-controls {
  display: flex;
  align-items: center;
  gap: 20px;
}

.result-count {
  font-size: 14px;
  color: var(--light-text);
}

.result-count strong {
  color: var(--accent-color);
  font-size: 18px;
}

.view-modes {
  display: flex;
  gap: 4px;
  background: var(--sidebar-bg);
  padding: 4px;
  border-radius: var(--radius-sm);
}

.view-mode-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: var(--radius-md);
  color: var(--light-text);
  cursor: pointer;
  transition: all 0.3s ease;
}

.view-mode-btn:hover {
  color: var(--accent-color);
}

.view-mode-btn.active {
  background: white;
  color: var(--accent-color);
  box-shadow: var(--shadow-sm);
}

.projects-container {
  min-height: 400px;
}

.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 24px;
}

.projects-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.projects-list .project-card {
  display: flex;
  flex-direction: row;
}

.projects-list .card-image {
  width: 200px;
  height: 160px;
  flex-shrink: 0;
}

.projects-list .card-content {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.projects-list .project-description {
  flex: 1;
}

.project-card {
  background: var(--card-bg);
  border-radius: var(--radius-md);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  border: 1px solid var(--border-color);
  transition: all 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  cursor: pointer;
  animation: fadeInUp 0.6s ease forwards;
  opacity: 0;
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.project-card:hover {
  transform: translateY(-8px);
  box-shadow: var(--shadow-lg);
  border-color: var(--accent-color);
}

.card-image {
  position: relative;
  width: 100%;
  height: 180px;
  overflow: hidden;
}

.card-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s ease;
}

.card-content {
  padding: 20px;
}

.project-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 12px 0;
  color: var(--primary-color);
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.project-meta {
  display: flex;
  gap: 16px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--light-text);
}

.meta-item svg {
  opacity: 0.6;
}

.project-description {
  font-size: 14px;
  line-height: 1.7;
  color: var(--light-text);
  margin: 0 0 16px 0;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.card-tag {
  padding: 2px 8px;
  background: var(--sidebar-bg);
  border-radius: 4px;
  font-size: 12px;
  color: var(--light-text);
}

.view-detail {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--accent-color);
  font-weight: 500;
  transition: all 0.3s ease;
}

.view-detail svg {
  transition: transform 0.3s ease;
}

.project-card:hover .view-detail svg {
  transform: translateX(4px);
}

.pagination-section {
  display: flex;
  justify-content: center;
  margin-top: 40px;
  padding: 20px;
  background: var(--card-bg);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.pagination-section :deep(.el-pagination.is-background .el-pager li:not(.is-disabled).is-active) {
  background-color: var(--accent-color);
}

.pagination-section :deep(.el-pagination.is-background .el-pager li:not(.is-disabled):hover) {
  color: var(--accent-color);
}

.empty-state {
  text-align: center;
  padding: 80px 20px;
  color: var(--light-text);
}

.empty-icon {
  margin-bottom: 24px;
  color: #ddd;
}

.empty-state h4 {
  font-size: 18px;
  color: var(--text-color);
  margin-bottom: 8px;
}

.empty-state p {
  font-size: 14px;
  margin-bottom: 24px;
}

.reset-empty-btn {
  background: var(--accent-gradient);
  border: none;
}

.sidebar-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  --sidebar-line-height: 1.85;
  --sidebar-letter-spacing: 0.5px;
  --sidebar-transition: 0.25s ease;
}

.sidebar-card {
  background: var(--card-bg);
  border-radius: var(--radius-md);
  padding: 24px;
  box-shadow: var(--shadow-sm);
  border: 1px solid var(--border-color);
  transition: box-shadow var(--sidebar-transition), transform var(--sidebar-transition);
}

.sidebar-card:hover {
  box-shadow: 0 8px 24px rgba(192, 12, 0, 0.08);
}

.sidebar-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border-color);
}

.sidebar-header svg {
  color: var(--accent-color);
  flex-shrink: 0;
}

.sidebar-title {
  font-size: 17px;
  font-weight: 600;
  margin: 0;
  color: var(--primary-color);
  flex: 1;
  letter-spacing: var(--sidebar-letter-spacing);
  line-height: 1.5;
}

.more-link {
  font-size: 13px;
  color: var(--accent-color);
  text-decoration: none;
  cursor: pointer;
  transition: all var(--sidebar-transition);
  padding: 4px 8px;
  border-radius: 4px;
  letter-spacing: 0.3px;
}

.more-link:hover {
  text-decoration: none;
  background: rgba(192, 12, 0, 0.08);
}

.more-link:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: 2px;
}

.featured-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.featured-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px;
  background: var(--sidebar-bg);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--sidebar-transition);
  border: 1px solid transparent;
}

.featured-item:hover {
  background: #fff5f5;
  transform: translateX(4px);
  border-color: rgba(192, 12, 0, 0.15);
  box-shadow: 0 4px 12px rgba(192, 12, 0, 0.06);
}

.featured-item:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: 2px;
}

.featured-rank {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 600;
  color: white;
  flex-shrink: 0;
}

.rank-1 {
  background: linear-gradient(135deg, #FFD700, #FFA500);
}

.rank-2 {
  background: linear-gradient(135deg, #C0C0C0, #A0A0A0);
}

.rank-3 {
  background: linear-gradient(135deg, #CD7F32, #B87333);
}

.rank-4 {
  background: linear-gradient(135deg, #87CEEB, #6BB3D9);
}

.featured-image {
  width: 60px;
  height: 45px;
  border-radius: var(--radius-sm);
  overflow: hidden;
  flex-shrink: 0;
}

.featured-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.featured-info {
  flex: 1;
  min-width: 0;
}

.featured-title {
  font-size: 14px;
  font-weight: 500;
  margin: 0 0 6px 0;
  color: var(--text-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: var(--sidebar-line-height);
  letter-spacing: var(--sidebar-letter-spacing);
}

.featured-level {
  font-size: 12px;
  padding: 3px 10px;
  border-radius: var(--radius-sm);
  color: white;
  letter-spacing: 0.3px;
}

.news-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.news-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px dashed var(--border-color);
}

.news-item:last-child {
  border-bottom: none;
}

.news-dot {
  width: 6px;
  height: 6px;
  background: var(--accent-color);
  border-radius: 50%;
  margin-top: 8px;
  flex-shrink: 0;
}

.news-content {
  flex: 1;
  min-width: 0;
}

.news-link {
  font-size: 14px;
  color: var(--text-color);
  text-decoration: none;
  display: block;
  margin-bottom: 6px;
  line-height: var(--sidebar-line-height);
  letter-spacing: var(--sidebar-letter-spacing);
  transition: color var(--sidebar-transition);
  cursor: pointer;
}

.news-link:hover {
  color: var(--accent-color);
}

.news-link:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: 2px;
  border-radius: 2px;
}

.news-date {
  font-size: 12px;
  color: var(--light-text);
  letter-spacing: 0.3px;
}

.tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.cloud-tag {
  background: var(--sidebar-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 8px 16px;
  font-size: 13px;
  color: var(--text-color);
  cursor: pointer;
  transition: all var(--sidebar-transition);
  animation: fadeInUp 0.5s ease forwards;
  opacity: 0;
  letter-spacing: var(--sidebar-letter-spacing);
}

.cloud-tag:hover {
  background: var(--accent-color);
  border-color: var(--accent-color);
  color: white;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(192, 12, 0, 0.2);
}

.cloud-tag:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: 2px;
}

.map-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.map-visual {
  background: var(--sidebar-bg);
  border-radius: var(--radius-sm);
  padding: 12px;
}

.jiangsu-map {
  width: 100%;
  height: auto;
}

.map-outline {
  transition: all var(--sidebar-transition);
}

.map-point {
  cursor: pointer;
  transition: all var(--sidebar-transition);
}

.map-point:hover {
  transform: scale(1.5);
}

.map-point:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: 2px;
}

.map-legend {
  display: flex;
  justify-content: center;
  gap: 24px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--light-text);
  letter-spacing: 0.3px;
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.legend-dot.national {
  background: linear-gradient(135deg, #FFD700, #FFA500);
}

.legend-dot.provincial {
  background: linear-gradient(135deg, #4CAF50, #2E7D32);
}

.forum-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.forum-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px dashed var(--border-color);
}

.forum-item:last-child {
  border-bottom: none;
}

.forum-dot {
  width: 6px;
  height: 6px;
  background: var(--accent-color);
  border-radius: 50%;
  margin-top: 8px;
  flex-shrink: 0;
}

.forum-content {
  flex: 1;
  min-width: 0;
}

.forum-link {
  font-size: 14px;
  color: var(--text-color);
  text-decoration: none;
  display: block;
  margin-bottom: 6px;
  line-height: var(--sidebar-line-height);
  letter-spacing: var(--sidebar-letter-spacing);
  transition: color var(--sidebar-transition);
  cursor: pointer;
}

.forum-link:hover {
  color: var(--accent-color);
}

.forum-link:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: 2px;
  border-radius: 2px;
}

.forum-date {
  font-size: 12px;
  color: var(--light-text);
  letter-spacing: 0.3px;
}

.detail-dialog :deep(.el-dialog__header) {
  background: var(--accent-gradient);
  color: white;
  padding: 20px;
  margin-right: 0;
}

.detail-dialog :deep(.el-dialog__title) {
  color: white;
  font-size: 18px;
  font-weight: 600;
}

.detail-dialog :deep(.el-dialog__headerbtn .el-dialog__close) {
  color: white;
}

.detail-dialog :deep(.el-dialog__body) {
  padding: 0;
}

.detail-content {
  padding: 24px;
}

.detail-header {
  display: flex;
  gap: 24px;
  margin-bottom: 24px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--border-color);
}

.detail-image {
  width: 200px;
  height: 150px;
  border-radius: var(--radius-md);
  overflow: hidden;
  flex-shrink: 0;
  position: relative;
}

.detail-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.detail-level {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 4px 12px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 600;
  color: white;
}

.detail-info {
  flex: 1;
}

.detail-info h3 {
  font-size: 22px;
  font-weight: 600;
  margin: 0 0 16px 0;
  color: var(--primary-color);
}

.detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.meta-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: var(--sidebar-bg);
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--text-color);
}

.meta-tag svg {
  color: var(--accent-color);
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-tag {
  padding: 4px 12px;
  background: linear-gradient(135deg, #fff5f5 0%, #ffe8e8 100%);
  border: 1px solid rgba(192, 12, 0, 0.2);
  border-radius: var(--radius-sm);
  font-size: 12px;
  color: var(--accent-color);
}

.detail-body {
  margin-bottom: 24px;
}

.detail-section {
  margin-bottom: 20px;
}

.detail-section:last-child {
  margin-bottom: 0;
}

.detail-section h4 {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 12px 0;
  color: var(--primary-color);
}

.detail-section h4 svg {
  color: var(--accent-color);
}

.detail-section p {
  font-size: 14px;
  line-height: 1.8;
  color: var(--light-text);
  margin: 0;
}

.feature-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.feature-list li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 0;
  font-size: 14px;
  color: var(--light-text);
}

.feature-icon {
  width: 20px;
  height: 20px;
  background: linear-gradient(135deg, #fff5f5 0%, #ffe8e8 100%);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.feature-icon svg {
  color: var(--accent-color);
}

.detail-actions {
  display: flex;
  gap: 12px;
  padding-top: 20px;
  border-top: 1px solid var(--border-color);
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-color);
}

.action-btn:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.action-btn.primary {
  background: var(--accent-gradient);
  border: none;
  color: white;
}

.action-btn.primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(192, 12, 0, 0.3);
}

.back-to-top {
  position: fixed;
  bottom: 30px;
  right: 30px;
  width: 50px;
  height: 50px;
  background: var(--accent-gradient);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  cursor: pointer;
  box-shadow: var(--shadow-md);
  transition: all 0.3s ease;
  z-index: 100;
}

.back-to-top:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-lg);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(20px);
}

.grid-fade-enter-active,
.grid-fade-leave-active {
  transition: all 0.4s ease;
}

.grid-fade-enter-from,
.grid-fade-leave-to {
  opacity: 0;
  transform: scale(0.95);
}

.list-fade-enter-active,
.list-fade-leave-active {
  transition: all 0.4s ease;
}

.list-fade-enter-from,
.list-fade-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}

@media (max-width: 1200px) {
  .main-content {
    flex-direction: column;
  }
  
  .right-sidebar {
    width: 100%;
  }
  
  .sidebar-content {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 20px;
  }
  
  .sidebar-card {
    padding: 20px;
  }
  
  .sidebar-title {
    font-size: 16px;
  }
}

@media (max-width: 768px) {
  .page-header {
    padding: 60px 0 80px;
  }
  
  .page-title {
    font-size: 28px;
    letter-spacing: 2px;
  }
  
  .page-subtitle {
    font-size: 14px;
  }
  
  .header-stats {
    flex-direction: column;
    gap: 16px;
  }
  
  .stat-item {
    width: 100%;
    justify-content: center;
  }
  
  .search-wrapper {
    flex-direction: column;
    border-radius: var(--radius-md);
  }
  
  .search-btn {
    margin-top: 8px;
    border-radius: var(--radius-sm);
  }
  
  .category-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .filter-form {
    flex-direction: column;
  }
  
  .filter-buttons {
    margin-left: 0;
    width: 100%;
  }
  
  .projects-grid {
    grid-template-columns: 1fr;
  }
  
  .projects-list .project-card {
    flex-direction: column;
  }
  
  .projects-list .card-image {
    width: 100%;
    height: 180px;
  }
  
  .sidebar-content {
    grid-template-columns: 1fr;
    gap: 16px;
  }
  
  .sidebar-card {
    padding: 18px;
  }
  
  .sidebar-title {
    font-size: 15px;
  }
  
  .featured-title,
  .news-link,
  .forum-link {
    font-size: 13px;
    line-height: 1.75;
  }
  
  .cloud-tag {
    padding: 6px 12px;
    font-size: 12px;
  }
  
  .detail-header {
    flex-direction: column;
  }
  
  .detail-image {
    width: 100%;
    height: 200px;
  }
  
  .detail-actions {
    flex-direction: column;
  }
  
  .action-btn {
    width: 100%;
    justify-content: center;
  }
}
</style>

<style scoped src="@/styles/culture-chapters.css"></style>

<style scoped>
.feiyi-container .project-card {
  background: var(--brand-overlay);
  display: flex;
  flex-direction: column;
  height: 100%;
  border: 1px solid color-mix(in srgb, var(--border-subtle) 65%, transparent);
}
.feiyi-container .projects-grid { align-items: stretch; }
.feiyi-container .card-content {
  padding: 18px 20px;
  flex: 1;
  display: flex;
  flex-direction: column;
}
.feiyi-container .project-description {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-bottom: 14px;
}
.feiyi-container .card-footer { margin-top: auto; padding-top: 12px; border-top: 1px solid color-mix(in srgb, var(--border-subtle) 55%, transparent); }
.heritage-pager { justify-content: center; padding-top: var(--sp-4); }
.pager-pages { display: inline-flex; gap: 6px; }
.pager-num {
  min-width: 40px;
  min-height: 40px;
  padding: 0 10px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-overlay);
  color: var(--ink-primary);
  font: 500 14px/1 Georgia, serif;
  cursor: pointer;
  transition: color var(--duration-fast) var(--ease-ui), border-color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.pager-num:hover { border-color: var(--brand-red); color: var(--brand-red); }
.pager-num[aria-current="page"] { background: var(--brand-red); border-color: var(--brand-red); color: #fff8e9; }
.print-meta, .print-credit { margin: 0 0 9px; font: 13px/1.6 var(--brand-sans); color: var(--brand-deep-green); }
.project-open, .print-actions button { font: inherit; color: inherit; border: 0; padding: 0; background: none; cursor: pointer; }
.project-open { text-align: left; }
.print-actions { display: flex; gap: 14px; margin-inline-start: auto; }
.print-actions button { font-size: 13px; color: var(--brand-deep-green); }
.print-actions button:hover, .project-open:hover, .print-actions [aria-pressed=true] { color: var(--brand-red); }
.print-actions button:focus-visible, .project-open:focus-visible { outline: 2px solid var(--brand-red); outline-offset: 3px; }
.print-credit a { color: inherit; text-underline-offset: 3px; }
.feiyi-container .featured-level { color: var(--brand-deep-green); background: none; padding: 0; }
.detail-para { margin: 0 0 12px; line-height: 1.9; color: var(--ink-secondary); }
.craft-images { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-top: 10px; }
</style>

<style scoped>
.culture-chapter .heritage-catalogue { max-width: 1240px; padding-block: 32px 56px; }
.catalogue-tools { display:flex; align-items:center; flex-wrap:wrap; gap:16px 32px; margin-bottom:28px; }
.catalogue-tools input, .catalogue-tools select { box-sizing:border-box; min-height:40px; border:1px solid var(--border-color); border-radius:2px; background:var(--brand-overlay); color:var(--brand-ink); font:14px var(--brand-sans); padding:8px 12px; }
.catalogue-tools input { flex:1 1 260px; }
.catalogue-selects, .catalogue-categories { display:flex; align-items:center; flex-wrap:wrap; gap:12px 20px; }
.catalogue-selects label { display:flex; align-items:center; gap:8px; font:14px var(--brand-serif); }
.catalogue-categories { flex-basis:100%; border-bottom:1px solid var(--border-color); }
.catalogue-categories button, .catalogue-reset { color:var(--text-color); border:0; background:none; cursor:pointer; }
.catalogue-categories button { padding:8px 2px 12px; font:16px var(--brand-serif); border-bottom:2px solid transparent; }
.catalogue-categories [aria-pressed=true] { border-color:var(--brand-red); color:var(--brand-red); }
.catalogue-reset { text-decoration:underline; text-underline-offset:3px; }
.catalogue-tools :focus-visible { outline:2px solid var(--brand-red); outline-offset:2px; }
@media (prefers-reduced-motion: reduce) {
  .culture-chapter *, .culture-chapter *::before, .culture-chapter *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
