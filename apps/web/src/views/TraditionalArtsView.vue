<template>
  <div class="traditional-arts-container culture-chapter" data-chapter-art="arts">
    <!-- 页面头部 -->
    <CultureChapterHeader kind="arts" />


    <!-- 主要内容区域 -->
    <div class="main-content">
      <!-- 筛选区域 -->
      <section class="filter-section editorial-filters" aria-label="艺术分类筛选">
        <div class="editorial-filter-row">
          <span class="editorial-filter-label">艺术门类</span>
          <div class="editorial-filter-tabs" role="group" aria-label="按艺术类型筛选">
            <button
              v-for="item in artTypeOptions"
              :key="item.value"
              type="button"
              class="editorial-tab"
              :aria-pressed="filter.type === item.value"
              @click="filter.type = item.value"
            >{{ item.label }}</button>
          </div>
        </div>
      </section>

      <!-- 艺术形式列表 -->
      <section class="arts-section">
        <div class="section-header">
          <h3 class="section-title">传统艺术形式</h3>
          <span v-if="!pageLoading && filteredArts.length" class="result-count">共 {{ filteredArts.length }} 项</span>
        </div>
        <p v-if="liveSyncError && !pageLoading" class="ui-sync-notice" role="status">
          <span>{{ liveSyncError }}</span>
          <button type="button" class="ui-btn-text" @click="loadPage">重新加载</button>
        </p>
        <CulturePageState :loading="pageLoading" :error="loadError" :empty="!filteredArts.length" :filtered="Boolean(filter.type)" unpublished="艺术资料尚未发布" @retry="loadPage" @reset="resetFilter" />
        <div class="arts-grid">
          <div 
            v-for="(art, index) in filteredArts"
            :key="art.id" 
            class="art-card" :class="{ 'art-feature': index === 0 }" role="button" tabindex="0" @keydown.enter="showDetail(art)" @keydown.space.prevent="showDetail(art)"
            @click="showDetail(art)"
          >
            <div v-if="art.imageUrl" class="card-image">
              <img v-media-guard :src="art.imageUrl" :alt="art.media?.alt || art.name" loading="lazy" @error="art.imageUrl = ''">
            </div>
            <div class="card-content">
              <div class="art-title-block">
                <div class="art-info">
                  <span class="ui-source-tag" :class="art.isLive ? 'ui-source-tag--live' : 'ui-source-tag--static'">
                    {{ art.isLive ? '平台已审发布' : '静态编研目录' }}
                  </span>
                  <span v-if="art.type" class="info-item">{{ art.type }}</span>
                  <span v-if="art.level" class="info-item">{{ art.level }}</span>
                  <span v-if="art.region" class="info-item">{{ art.region }}</span>
                </div>
                <h4 class="art-name">{{ art.name }}</h4>
              </div>
              <div class="art-summary">
                <p v-if="art.brief" class="art-brief">{{ art.brief }}</p>
                <span class="detail-link">赏析 ↗</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 艺术形式详情弹窗 -->
      <el-dialog
        v-model="showDetailDialog"
        :title="selectedArt?.name || '艺术详情'"
        width="min(800px, calc(100vw - 32px))"
      >
        <div v-if="selectedArt" class="art-detail">
          <div class="detail-header">
            <div v-if="selectedArt.imageUrl" class="detail-image">
              <img v-media-guard loading="lazy" :src="selectedArt.imageUrl" :alt="selectedArt.media?.alt || selectedArt.name">
            </div>
            <div class="detail-info">
              <p>
                <span class="ui-source-tag" :class="selectedArt.isLive ? 'ui-source-tag--live' : 'ui-source-tag--static'">
                  {{ selectedArt.isLive ? '平台已审发布' : '静态编研目录' }}
                </span>
              </p>
              <h3>{{ selectedArt.name }}</h3>
              <p class="detail-type">{{ selectedArt.type }}</p>
              <p class="detail-level">{{ selectedArt.level }}</p>
              <p class="detail-region">{{ selectedArt.region }}</p>
            </div>
          </div>
          <p v-if="selectedArt.media" class="media-credit">
            {{ selectedArt.media.alt }} · {{ selectedArt.media.credit }}
            <a :href="selectedArt.media.sourceUrl" target="_blank" rel="noopener noreferrer">图片来源</a>
            <a v-if="selectedArt.media.licenseUrl" :href="selectedArt.media.licenseUrl" target="_blank" rel="noopener noreferrer">{{ selectedArt.media.license }}</a>
          </p>
          <div class="detail-content">
            <div v-if="selectedArt.figures.length" class="art-details-gallery">
              <CatalogFigure v-for="media in selectedArt.figures" :key="media.src" :media="media" />
            </div>
            <h4>艺术赏析</h4>
            <p v-for="para in artParagraphs(selectedArt)" :key="para" class="art-detail-para">{{ para }}</p>
            <h4 v-if="selectedArt.history.length > 0">历史沿革</h4>
            <p v-if="selectedArt.history.length > 0">{{ selectedArt.history }}</p>
            <h4 v-if="selectedArt.features.length > 0">艺术特色</h4>
            <ul v-if="selectedArt.features.length > 0">
              <li v-for="(feature, index) in selectedArt.features" :key="index">
                {{ feature }}
              </li>
            </ul>
            <h4 v-if="selectedArt.representatives.length > 0">代表作品/人物</h4>
            <ul v-if="selectedArt.representatives.length > 0">
              <li v-for="(representative, index) in selectedArt.representatives" :key="index">
                {{ representative }}
              </li>
            </ul>
          </div>
          <CatalogInspiration :entry="selectedArt" :guide="artsCatalogGuide" />
        </div>
      </el-dialog>
    </div>
  </div>
