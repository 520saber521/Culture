<template>
  <div class="celebrities-container culture-chapter" data-chapter-art="people">
    <!-- 页面头部 -->
    <CultureChapterHeader kind="people" />


    <!-- 主要内容区域 -->
    <div class="main-content">
      <!-- 筛选区域 -->
      <section class="filter-section editorial-filters" aria-label="人物筛选">
        <div class="editorial-filter-row">
          <span class="editorial-filter-label">朝代</span>
          <div class="editorial-filter-tabs" role="group" aria-label="按朝代筛选">
            <button
              v-for="item in dynastyOptions"
              :key="item.value"
              type="button"
              class="editorial-tab"
              :aria-pressed="filter.dynasty === item.value"
              @click="filter.dynasty = item.value"
            >{{ item.label }}</button>
          </div>
        </div>
        <div class="editorial-filter-row">
          <span class="editorial-filter-label">领域</span>
          <div class="editorial-filter-tabs" role="group" aria-label="按领域筛选">
            <button
              v-for="item in fieldOptions"
              :key="item.value"
              type="button"
              class="editorial-tab"
              :aria-pressed="filter.field === item.value"
              @click="filter.field = item.value"
            >{{ item.label }}</button>
            <button v-if="filter.dynasty || filter.field" type="button" class="editorial-reset" @click="resetFilter">清除筛选</button>
          </div>
        </div>
      </section>

      <!-- 名人列表 -->
      <section class="celebrities-section">
        <div class="section-header">
          <h3 class="section-title">历史名人</h3>
          <span v-if="!pageLoading && filteredCelebrities.length" class="result-count">共 {{ filteredCelebrities.length }} 位</span>
        </div>
        <p v-if="liveSyncError && !pageLoading" class="ui-sync-notice" role="status">
          <span>{{ liveSyncError }}</span>
          <button type="button" class="ui-btn-text" @click="loadPage">重新加载</button>
        </p>
        <CulturePageState
          :loading="pageLoading"
          :error="loadError"
          :empty="!filteredCelebrities.length"
          :filtered="Boolean(filter.dynasty || filter.field)"
          unpublished="人物资料尚未发布"
          @retry="loadPage"
          @reset="resetFilter"
        />
        <div v-for="period in periods" :key="period.name" class="person-period">
          <h4>{{ period.name }}</h4>
          <ol class="person-chronicle">
            <li v-for="person in period.people" :key="person.id">
              <button type="button" class="person-entry" @click="showDetail(person)">
                <div v-if="person.imageUrl" class="person-portrait">
                  <img v-media-guard :key="person.imageUrl" :src="person.imageUrl" :alt="person.media?.alt || person.name" loading="lazy" @error="useLocalPortrait(person)">
                </div>
                <div class="person-copy">
                  <span class="person-meta">
                    <span class="ui-source-tag" :class="person.isLive ? 'ui-source-tag--live' : 'ui-source-tag--static'">
                      {{ person.isLive ? '平台已审发布' : '静态编研目录' }}
                    </span>
                    {{ [person.years, person.city, person.field].filter(Boolean).join(' · ') }}
                  </span>
                  <h5>{{ person.name }}</h5>
                  <p v-if="person.brief">{{ person.brief }}</p>
                </div>
                <span class="person-open" aria-hidden="true">↗</span>
              </button>
            </li>
          </ol>
        </div>
      </section>

      <!-- 名人详情弹窗 -->
      <el-dialog
        v-model="showDetailDialog"
        :title="selectedCelebrity?.name || '名人详情'"
        width="min(800px, calc(100vw - 32px))"
      >
        <div v-if="selectedCelebrity" class="celebrity-detail">
          <div class="detail-header">
            <div v-if="selectedCelebrity.imageUrl" class="detail-image" :class="{ 'place-image': selectedCelebrity.media }">
              <img v-media-guard :key="selectedCelebrity.imageUrl" loading="lazy" :src="selectedCelebrity.imageUrl" :alt="selectedCelebrity.media?.alt || selectedCelebrity.name" @error="useLocalPortrait(selectedCelebrity)">
            </div>
            <div class="detail-info">
              <p>
                <span class="ui-source-tag" :class="selectedCelebrity.isLive ? 'ui-source-tag--live' : 'ui-source-tag--static'">
                  {{ selectedCelebrity.isLive ? '平台已审发布' : '静态编研目录' }}
                </span>
              </p>
              <h3>{{ selectedCelebrity.name }}</h3>
              <p class="detail-dynasty">{{ selectedCelebrity.dynasty }}</p>
              <p class="detail-field">{{ selectedCelebrity.field }}</p>
              <p v-if="selectedCelebrity.years" class="detail-years">{{ selectedCelebrity.years }}</p>
              <p v-if="selectedCelebrity.city || selectedCelebrity.birthPlace">相关地点 · {{ selectedCelebrity.city || selectedCelebrity.birthPlace }}</p>
            </div>
          </div>
          <p v-if="selectedCelebrity.media" class="media-credit">
            {{ selectedCelebrity.media.alt }} · {{ selectedCelebrity.media.credit }}
            <a :href="selectedCelebrity.media.sourceUrl" target="_blank" rel="noopener noreferrer">图片来源</a>
            <a v-if="selectedCelebrity.media.licenseUrl" :href="selectedCelebrity.media.licenseUrl" target="_blank" rel="noopener noreferrer">{{ selectedCelebrity.media.license }}</a>
          </p>
          <div class="detail-content">
            <ol v-if="selectedCelebrity.birthYear || selectedCelebrity.deathYear" class="life-dates">
              <li v-if="selectedCelebrity.birthYear"><b>{{ formatYear(selectedCelebrity.birthYear) }}</b> 出生</li>
              <li v-if="selectedCelebrity.deathYear"><b>{{ formatYear(selectedCelebrity.deathYear) }}</b> 逝世</li>
            </ol>
            <h4>人物传略</h4>
            <p v-for="para in celebrityParagraphs(selectedCelebrity)" :key="para" class="celebrity-bio-para">{{ para }}</p>
            <div v-if="selectedCelebrity.gallery?.length" class="celebrity-figures-grid">
              <CatalogFigure v-for="media in selectedCelebrity.gallery" :key="media.src" :media="media" />
            </div>
            <h4 v-if="selectedCelebrity.achievements.length > 0">主要成就</h4>
            <ul v-if="selectedCelebrity.achievements.length > 0">
              <li v-for="(achievement, index) in selectedCelebrity.achievements" :key="index">
                {{ achievement }}
              </li>
            </ul>
            <h4 v-if="selectedCelebrity.works.length > 0">代表作品</h4>
            <ul v-if="selectedCelebrity.works.length > 0">
              <li v-for="(work, index) in selectedCelebrity.works" :key="index">
                {{ work }}
              </li>
            </ul>
          </div>
          <CatalogInspiration :entry="selectedCelebrity" :guide="celebritiesCatalogGuide" />
        </div>
      </el-dialog>
    </div>
  </div>
