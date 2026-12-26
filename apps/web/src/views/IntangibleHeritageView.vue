<template>
  <main class="culture-chapter heritage-catalog">
    <CultureChapterHeader kind="heritage" />

    <div class="main-content">
      <section class="filter-section" aria-labelledby="heritage-filters">
        <h2 id="heritage-filters" class="section-title">名录筛选</h2>
        <el-form :inline="true" class="filter-form" @submit.prevent="applySearch(searchKeyword)">
          <el-form-item label="关键词" class="keyword-field">
            <el-input v-model="searchKeyword" placeholder="搜索项目、传承人或地区" />
          </el-form-item>
          <el-form-item label="级别">
            <el-select v-model="filter.level" placeholder="选择级别">
              <el-option label="全部级别" value="" />
              <el-option label="国家级" value="国家级" />
              <el-option label="省级" value="省级" />
              <el-option label="市级" value="市级" />
            </el-select>
          </el-form-item>
          <el-form-item label="类别">
            <el-select v-model="filter.category" placeholder="选择类别">
              <el-option label="全部类别" value="" />
              <el-option v-for="category in categories" :key="category" :label="category" :value="category" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" native-type="submit">筛选</el-button>
            <el-button @click="resetFilter">重置</el-button>
          </el-form-item>
        </el-form>
        <div class="search-shortcuts" aria-label="热门搜索">
          <button v-for="tag in hotTags" :key="tag" type="button" @click="applySearch(tag)">{{ tag }}</button>
        </div>
      </section>

      <section class="projects-section" aria-labelledby="heritage-projects">
        <div class="section-header">
          <h2 id="heritage-projects" class="section-title">非遗项目名录</h2>
          <p v-if="!loading" class="result-count" role="status">{{ filteredHeritages.length }} 个项目</p>
        </div>
        <p v-if="loadError && !loading" class="catalog-notice" role="status">
          在线资料暂不可用，当前展示本地条目。
          <button type="button" @click="fetchHeritages">重新加载</button>
        </p>
        <CulturePageState
          :loading="loading"
          :empty="!filteredHeritages.length"
          :filtered="Boolean(filter.level || filter.category || appliedKeyword)"
          unpublished="暂无非遗项目"
          @reset="resetFilter"
        />

        <div v-if="!loading && filteredHeritages.length" class="projects-grid">
          <article v-for="heritage in filteredHeritages" :key="heritage.id" class="project-card">
            <div v-if="heritage.imageUrl && !failedImages.has(heritage.imageUrl)" class="card-image">
              <img v-media-guard :src="heritage.imageUrl" :alt="heritage.name" loading="lazy" @error="failedImages.add(heritage.imageUrl)">
            </div>
            <div class="card-content">
              <p class="project-meta">{{ [heritage.level, heritage.category, heritage.region].filter(Boolean).join(' · ') }}</p>
              <h3 class="project-title">{{ heritage.name }}</h3>
              <p v-if="heritage.brief" class="project-description">{{ heritage.brief }}</p>
              <button type="button" class="detail-link" :aria-label="`查看${heritage.name}详情`" @click="showDetail(heritage)">
                查看详情
              </button>
            </div>
          </article>
        </div>
      </section>
    </div>

    <el-dialog
      v-model="showDetailDialog"
      :title="selectedHeritage?.name || '非遗详情'"
      width="min(800px, calc(100vw - 32px))"
      destroy-on-close
    >
      <article v-if="selectedHeritage" class="detail-content">
        <img v-media-guard loading="lazy"
          v-if="selectedHeritage.imageUrl && !failedImages.has(selectedHeritage.imageUrl)"
          class="detail-image"
          :src="selectedHeritage.imageUrl"
          :alt="selectedHeritage.name"
          @error="failedImages.add(selectedHeritage.imageUrl)"
        >
        <p class="project-meta">
          {{ [selectedHeritage.level, selectedHeritage.category, selectedHeritage.region, selectedHeritage.year].filter(Boolean).join(' · ') }}
        </p>
        <template v-if="selectedHeritage.paragraphs?.length">
          <h3>项目深度解读</h3>
          <p v-for="para in selectedHeritage.paragraphs" :key="para" class="detail-para">{{ para }}</p>
        </template>
        <template v-else-if="selectedHeritage.description">
          <h3>项目简介</h3>
          <p>{{ selectedHeritage.description }}</p>
        </template>
        <template v-if="selectedHeritage.figures?.length">
          <h3>细部与延伸图录</h3>
          <div class="detail-figures-grid">
            <CatalogFigure v-for="fig in selectedHeritage.figures" :key="fig.src" :media="fig" />
          </div>
        </template>
        <template v-if="selectedHeritage.history">
          <h3>历史沿革</h3>
          <p>{{ selectedHeritage.history }}</p>
        </template>
        <template v-if="selectedHeritage.features.length">
          <h3>主要特色</h3>
          <ul>
            <li v-for="(feature, index) in selectedHeritage.features" :key="index">{{ feature }}</li>
          </ul>
        </template>
        <template v-if="selectedHeritage.heirs.length">
          <h3>代表性传承人</h3>
          <ul>
            <li v-for="(heir, index) in selectedHeritage.heirs" :key="index">{{ heir }}</li>
          </ul>
        </template>
        <template v-if="selectedHeritage.protection">
          <h3>保护现状</h3>
          <p>{{ selectedHeritage.protection }}</p>
        </template>
      </article>
    </el-dialog>
  </main>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElButton, ElDialog, ElForm, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import 'element-plus/es/components/button/style/css'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/form/style/css'