</template>

<script setup>
import CatalogInspiration from '@/components/CatalogInspiration.vue'
import { useDetailRoute } from '@/utils/useDetailRoute'
import { catalogueMedia, catalogueFigures } from "@/data/assets.config.js"
import CatalogFigure from "@/components/CatalogFigure.vue"
import { artsCatalogGuide } from "@/data/cultureCatalogGuides.js"
import CultureChapterHeader from "@/components/CultureChapterHeader.vue"
import CulturePageState from "@/components/CulturePageState.vue"
import { ref, computed, onMounted } from 'vue'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import { get } from '@/utils/api/request'

// 筛选条件
const filter = ref({ 
  type: '' 
})

const artTypeOptions = [
  { label: '全部', value: '' },
  { label: '传统工艺', value: '传统工艺' },
  { label: '传统戏剧', value: '传统戏剧' },
  { label: '传统音乐', value: '传统音乐' },
  { label: '传统美术', value: '传统美术' },
  { label: '传统曲艺', value: '传统曲艺' },
]

// 弹窗控制
const showDetailDialog = ref(false)
const selectedArt = ref(null)

// 江苏传统艺术数据（先呈现已核验馆藏，再异步合并后端数据）
const arts = ref([])
const loadError = ref('')
const liveSyncError = ref('')
const pageLoading = ref(false)

function mapArtItem(item) {
  const slotKey = item.atlasId || item.name
  const overview = item.coverImage ? null : catalogueMedia(slotKey, 'overview')
  return {
    ...item,
    type: item.type || item.artForm || item.category || '',
    level: item.level || item.levelLabel || '',
    region: item.region || item.city || '',
    brief: item.brief || item.description || '',
    description: item.content || item.description || '',
    history: item.history || '',
    features: Array.isArray(item.features) ? item.features : [],
    representatives: Array.isArray(item.representatives) ? item.representatives : [],
    media: overview,
    imageUrl: item.coverImage || overview?.src || '',
    figures: catalogueFigures(item),
  }
}

arts.value = artsCatalogGuide.map(item => ({ ...mapArtItem(item), isLive: false }))