</template>

<script setup>
import CatalogInspiration from '@/components/CatalogInspiration.vue'
import { useDetailRoute } from '@/utils/useDetailRoute'
import { catalogueMedia, celebrityGallery } from "@/data/assets.config.js"
import CatalogFigure from "@/components/CatalogFigure.vue"
import { celebritiesCatalogGuide } from "@/data/cultureCatalogGuides.js"
import CultureChapterHeader from "@/components/CultureChapterHeader.vue"
import CulturePageState from "@/components/CulturePageState.vue"
import { ref, computed, onMounted } from 'vue'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import { get } from '@/utils/api/request'

// 筛选条件
const filter = ref({
  dynasty: '',
  field: ''
})

const dynastyOptions = [
  { label: '全部', value: '' },
  { label: '先秦', value: '先秦' },
  { label: '秦汉', value: '秦汉' },
  { label: '魏晋南北朝', value: '魏晋南北朝' },
  { label: '隋唐', value: '隋唐' },
  { label: '宋元', value: '宋元' },
  { label: '明清', value: '明清' },
  { label: '近现代', value: '近现代' },
]

const fieldOptions = [
  { label: '全部', value: '' },
  { label: '政治军事', value: '政治军事' },
  { label: '文学艺术', value: '文学艺术' },
  { label: '科学技术', value: '科学技术' },
  { label: '思想学术', value: '思想学术' },
  { label: '商业经济', value: '商业经济' },
]