import 'element-plus/es/components/input/style/css'
import 'element-plus/es/components/select/style/css'
import CultureChapterHeader from '@/components/CultureChapterHeader.vue'
import CulturePageState from '@/components/CulturePageState.vue'
import CatalogFigure from '@/components/CatalogFigure.vue'
import { heritageCatalogGuide } from '@/data/cultureCatalogGuides'
import { catalogueMedia, catalogueFigures } from '@/data/assets.config'
import { heritageApi } from '@/utils/api/heritage'

const filter = ref({ level: '', category: '' })
const searchKeyword = ref('')
const appliedKeyword = ref('')
const heritages = ref([])
const loading = ref(true)
const loadError = ref(false)
const failedImages = ref(new Set())
const showDetailDialog = ref(false)
const selectedHeritage = ref(null)

const categories = [
  '传统技艺', '传统戏剧', '传统音乐', '传统美术', '传统曲艺',
  '民间文学', '传统舞蹈', '传统体育', '传统医药',
]
const hotTags = ['苏州园林', '昆曲', '苏绣', '云锦', '紫砂']
const levelLabels = { 1: '国家级', 2: '省级', 3: '市级' }

const defaultHeritages = heritageCatalogGuide.map((item, idx) => {
  const cover = catalogueMedia(item.atlasId || item.name, 'overview')
  return {
    id: item.id || idx + 1,
    name: item.name,
    level: item.level || '国家级',
    category: item.category || '传统技艺',
    region: item.region || item.city || '江苏',
    year: '',
    brief: item.description || '',
    description: item.description || '',
    paragraphs: item.paragraphs || String(item.content || item.description || '').split(/\n\n+/).filter(Boolean),
    history: item.history || '',
    features: Array.isArray(item.features) ? item.features : [],
    heirs: item.inheritor ? [item.inheritor] : [],
    protection: item.protection || '',
    imageUrl: cover?.src || '',
    figures: catalogueFigures(item),
  }
})

const filteredHeritages = computed(() => {
  const { level, category } = filter.value
  const keyword = appliedKeyword.value.toLocaleLowerCase()

  return heritages.value.filter(item => {
    if (level && item.level !== level) return false
    if (category && !item.category.includes(category)) return false
    return !keyword || [item.name, item.region, ...item.heirs]
      .some(value => String(value).toLocaleLowerCase().includes(keyword))
  })
})

function applySearch(keyword) {
  searchKeyword.value = keyword.trim()
  appliedKeyword.value = searchKeyword.value
}