async function loadPage() {
  loadError.value = ''
  liveSyncError.value = ''
  let liveRecords = []
  try {
    const result = await get('/arts/list', { pageSize: 100 })
    if (result.code === 200 && Array.isArray(result.data?.records)) {
      liveRecords = result.data.records.map(item => {
        const guideMatch = artsCatalogGuide.find(g => g.name === item.name || item.name?.includes(g.name) || g.name?.includes(item.name))
        const liveText = String(item.content || item.description || '').trim()
        const useGuideEssay = guideMatch && guideMatch.paragraphs?.length && liveText.length < 300
        return {
          ...mapArtItem({
            ...guideMatch,
            ...item,
            atlasId: item.atlasId || guideMatch?.atlasId,
            brief: (item.brief || item.description || '').length >= 24 ? (item.brief || item.description) : (guideMatch?.brief || item.description || ''),
            description: useGuideEssay ? guideMatch.content : (liveText || guideMatch?.content || ''),
            content: useGuideEssay ? guideMatch.content : (liveText || guideMatch?.content || ''),
            paragraphs: useGuideEssay ? guideMatch.paragraphs : undefined,
            history: item.history || guideMatch?.history || '',
            features: Array.isArray(item.features) && item.features.length ? item.features : (guideMatch?.features || []),
            representatives: Array.isArray(item.representatives) && item.representatives.length ? item.representatives : (guideMatch?.representatives || []),
          }),
          isLive: true,
        }
      })
    } else {
      liveSyncError.value = result.message || '在线传统艺术资料暂不可用，当前展示站内静态编研目录。'
    }
  } catch {
    liveSyncError.value = '在线传统艺术资料暂不可用，当前展示站内静态编研目录。'
  }
  const seenNames = new Set(liveRecords.map(item => item.name))
  const guideExtras = artsCatalogGuide
    .filter(item => !seenNames.has(item.name))
    .map(item => ({ ...mapArtItem(item), isLive: false }))
  arts.value = [...liveRecords, ...guideExtras]
}
onMounted(loadPage)

function artParagraphs(art) {
  if (!art) return []
  if (Array.isArray(art.paragraphs) && art.paragraphs.length) return art.paragraphs
  const raw = art.description || art.content || art.brief || ''
  return String(raw).replace(/<\/?p>/gi, '\n\n').replace(/<[^>]+>/g, '').split(/\n\n+/).map(s => s.trim()).filter(Boolean)
}

// 筛选后的艺术列表
const filteredArts = computed(() => {
  let result = arts.value
  
  if (filter.value.type) {
    result = result.filter(item => item.type.includes(filter.value.type))
  }
  
  return result
})

// 处理筛选
function handleFilter() {
  // 筛选逻辑已在computed中实现
}

// 重置筛选
function resetFilter() {
  filter.value = {
    type: ''
  }
}

// 显示艺术详情
const showDetail = useDetailRoute({
  selected: selectedArt, visible: showDetailDialog, endpoint: 'arts',
  local: artsCatalogGuide, map: mapArtItem,
})
</script>

<style scoped>
.media-credit { font-size: 12px; line-height: 1.8; color: #6d6556; overflow-wrap: anywhere; }
.media-credit a { margin-inline-start: 8px; color: #9b263c; }

/* 全局样式 */
:root {
  --primary-color: #333333; /* 主色调 */
  --accent-color: #C00C00; /* 文化红 */
  --background-color: #FFFFFF; /* 白色背景 */
  --text-color: #333333;
  --light-text: #666666;
  --border-color: #E0E0E0;
  --card-bg: #F5F5F5; /* 卡片背景色 */
}

/* 页面容器 */
.traditional-arts-container {
  min-height: 100vh;
  background-color: var(--background-color);
  font-family: var(--brand-sans);
  color: var(--text-color);
}

/* 页面头部 */
.page-header {
  background-color: var(--accent-color);
  color: white;
  padding: 60px 0;
  margin-bottom: 40px;
}

.header-content {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
  text-align: center;
}

.page-title {
  font-size: 36px;
  font-weight: bold;
  margin: 0 0 15px 0;
}

.page-subtitle {
  font-size: 18px;
  margin: 0;
  opacity: 0.9;
}

/* 主要内容区域 */
.main-content {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
}

/* 筛选区域 */
.filter-section {
  background-color: var(--card-bg);
  padding: 20px;
  border-radius: 4px;
  margin-bottom: 40px;
}

.section-title {
  font-size: 18px;
  font-weight: bold;
  margin: 0 0 20px 0;
  color: var(--primary-color);
  border-bottom: 2px solid var(--accent-color);
  padding-bottom: 10px;
}

.filter-form {
  display: flex;
  flex-wrap: wrap;
  gap: 15px;
}

/* 艺术列表 */
.arts-section {
  margin-bottom: 60px;
}

.arts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
  gap: 30px;
}

.art-card {
  background-color: white;
  border-radius: var(--radius-md);
  overflow: hidden;
  box-shadow: none;
  transition: border-color var(--duration-fast) var(--ease-ui);
  cursor: pointer;
}

.art-card:hover {
  border-color: var(--brand-gold);
}

.card-image {
  width: 100%;
  height: 200px;
  overflow: hidden;
}

.card-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: opacity var(--duration-fast) var(--ease-ui);
}