// 弹窗控制
const showDetailDialog = ref(false)
const selectedCelebrity = ref(null)

// 江苏历史名人数据（先呈现已核验名录，再异步合并后端数据）
const celebrities = ref([])
const loadError = ref('')
const liveSyncError = ref('')
const pageLoading = ref(false)

const dynastyBuckets = {
  '先秦': ['先秦', '春秋', '战国'],
  '秦汉': ['秦汉', '秦', '西汉', '东汉', '汉'],
  '魏晋南北朝': ['魏晋', '晋', '东晋', '南朝', '南北朝'],
  '隋唐': ['隋', '唐'],
  '宋元': ['宋', '北宋', '南宋', '元'],
  '明清': ['明', '清'],
  '近现代': ['近现代', '民国', '现代'],
}
const dynastyOrderMap = { '先秦': 1, '秦汉': 2, '魏晋南北朝': 3, '隋唐': 4, '宋元': 5, '明清': 6, '近现代': 7 }

function normalizePeriod(raw) {
  const value = raw || ''
  for (const [period, keywords] of Object.entries(dynastyBuckets)) {
    if (keywords.some(key => value.includes(key))) return period
  }
  return value || '朝代待考'
}

function useLocalPortrait(person) {
  if (person.media) return
  const media = catalogueMedia(person.name)
  if (!media || media.src === person.imageUrl) return
  person.media = media
  person.imageUrl = media.src
}

function mapCelebrity(item) {
  const period = normalizePeriod(item.dynasty)
  // atlasId links to a related place. The figure's own image is keyed by name.
  const media = item.avatar ? null : catalogueMedia(item.name) || catalogueMedia(item.atlasId)
  return {
    ...item,
    dynasty: period,
    dynastyOrder: item.dynastyOrder || dynastyOrderMap[period] || 99,
    field: item.field || item.title || '',
    years: [item.birthYear, item.deathYear].filter(Boolean).map(formatYear).join('—'),
    brief: item.brief || item.description || '',
    description: item.content || item.description || '',
    achievements: Array.isArray(item.achievements) ? item.achievements : [],
    works: Array.isArray(item.works) ? item.works : [],
    media,
    detailMedia: catalogueMedia(item.name, 'detail'),
    gallery: celebrityGallery(item),
    imageUrl: item.avatar || media?.src || '',
  }
}

function celebrityParagraphs(person) {
  if (!person) return []
  const raw = person.description || person.content || person.brief || ''
  return String(raw).replace(/<\/?p>/gi, '\n\n').replace(/<[^>]+>/g, '').split(/\n\n+/).map(s => s.trim()).filter(Boolean)
}

celebrities.value = celebritiesCatalogGuide.map(item => ({ ...mapCelebrity(item), isLive: false }))

async function loadPage() {
  loadError.value = ''
  liveSyncError.value = ''
  let liveRecords = []
  try {
    const result = await get('/celebrities/list', { pageSize: 100 })
    if (result.code === 200 && Array.isArray(result.data?.records)) {
      liveRecords = result.data.records.map(item => {
        const guideMatch = celebritiesCatalogGuide.find(g => g.name === item.name)
        const liveText = String(item.content || item.description || '').trim()
        const useGuideBio = guideMatch && (guideMatch.description || '').length > liveText.length + 40
        return {
          ...mapCelebrity({
            ...guideMatch,
            ...item,
            atlasId: item.atlasId || guideMatch?.atlasId,
            field: item.field || guideMatch?.field || item.title || '',
            birthYear: item.birthYear ?? guideMatch?.birthYear,
            deathYear: item.deathYear ?? guideMatch?.deathYear,
            brief: (item.brief || '').length >= 24 ? item.brief : (guideMatch?.brief || item.description || ''),
            description: useGuideBio ? guideMatch.description : (liveText || guideMatch?.description || ''),
            content: useGuideBio ? guideMatch.description : (liveText || guideMatch?.description || ''),
            achievements: Array.isArray(item.achievements) && item.achievements.length ? item.achievements : (guideMatch?.achievements || []),
            works: Array.isArray(item.works) && item.works.length ? item.works : (guideMatch?.works || []),
          }),
          isLive: true,
        }
      })
    } else {
      liveSyncError.value = result.message || '在线历史名人资料暂不可用，当前展示站内静态编研目录。'
    }
  } catch {
    liveSyncError.value = '在线历史名人资料暂不可用，当前展示站内静态编研目录。'
  }
  const seenNames = new Set(liveRecords.map(item => item.name))
  const guideExtras = celebritiesCatalogGuide
    .filter(item => !seenNames.has(item.name))
    .map(item => ({ ...mapCelebrity(item), isLive: false }))
  celebrities.value = [...liveRecords, ...guideExtras]
}
onMounted(loadPage)