function resetFilter() {
  filter.value = { level: '', category: '' }
  applySearch('')
}

function showDetail(heritage) {
  selectedHeritage.value = heritage
  showDetailDialog.value = true
}

async function fetchHeritages() {
  loading.value = true
  loadError.value = false

  try {
    const response = await heritageApi.getList({ page: 1, size: 20 })
    const records = response.data?.records ?? response.data
    loadError.value = response.code !== 200 || !Array.isArray(records)
    const live = !loadError.value && records.length ? records.map(item => {
      const guideMatch = defaultHeritages.find(g => g.name === item.name)
      const cover = catalogueMedia(item.atlasId || item.name, 'overview')
      return {
        ...guideMatch,
        id: item.id,
        name: item.name,
        level: levelLabels[item.level] || guideMatch?.level || String(item.level || '省级'),
        category: item.category || guideMatch?.category || '传统技艺',
        region: item.city || guideMatch?.region || '江苏',
        year: item.year || '',
        brief: item.description?.slice(0, 120) || guideMatch?.brief || '',
        description: item.description || guideMatch?.description || '',
        paragraphs: item.content ? String(item.content).replace(/<\/?p>/gi, '\n\n').replace(/<[^>]+>/g, '').split(/\n\n+/).filter(Boolean) : (guideMatch?.paragraphs || []),
        history: item.history || guideMatch?.history || '',
        features: Array.isArray(item.features) && item.features.length ? item.features : (guideMatch?.features || []),
        heirs: Array.isArray(item.heirs) && item.heirs.length ? item.heirs : (guideMatch?.heirs || []),
        protection: item.protection || guideMatch?.protection || '',
        imageUrl: item.coverImage || item.imageUrl || cover?.src || guideMatch?.imageUrl || '',
        figures: guideMatch?.figures || catalogueFigures(item),
      }
    }) : []
    const seenNames = new Set(live.map(i => i.name))
    heritages.value = [...live, ...defaultHeritages.filter(i => !seenNames.has(i.name))]
    loadError.value = false
  } catch {
    loadError.value = true
    heritages.value = defaultHeritages
  } finally {
    loading.value = false
  }
}

onMounted(fetchHeritages)
</script>

<style scoped src="../styles/culture-chapters.css"></style>

<style scoped>
.heritage-catalog .filter-form :deep(.el-input) {
  width: 230px;
  max-width: 100%;
}

.search-shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-top: 16px;
}

.search-shortcuts button,
.catalog-notice button,
.detail-link {
  padding: 4px 0;
  border: 0;
  background: none;
  color: var(--brand-red-dark);
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.search-shortcuts button,
.catalog-notice,
.project-meta,
.detail-link {
  font-size: 13px;
}

.heritage-catalog .section-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
}

.heritage-catalog .section-header :is(h2, p) {
  margin: 0;
}

.catalog-notice {
  margin: 0 0 20px;
  color: var(--light-text);
}

.project-card {
  position: relative;
  min-width: 0;
}

.heritage-catalog .card-image img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.project-meta {
  margin: 0 0 10px;
  color: var(--light-text);
  line-height: 1.6;
}

.detail-link::after {
  position: absolute;
  inset: 0;
  content: '';
}

.heritage-catalog button:focus-visible,
.project-card:focus-within {
  outline: 2px solid var(--brand-red);
  outline-offset: 3px;
}

.detail-content {
  overflow-wrap: anywhere;
  line-height: 1.8;
}

.detail-content h3 {
  margin: 22px 0 6px;
  font: 400 20px/1.4 var(--brand-serif);
}

.detail-content p {
  white-space: pre-line;
}

.detail-para {
  margin: 0 0 12px;
  line-height: 1.9;
}

.detail-figures-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
  margin: 12px 0 18px;
}

.detail-image {
  display: block;
  width: 100%;
  max-height: 340px;
  margin-bottom: 18px;
  background: var(--brand-paper);
  object-fit: contain;
}

@media (max-width: 650px) {
  .heritage-catalog .filter-form :deep(.el-input) {
    width: 100%;
  }
}
</style>