.art-card:hover .card-image img {
  opacity: 0.92;
}

.card-content {
  padding: 20px;
}

.art-name {
  font-size: 18px;
  font-weight: bold;
  margin: 0 0 10px 0;
  color: var(--primary-color);
}

.art-info {
  display: flex;
  gap: 15px;
  margin-bottom: 15px;
  font-size: 14px;
  color: var(--light-text);
}

.info-item {
  padding: 2px 8px;
  background-color: var(--surface-inset);
  border-radius: var(--radius-sm);
}

.art-brief {
  font-size: 14px;
  line-height: 1.5;
  color: var(--light-text);
  margin: 0 0 20px 0;
}

.detail-link {
  align-self: flex-start;
}

/* 艺术详情 */
.art-detail {
  padding: 20px 0;
}

.detail-header {
  display: flex;
  gap: 30px;
  margin-bottom: 30px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-color);
}

.detail-image {
  width: 200px;
  height: 250px;
  overflow: hidden;
  border-radius: var(--radius-sm);
}

.detail-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.detail-info {
  flex: 1;
}

.detail-info h3 {
  font-size: 24px;
  font-weight: bold;
  margin: 0 0 10px 0;
  color: var(--primary-color);
}

.detail-type {
  font-size: 16px;
  font-weight: 500;
  margin: 0 0 5px 0;
  color: var(--accent-color);
}

.detail-level {
  font-size: 14px;
  color: var(--light-text);
  margin: 0 0 5px 0;
}

.detail-region {
  font-size: 14px;
  color: var(--light-text);
  margin: 0;
}

.detail-content {
  line-height: 1.6;
}

.detail-content h4 {
  font-size: 16px;
  font-weight: bold;
  margin: 20px 0 10px 0;
  color: var(--primary-color);
}

.detail-content p {
  font-size: 14px;
  color: var(--text-color);
  margin: 0 0 15px 0;
}

.detail-content ul {
  font-size: 14px;
  color: var(--text-color);
  margin: 0 0 15px 0;
  padding-left: 20px;
}

.detail-content li {
  margin-bottom: 5px;
}

/* 响应式设计 */
@media (max-width: 1199px) {
  .arts-grid {
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 20px;
  }
}

@media (max-width: 767px) {
  .page-header {
    padding: 40px 0;
  }
  
  .page-title {
    font-size: 28px;
  }
  
  .page-subtitle {
    font-size: 16px;
  }
  
  .main-content {
    padding: 0 15px;
  }
  
  .filter-form {
    flex-direction: column;
    align-items: stretch;
  }
  
  .el-form-item {
    margin-bottom: 15px;
  }
  
  .el-form-item:last-child {
    display: flex;
    gap: 10px;
  }
  
  .arts-grid {
    grid-template-columns: 1fr;
  }
  
  .detail-header {
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
  
  .detail-image {
    width: 150px;
    height: 200px;
  }
}

.art-details-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
  margin: 14px 0 22px;
}

.art-detail-para {
  margin: 0 0 12px;
  line-height: 1.9;
}
</style>

<style scoped src="@/styles/culture-chapters.css"></style>