// 筛选后的名人列表
const filteredCelebrities = computed(() => {
  let result = celebrities.value
  
  if (filter.value.dynasty) {
    result = result.filter(item => (item.dynasty || "").includes(filter.value.dynasty))
  }
  
  if (filter.value.field) {
    result = result.filter(item => item.field.includes(filter.value.field))
  }
  
  return result
})

function formatYear(year) {
  return year < 0 ? `公元前${Math.abs(year)}年` : `${year}年`
}

const periods = computed(() => {
  const grouped = new Map()
  const ordered = [...filteredCelebrities.value].sort((a, b) => (
    (a.dynastyOrder || Infinity) - (b.dynastyOrder || Infinity)
    || (a.birthYear ?? Infinity) - (b.birthYear ?? Infinity)
  ))
  for (const person of ordered) {
    const name = person.dynasty || '朝代待考'
    if (!grouped.has(name)) grouped.set(name, [])
    grouped.get(name).push(person)
  }
  return Array.from(grouped, ([name, people]) => ({ name, people }))
})

// 处理筛选
function handleFilter() {
  // 筛选逻辑已在computed中实现
}

// 重置筛选
function resetFilter() {
  filter.value = {
    dynasty: '',
    field: ''
  }
}

// 显示名人详情
const showDetail = useDetailRoute({
  selected: selectedCelebrity, visible: showDetailDialog, endpoint: 'celebrities',
  local: celebritiesCatalogGuide, map: mapCelebrity,
})
</script>

<style scoped>
.detail-image.place-image { width: 100%; max-width: 480px; height: auto; }
.detail-image.place-image img { width: 100%; height: auto; object-fit: contain; }
.media-credit { font-size: 12px; line-height: 1.8; color: #6d6556; overflow-wrap: anywhere; }
.media-credit a { margin-inline-start: 8px; color: #9b263c; }
.celebrity-bio-para { margin: 0 0 12px; line-height: 1.9; }
.celebrity-figures-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin: 18px 0 22px; }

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
.celebrities-container {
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

/* 名人列表 */
.celebrities-section {
  margin-bottom: 60px;
}

.celebrities-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
  gap: 30px;
}

.celebrity-card {
  background-color: white;
  border-radius: var(--radius-md);
  overflow: hidden;
  box-shadow: none;
  transition: border-color var(--duration-fast) var(--ease-ui);
  cursor: pointer;
}

.celebrity-card:hover {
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

.celebrity-card:hover .card-image img {
  opacity: 0.92;
}

.card-content {
  padding: 20px;
}

.celebrity-name {
  font-size: 18px;
  font-weight: bold;
  margin: 0 0 10px 0;
  color: var(--primary-color);
}

.celebrity-info {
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

.celebrity-brief {
  font-size: 14px;
  line-height: 1.5;
  color: var(--light-text);
  margin: 0 0 20px 0;
}

.detail-link {
  align-self: flex-start;
}

/* 名人详情 */
.celebrity-detail {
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

.detail-dynasty {
  font-size: 16px;
  font-weight: 500;
  margin: 0 0 5px 0;
  color: var(--accent-color);
}

.detail-field {
  font-size: 14px;
  color: var(--light-text);
  margin: 0 0 5px 0;
}

.detail-years {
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
  .celebrities-grid {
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
  
  .celebrities-grid {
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
</style>

<style scoped src="@/styles/culture-chapters.css"></style>
