<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElDialog, ElMessage } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/message/style/css'
import BrandButton from '@/components/BrandButton.vue'
import { get, post, getToken } from '@/utils/api/request'
import { cities } from '@/data/atlas/content'
import {
  newsReferenceCategories,
  officialInstitutions,
  resolveArticleCover,
  verifiedCulturalReferences,
} from '@/data/newsReferences'
import { curatedNewsArticles } from '@/data/newsArticles'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const error = ref('')
const liveSyncError = ref('')
const liveArticles = ref([])
const articles = computed(() => {
  const live = liveArticles.value.map(item => ({ ...item, isLive: true }))
  const seenTitles = new Set(live.map(item => item.title))
  const extras = curatedNewsArticles
    .filter(item => !seenTitles.has(item.title))
    .map(item => ({ ...item, isLive: false }))
  return [...live, ...extras]
})
const pageNum = ref(1)
const pages = ref(1)
const total = computed(() => articles.value.length)
const keyword = ref('')
const appliedKeyword = ref('')
const selectedCity = ref('')
const selectedRefCategory = ref('all')
const canAccessEditor = ref(false)

const readerOpen = ref(false)
const readerLoading = ref(false)
const readerError = ref('')
const activeArticle = ref(null)
const collectedIds = ref(new Set())
const collecting = ref(false)
const copiedLink = ref(false)

const cityNames = cities.map(c => c.name)

const visibleArticles = computed(() => {
  const q = appliedKeyword.value.trim().toLowerCase()
  const target = selectedCity.value
  return articles.value.filter(item => {
    if (target) {
      const cityBlob = `${item.city || ''} ${(item.cities || []).join(' ')} ${item.title || ''} ${item.summary || ''} ${item.source || ''} ${item.category || ''}`
      if (!cityBlob.includes(target)) return false
    }
    if (q) {
      const secText = (item.sections || []).map(s => `${s.heading || ''} ${(s.paragraphs || []).join(' ')}`).join(' ')
      const fullBlob = `${item.title || ''} ${item.summary || ''} ${item.source || ''} ${item.category || ''} ${item.city || ''} ${(item.cities || []).join(' ')} ${secText}`.toLowerCase()
      if (!fullBlob.includes(q)) return false
    }
    return true
  })
})

function articleImageCount(item) {
  if (!item) return 0
  let count = item.coverImage ? 1 : 0
  if (Array.isArray(item.sections)) {
    count += item.sections.filter(s => s.figure?.src).length
  }
  return count
}

const relatedArticles = computed(() => {
  if (!activeArticle.value) return []
  return articles.value
    .filter(item => String(item.id) !== String(activeArticle.value.id))
    .slice(0, 3)
})

const leadArticle = computed(() => {
  if (pageNum.value !== 1 || appliedKeyword.value || !visibleArticles.value.length) return null
  return visibleArticles.value.find(item => Array.isArray(item.sections) && item.sections.length >= 2 && item.coverImage)
    || visibleArticles.value[0]
})
const leadCover = computed(() => (leadArticle.value ? resolveArticleCover(leadArticle.value) : null))
const listArticles = computed(() => (
  leadArticle.value
    ? visibleArticles.value.filter(item => String(item.id) !== String(leadArticle.value.id))
    : visibleArticles.value
))

const filteredReferences = computed(() => {
  const q = appliedKeyword.value.trim().toLowerCase()
  return verifiedCulturalReferences.filter(item => {
    if (selectedRefCategory.value !== 'all' && item.category !== selectedRefCategory.value) return false
    if (selectedCity.value && item.city !== selectedCity.value) return false
    if (q) {
      const text = `${item.title} ${item.summary} ${item.city} ${item.source} ${item.categoryLabel} ${item.kind}`.toLowerCase()
      if (!text.includes(q)) return false
    }
    return true
  })
})

const illustratedReferences = computed(() => filteredReferences.value.filter(item => Boolean(item.image)))
const archivalReferences = computed(() => filteredReferences.value.filter(item => !item.image))
const hasFeaturedRef = computed(() => illustratedReferences.value.length >= 3 && illustratedReferences.value.length % 2 === 1)

function formatDate(value) {
  if (!value) return '近期发布'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10)
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

function safeSourceHref(url) {
  if (!url || typeof url !== 'string') return ''
  try {
    const parsed = new URL(url)
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : ''
  } catch {
    return ''
  }
}

async function loadNews(page = 1) {
  loading.value = true
  error.value = ''
  liveSyncError.value = ''
  try {
    const params = { pageNum: page, pageSize: 20 }
    if (appliedKeyword.value) params.keyword = appliedKeyword.value
    const result = await get('/news/list', params)
    if (result.code === 200 && Array.isArray(result.data?.records)) {
      liveArticles.value = result.data.records
      pageNum.value = Number(result.data?.current || page)
      pages.value = Number(result.data?.pages || 1)
    } else {
      liveSyncError.value = result.message || '在线文化动态暂不可用，当前仅展示站内静态编研专题。'
    }
  } catch {
    liveSyncError.value = '在线文化动态暂不可用，当前仅展示站内静态编研专题。'
  } finally {
    loading.value = false
  }
}

function submitSearch() {
  appliedKeyword.value = keyword.value.trim()
  loadNews(1)
}

function resetAllFilters() {
  keyword.value = ''
  appliedKeyword.value = ''
  selectedCity.value = ''
  selectedRefCategory.value = 'all'
  loadNews(1)
}

function selectCity(name) {
  selectedCity.value = selectedCity.value === name ? '' : name
}

function buildDesignPrompt(title, summary = '', city = '') {
  const region = city ? `江苏${city}` : '江苏'
  const cleanSummary = summary ? `呼应“${summary.slice(0, 80)}”的文化意象。` : ''
  return `以「${title}」为灵感，创作一幅${region}当代文化专题插画。${cleanSummary}采用宣纸暖白底色与东方工笔水墨设色质感，构图雅致留白，适合文化展讯海报呈现。`
}

function goCreateFromItem(item) {
  const prompt = buildDesignPrompt(item.title, item.summary, item.city || selectedCity.value)
  readerOpen.value = false
  router.push({ path: '/design', query: { prompt } })
}

async function openArticle(id) {
  if (!id) return
  readerOpen.value = true
  readerError.value = ''
  copiedLink.value = false
  const localMatch = curatedNewsArticles.find(item => String(item.id) === String(id))
  if (localMatch) {
    activeArticle.value = localMatch
    readerLoading.value = false
    return
  }
  readerLoading.value = true
  const preview = articles.value.find(item => String(item.id) === String(id))
  activeArticle.value = preview || null
  try {
    const result = await get(`/news/detail/${id}`)
    if (result.code !== 200 || !result.data) {
      readerError.value = result.message || '文章内容暂时无法打开'
      return
    }
    activeArticle.value = result.data
  } catch {
    if (!activeArticle.value) readerError.value = '文章加载失败，请稍后重试'
  } finally {
    readerLoading.value = false
  }
}

function handleArticleSelect(item) {
  router.replace({ path: '/news', query: { ...route.query, id: String(item.id) } })
  openArticle(item.id)
}

function handleReaderClosed() {
  if (route.query.id) {
    router.replace({ path: '/news', query: { ...route.query, id: undefined } })
  }
}

async function toggleCollectArticle() {
  if (!activeArticle.value?.id || collecting.value) return
  if (!getToken()) {
    ElMessage.warning('请先登录后再收藏文化动态')
    router.push(`/login?redirect=${encodeURIComponent(route.fullPath)}`)
    return
  }
  collecting.value = true
  try {
    const id = Number(activeArticle.value.id)
    const res = await post('/collections/toggle', { targetType: 'news', targetId: id })
    if (res.code !== 200) {
      ElMessage.error(res.message || '收藏操作失败')
      return
    }
    const next = new Set(collectedIds.value)
    if (res.data) next.add(id)
    else next.delete(id)
    collectedIds.value = next
    ElMessage.success(res.data ? '已加入我的收藏' : '已取消收藏')
  } finally {
    collecting.value = false
  }
}

async function copyShareLink() {
  if (!activeArticle.value?.id) return
  const url = `${window.location.origin}/news?id=${activeArticle.value.id}`
  try {
    await navigator.clipboard.writeText(url)
    copiedLink.value = true
    ElMessage.success('文章分享链接已复制')
    setTimeout(() => { copiedLink.value = false }, 2200)
  } catch {
    ElMessage.info(`分享链接：${url}`)
  }
}

async function checkEditorRole() {
  if (!getToken()) return
  try {
    const info = await get('/auth/info')
    if (info.code === 200 && ['admin', 'editor', 'reviewer'].includes(info.data?.role)) {
      canAccessEditor.value = true
    }
  } catch { /* Non-editor users simply omit the editor shortcut. */ }
}

watch(() => route.query.id, (id) => {
  if (typeof id === 'string' && id.trim()) {
    openArticle(id.trim())
  }
})

onMounted(async () => {
  await loadNews(1)
  checkEditorRole()
  if (typeof route.query.id === 'string' && route.query.id.trim()) {
    openArticle(route.query.id.trim())
  }
})
</script>

<template>
  <main class="news-page">
    <div class="news-container">
      <header class="news-header">
        <div class="news-header-copy">
          <h1>文化动态</h1>
          <p class="news-lead">收录平台经核验发布的非遗传承动态，并联通江苏十三城权威文博机构与公开专题参考。</p>
        </div>
        <div class="news-header-actions">
          <form class="news-search" @submit.prevent="submitSearch">
            <input
              v-model="keyword"
              type="search"
              class="ui-input"
              placeholder="检索动态标题、城市或非遗词…"
              aria-label="检索文化动态"
            />
            <button type="submit" class="ui-btn-secondary">检索</button>
            <button
              v-if="appliedKeyword || selectedCity || selectedRefCategory !== 'all'"
              type="button"
              class="ui-btn-text"
              @click="resetAllFilters"
            >重置</button>
          </form>
          <router-link v-if="canAccessEditor" to="/admin/news" class="ui-btn-secondary editor-link">
            前往编辑台 ↗
          </router-link>
        </div>
      </header>

      <div class="news-layout">
        <!-- Main editorial column -->
        <div class="news-main">
          <!-- Section 1: Platform verified dispatches from /api/news/list -->
          <section class="dispatch-section" aria-labelledby="dispatch-heading">
              <div class="section-bar">
                <div>
                  <h2 id="dispatch-heading">江苏文化深度专题与动态</h2>
                  <p>平台编研原创图文长文与经审核发布的文化快讯，均附高清图录、来源出处与授权说明。</p>
                </div>
                <span class="section-count">共 {{ visibleArticles.length }} 篇</span>
              </div>

            <p v-if="liveSyncError && !loading" class="ui-sync-notice" role="status">
              <span>{{ liveSyncError }}</span>
              <button type="button" class="ui-btn-text" @click="loadNews(pageNum)">重新加载</button>
            </p>

            <div v-if="loading" class="news-state" role="status">
              <p>正在翻阅最新文化动态…</p>
            </div>

            <div v-else-if="error" class="news-state news-state--error" role="alert">
              <p>{{ error }}</p>
              <button type="button" class="ui-btn-secondary" @click="loadNews(pageNum)">重新加载</button>
            </div>

            <div v-else-if="!visibleArticles.length" class="news-state news-state--compact">
              <p v-if="selectedCity || appliedKeyword">
                平台编审动态中暂未匹配到「{{ [selectedCity, appliedKeyword].filter(Boolean).join(' · ') }}」，可浏览下方权威参考索引。
              </p>
              <p v-else>当前暂无已公开发布的平台动态。</p>
            </div>

            <template v-else>
              <article v-if="leadArticle" class="lead-story">
                <div class="lead-story__body">
                  <div class="lead-story__meta">
                    <span class="lead-badge">{{ leadArticle.category || '头条动态' }}</span>
                    <span class="ui-source-tag" :class="leadArticle.isLive ? 'ui-source-tag--live' : 'ui-source-tag--static'">
                      {{ leadArticle.isLive ? '平台已审发布' : '静态编研专题' }}
                    </span>
                    <span>{{ formatDate(leadArticle.publishTime || leadArticle.createTime) }}</span>
                    <span v-if="leadArticle.readMinutes">约 {{ leadArticle.readMinutes }} 分钟</span>
                    <span v-if="articleImageCount(leadArticle) > 1">图文 {{ articleImageCount(leadArticle) }} 幅</span>
                    <span v-if="leadArticle.source">{{ leadArticle.source }}</span>
                  </div>
                  <h3>
                    <button type="button" class="story-title-btn" @click="handleArticleSelect(leadArticle)">
                      {{ leadArticle.title }}
                    </button>
                  </h3>
                  <p class="lead-story__summary">{{ leadArticle.summary || '点击阅读完整报道与来源说明。' }}</p>
                  <div class="lead-story__footer">
                    <div class="lead-story__actions">
                      <button type="button" class="ui-btn-text" @click="goCreateFromItem(leadArticle)">以此灵感创作</button>
                      <button type="button" class="ui-btn-text story-read-btn" @click="handleArticleSelect(leadArticle)">
                        阅读全文 ↗
                      </button>
                    </div>
                  </div>
                </div>
                <figure v-if="leadCover" class="lead-story__media" @click="handleArticleSelect(leadArticle)">
                  <img
                    v-media-guard
                    :src="leadCover.src"
                    :alt="leadCover.alt"
                    :style="{ objectPosition: leadCover.position }"
                    loading="eager"
                  />
                </figure>
              </article>

              <div v-if="listArticles.length" class="news-feed" aria-label="更多文化专题与动态">
                <ul class="feed-list">
                  <li v-for="item in listArticles" :key="item.id" class="feed-item feed-item--illustrated">
                    <button type="button" class="feed-item__thumb" @click="handleArticleSelect(item)" :aria-label="`阅读 ${item.title}`">
                      <img v-media-guard :src="resolveArticleCover(item).src" :alt="resolveArticleCover(item).alt" loading="lazy" />
                      <span v-if="item.city" class="feed-item__city">{{ item.city }}</span>
                    </button>
                    <div class="feed-item__body">
                      <div class="feed-item__meta">
                        <span v-if="item.category" class="ref-kind">{{ item.category }}</span>
                        <span class="ui-source-tag" :class="item.isLive ? 'ui-source-tag--live' : 'ui-source-tag--static'">
                          {{ item.isLive ? '平台已审发布' : '静态编研专题' }}
                        </span>
                        <span>{{ formatDate(item.publishTime || item.createTime) }}</span>
                        <span v-if="item.readMinutes">约 {{ item.readMinutes }} 分钟</span>
                        <span v-if="articleImageCount(item) > 1">配图 {{ articleImageCount(item) }} 幅</span>
                      </div>
                      <h4>
                        <button type="button" class="story-title-btn" @click="handleArticleSelect(item)">
                          {{ item.title }}
                        </button>
                      </h4>
                      <p v-if="item.summary">{{ item.summary }}</p>
                      <div class="feed-item__foot">
                        <span v-if="item.source" class="feed-source">{{ item.source }}</span>
                        <div class="ref-card__links">
                          <button type="button" class="ui-btn-text" @click="goCreateFromItem(item)">去创作</button>
                          <button type="button" class="ui-btn-text feed-item__more" @click="handleArticleSelect(item)">阅读全文 ↗</button>
                        </div>
                      </div>
                    </div>
                  </li>
                </ul>
              </div>

              <nav v-if="pages > 1" class="ui-pager news-pager" aria-label="文化动态分页">
                <button type="button" class="ui-btn-secondary" :disabled="pageNum <= 1" @click="loadNews(pageNum - 1)">上一页</button>
                <span class="ui-pager__info">第 {{ pageNum }} / {{ pages }} 页</span>
                <button type="button" class="ui-btn-secondary" :disabled="pageNum >= pages" @click="loadNews(pageNum + 1)">下一页</button>
              </nav>
            </template>
          </section>

          <!-- Section 2: Verified authoritative cultural references across 13 Jiangsu cities -->
          <section class="reference-section" aria-labelledby="reference-heading">
            <div class="section-bar">
              <div>
                <h2 id="reference-heading">江苏权威文化参考索引</h2>
                <p>汇集省市文旅局、中国非遗网、UNESCO 与高校专栏公开报道及名录，点击直达原始权威出处。</p>
              </div>
              <span class="section-count">共 {{ filteredReferences.length }} 条</span>
            </div>

            <div class="ref-tabs" role="tablist" aria-label="专题分类筛选">
              <button
                v-for="cat in newsReferenceCategories"
                :key="cat.id"
                type="button"
                role="tab"
                class="ref-tab"
                :class="{ active: selectedRefCategory === cat.id }"
                :aria-selected="selectedRefCategory === cat.id"
                @click="selectedRefCategory = cat.id"
              >{{ cat.label }}</button>
            </div>

            <div v-if="!filteredReferences.length" class="news-state news-state--compact">
              <p>当前筛选条件下暂无匹配的权威文化参考。</p>
              <button type="button" class="ui-btn-secondary" @click="resetAllFilters">显示全部专题</button>
            </div>

            <template v-else>
              <div v-if="illustratedReferences.length" class="ref-grid">
                <article
                  v-for="(item, idx) in illustratedReferences"
                  :key="item.id"
                  class="ref-card"
                  :class="{ 'ref-card--featured': hasFeaturedRef && idx === 0 }"
                >
                  <div class="ref-card__thumb">
                    <img
                      v-media-guard
                      :src="item.image"
                      :alt="item.imageAlt || `${item.city}文化专题配图`"
                      loading="lazy"
                    />
                    <span class="ref-card__city">{{ item.city }}</span>
                  </div>
                  <div class="ref-card__body">
                    <div class="ref-card__meta">
                      <span class="ref-kind">{{ item.kind }}</span>
                      <span>{{ item.categoryLabel }}</span>
                      <span>{{ item.dateLabel }}</span>
                    </div>
                    <h3>
                      <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.title }}</a>
                    </h3>
                    <p>{{ item.summary }}</p>
                    <div class="ref-card__footer">
                      <span class="ref-source">{{ item.source }}</span>
                      <div class="ref-card__links">
                        <button type="button" class="ui-btn-text" @click="goCreateFromItem(item)">去创作</button>
                        <a :href="item.url" target="_blank" rel="noopener noreferrer" class="ref-ext-link">原文 ↗</a>
                      </div>
                    </div>
                  </div>
                </article>
              </div>

              <div v-if="archivalReferences.length" class="archive-index" aria-label="更多地方风物与研究文献索引">
                <div class="archive-index__head">
                  <span>更多地方风物与研究文献</span>
                  <span>{{ archivalReferences.length }} 条</span>
                </div>
                <ul class="archive-list">
                  <li v-for="item in archivalReferences" :key="item.id" class="archive-item">
                    <div class="archive-item__meta">
                      <span class="archive-city">{{ item.city }}</span>
                      <span class="ref-kind">{{ item.kind }}</span>
                      <span>{{ item.dateLabel }}</span>
                    </div>
                    <div class="archive-item__body">
                      <h4>
                        <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.title }}</a>
                      </h4>
                      <p>{{ item.summary }}</p>
                      <small>{{ item.source }}</small>
                    </div>
                    <div class="ref-card__links">
                      <button type="button" class="ui-btn-text" @click="goCreateFromItem(item)">去创作</button>
                      <a :href="item.url" target="_blank" rel="noopener noreferrer" class="ref-ext-link">原文 ↗</a>
                    </div>
                  </li>
                </ul>
              </div>
            </template>
          </section>
        </div>

        <!-- Sticky right editorial sidebar -->
        <aside class="news-sidebar" aria-label="文化动态导览">
          <section class="sidebar-card">
            <div class="sidebar-card__head">
              <h3>按城市筛选</h3>
              <button v-if="selectedCity" type="button" class="ui-btn-text" @click="selectedCity = ''">全部</button>
            </div>
            <div class="city-chips">
              <button
                v-for="name in cityNames"
                :key="name"
                type="button"
                class="city-chip"
                :class="{ active: selectedCity === name }"
                :aria-pressed="selectedCity === name"
                @click="selectCity(name)"
              >{{ name }}</button>
            </div>
            <router-link
              v-if="selectedCity"
              :to="{ path: '/culture', query: { city: selectedCity } }"
              class="sidebar-city-link"
            >
              进入「{{ selectedCity }}」风物图鉴 ↗
            </router-link>
          </section>

          <section class="sidebar-card">
            <div class="sidebar-card__head">
              <h3>权威发布机构</h3>
              <span>官方外链</span>
            </div>
            <ul class="institution-list">
              <li v-for="inst in officialInstitutions" :key="inst.url">
                <a :href="inst.url" target="_blank" rel="noopener noreferrer">
                  <strong>{{ inst.name }} ↗</strong>
                  <small>{{ inst.desc }}</small>
                </a>
              </li>
            </ul>
          </section>

          <section class="sidebar-card sidebar-cta">
            <h3>把文化动态画成海报</h3>
            <p>看到感兴趣的非遗技艺、古建展讯或地方节俗？直接带入江苏造物手帖，生成宣纸工笔风文创插画与折扇/托特包样机。</p>
            <BrandButton class="sidebar-cta__btn" @click="router.push('/design')">进入 AI 创作台</BrandButton>
          </section>
        </aside>
      </div>
    </div>

    <!-- Article Reader Dialog -->
    <el-dialog
      v-model="readerOpen"
      :title="activeArticle?.title || '文化动态'"
      width="min(800px, calc(100vw - 24px))"
      class="news-reader-dialog"
      @closed="handleReaderClosed"
    >
      <p v-if="readerLoading" class="reader-state" role="status">正在加载正文…</p>
      <p v-else-if="readerError" class="reader-state reader-state--error" role="alert">{{ readerError }}</p>
      <article v-else-if="activeArticle" class="reader-article">
        <div class="reader-meta">
          <span v-if="activeArticle.category" class="lead-badge">{{ activeArticle.category }}</span>
          <span class="ui-source-tag" :class="!activeArticle.curated ? 'ui-source-tag--live' : 'ui-source-tag--static'">
            {{ !activeArticle.curated ? '平台已审发布' : '静态编研专题' }}
          </span>
          <span>发布日期：{{ formatDate(activeArticle.publishTime || activeArticle.createTime) }}</span>
          <span v-if="activeArticle.source">来源：{{ activeArticle.source }}</span>
          <span v-if="activeArticle.author">编审：{{ activeArticle.author }}</span>
          <span v-if="activeArticle.viewCount != null">{{ activeArticle.viewCount }} 次阅读</span>
        </div>

        <figure class="reader-cover">
          <img
            v-media-guard
            :src="resolveArticleCover(activeArticle).src"
            :alt="resolveArticleCover(activeArticle).alt"
            :style="{ objectPosition: resolveArticleCover(activeArticle).position }"
          />
        </figure>

        <p v-if="activeArticle.summary" class="reader-summary">{{ activeArticle.summary }}</p>
        <div v-if="activeArticle.sections?.length" class="reader-sections">
          <section v-for="(sec, idx) in activeArticle.sections" :key="idx" class="reader-section">
            <h3 v-if="sec.heading">{{ sec.heading }}</h3>
            <p v-for="para in sec.paragraphs" :key="para">{{ para }}</p>
            <blockquote v-if="sec.quote" class="reader-quote">{{ sec.quote }}</blockquote>
            <figure v-if="sec.figure?.src" class="reader-figure">
              <img v-media-guard loading="lazy" :src="sec.figure.src" :alt="sec.figure.alt || activeArticle.title" />
              <figcaption v-if="sec.figure.caption || sec.figure.alt">{{ sec.figure.caption || sec.figure.alt }}</figcaption>
            </figure>
          </section>
        </div>
        <div v-else-if="activeArticle.content" class="reader-content" v-html="activeArticle.content"></div>
        <p v-else class="reader-state">正文暂未补充。</p>

        <div class="reader-toolbar">
          <button
            v-if="!activeArticle.curated"
            type="button"
            class="ui-btn-secondary"
            :disabled="collecting"
            @click="toggleCollectArticle"
          >
            {{ collectedIds.has(Number(activeArticle.id)) ? '已收藏' : '收藏动态' }}
          </button>
          <button type="button" class="ui-btn-secondary" @click="copyShareLink">
            {{ copiedLink ? '链接已复制 ✓' : '复制分享链接' }}
          </button>
          <button type="button" class="ui-btn-secondary reader-create-btn" @click="goCreateFromItem(activeArticle)">
            以此主题去 AI 创作 ↗
          </button>
        </div>

        <section v-if="relatedArticles.length" class="reader-related" aria-label="继续阅读">
          <h4>继续阅读</h4>
          <div class="reader-related-grid">
            <button
              v-for="rel in relatedArticles"
              :key="rel.id"
              type="button"
              class="reader-related-card"
              @click="handleArticleSelect(rel)"
            >
              <img v-media-guard loading="lazy" :src="resolveArticleCover(rel).src" :alt="rel.title" />
              <div>
                <span>{{ rel.category }} · {{ rel.city || '江苏' }}</span>
                <strong>{{ rel.title }}</strong>
              </div>
            </button>
          </div>
        </section>

        <footer v-if="safeSourceHref(activeArticle.sourceUrl) || activeArticle.licenseNote" class="reader-provenance">
          <p v-if="activeArticle.licenseNote">授权与说明：{{ activeArticle.licenseNote }}</p>
          <a
            v-if="safeSourceHref(activeArticle.sourceUrl)"
            :href="safeSourceHref(activeArticle.sourceUrl)"
            target="_blank"
            rel="noopener noreferrer"
          >
            查看原始出处 ↗
          </a>
        </footer>
      </article>
    </el-dialog>
  </main>
</template>

<style scoped>
.news-page {
  min-height: calc(100vh - var(--brand-nav-height));
  padding: calc(var(--brand-nav-height) + var(--sp-8)) var(--brand-gutter) var(--sp-16);
  background: var(--surface-paper-warm) url('/paper-grain.svg');
  color: var(--ink-primary);
  font-family: var(--brand-sans);
}
.news-container {
  max-width: var(--container-wide);
  margin: 0 auto;
  display: grid;
  gap: var(--sp-8);
}
.news-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--sp-6);
  padding-bottom: var(--sp-6);
  border-bottom: 1px solid var(--border-subtle);
}
.news-header-copy {
  display: grid;
  gap: var(--sp-2);
  max-width: 620px;
}
.news-eyebrow {
  margin: 0;
  font-size: 12px;
  letter-spacing: 2px;
  color: var(--brand-red);
}
.news-header h1 {
  margin: 0;
  font: 400 clamp(34px, 4vw, 52px)/1.18 var(--brand-display);
  letter-spacing: .06em;
  color: var(--ink-primary);
}
.news-lead {
  margin: 0;
  font-size: 14px;
  line-height: 1.75;
  color: var(--ink-secondary);
}
.news-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-3);
}
.news-search {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
}
.news-search .ui-input {
  width: min(280px, 60vw);
}
.editor-link {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* 2-column editorial grid */
.news-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 312px;
  gap: var(--sp-8);
  align-items: start;
}
.news-main {
  min-width: 0;
  display: grid;
  gap: var(--sp-12);
}

.section-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-3);
  padding-bottom: var(--sp-3);
  margin-bottom: var(--sp-6);
  border-bottom: 1px solid var(--border-subtle);
}
.section-bar h2 {
  margin: 0;
  font: 600 22px/1.3 var(--brand-serif);
  color: var(--ink-primary);
}
.section-bar p {
  margin: var(--sp-1) 0 0;
  font-size: 13px;
  color: var(--ink-muted);
}
.section-count {
  font-size: 12px;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.news-state {
  padding: var(--sp-12) var(--sp-6);
  text-align: center;
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--ink-secondary);
}
.news-state--compact {
  padding: var(--sp-6);
}
.news-state p {
  margin: 0 0 var(--sp-3);
  font-size: 14px;
}
.news-state p:last-child {
  margin-bottom: 0;
}
.news-state--error p {
  color: var(--state-danger);
}

/* Lead Story: Editorial 2-column text + verified cover photo */
.lead-story {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-left: 3px solid var(--brand-red);
  border-radius: var(--radius-sm);
  overflow: hidden;
}
.lead-story__body {
  padding: var(--sp-6) var(--sp-8);
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}
.lead-story__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-3);
  font-size: 12px;
  color: var(--ink-muted);
}
.lead-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  background: var(--brand-red);
  color: #fff;
  border-radius: var(--radius-sm);
  font-size: 12px;
}
.lead-story h3 {
  margin: 0;
  font: 600 clamp(22px, 2vw, 28px)/1.35 var(--brand-serif);
}
.story-title-btn {
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--ink-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: color var(--duration-fast) var(--ease-ui);
}
.story-title-btn:hover {
  color: var(--brand-red);
}
.lead-story__summary {
  margin: 0;
  font-size: 14px;
  line-height: 1.85;
  color: var(--ink-secondary);
}
.lead-story__footer {
  margin-top: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  padding-top: var(--sp-3);
  border-top: 1px solid var(--border-subtle);
}
.lead-story__actions {
  display: flex;
  align-items: center;
  gap: var(--sp-4);
}
.story-license {
  font-size: 12px;
  color: var(--ink-muted);
}
.story-read-btn {
  color: var(--brand-red);
  font-weight: 500;
}
.lead-story__media {
  margin: 0;
  position: relative;
  min-height: 240px;
  background: var(--surface-inset);
  cursor: pointer;
  border-left: 1px solid var(--border-subtle);
}
.lead-story__media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.lead-story__media figcaption {
  position: absolute;
  right: var(--sp-3);
  bottom: var(--sp-3);
  padding: 3px 8px;
  background: rgb(24 26 22 / 72%);
  color: #fff;
  font-size: 12px;
  border-radius: var(--radius-sm);
}

/* Platform additional dispatches feed */
.news-feed {
  margin-top: var(--sp-6);
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  padding: 0 var(--sp-6);
}
.feed-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.feed-item {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--sp-4);
  padding: var(--sp-4) 0;
  border-bottom: 1px solid var(--border-subtle);
}
.feed-item--illustrated {
  grid-template-columns: 204px minmax(0, 1fr);
  gap: var(--sp-6);
  padding: var(--sp-6) 0;
}
.feed-item__thumb {
  position: relative;
  padding: 0;
  border: 1px solid var(--border-subtle);
  background: var(--surface-inset);
  overflow: hidden;
  cursor: pointer;
  border-radius: var(--radius-sm);
}
.feed-item__thumb img {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 2;
  object-fit: cover;
  transition: opacity var(--duration-fast) var(--ease-ui);
}
.feed-item__thumb:hover img {
  opacity: .9;
}
.feed-item__city {
  position: absolute;
  left: 8px;
  top: 8px;
  padding: 2px 7px;
  background: rgb(255 252 245 / 92%);
  color: var(--ink-primary);
  border: 1px solid var(--border-subtle);
  font-size: 11px;
  border-radius: var(--radius-sm);
}
.feed-item__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  padding-top: var(--sp-2);
}
.feed-source {
  font-size: 12px;
  color: var(--ink-muted);
}
.feed-item:last-child {
  border-bottom: 0;
}
.feed-item__date {
  font-size: 13px;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
  padding-top: 3px;
}
.feed-item__body {
  display: grid;
  gap: var(--sp-2);
}
.feed-item__body h4 {
  margin: 0;
  font: 600 17px/1.4 var(--brand-serif);
}
.feed-item__body p {
  margin: 0;
  font-size: 13px;
  line-height: 1.75;
  color: var(--ink-secondary);
}
.feed-item__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-3);
  font-size: 12px;
  color: var(--ink-muted);
}
.feed-item__more {
  color: var(--brand-red);
  white-space: nowrap;
}
.news-pager {
  margin-top: var(--sp-6);
  justify-content: center;
}

/* Authoritative cultural reference index */
.ref-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
  margin-bottom: var(--sp-6);
}
.ref-tab {
  min-height: 36px;
  padding: 0 var(--sp-4);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-secondary);
  font: 400 13px/1 var(--brand-sans);
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-ui), color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.ref-tab:hover {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.ref-tab.active {
  background: #ede1d0;
  border-color: #bc8a79;
  color: var(--brand-red-dark);
  font-weight: 500;
}

.ref-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-6);
}
.ref-card {
  display: flex;
  flex-direction: column;
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  overflow: hidden;
  transition: border-color var(--duration-fast) var(--ease-ui);
}
.ref-card:hover {
  border-color: var(--brand-gold);
}
.ref-card--featured {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
}
.ref-card--featured .ref-card__thumb {
  height: 100%;
  min-height: 224px;
}
.ref-card--featured .ref-card__body {
  padding: var(--sp-6);
}
.ref-card--featured .ref-card__body h3 {
  font-size: 20px;
}
.ref-card__thumb {
  position: relative;
  height: 184px;
  background: var(--surface-inset);
  overflow: hidden;
}
.ref-card__thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ref-card__city {
  position: absolute;
  left: var(--sp-3);
  top: var(--sp-3);
  padding: 2px 8px;
  background: rgb(255 252 245 / 92%);
  color: var(--ink-primary);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  font-size: 12px;
}
.ref-card__body {
  flex: 1;
  padding: var(--sp-4);
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
}
.ref-card__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
  font-size: 12px;
  color: var(--ink-muted);
}
.ref-kind {
  padding: 1px 6px;
  background: var(--surface-inset);
  color: var(--brand-deep-green);
  border-radius: var(--radius-sm);
}
.ref-card__body h3 {
  margin: 0;
  font: 600 17px/1.4 var(--brand-serif);
}
.ref-card__body h3 a {
  color: var(--ink-primary);
  text-decoration: none;
  transition: color var(--duration-fast) var(--ease-ui);
}
.ref-card__body h3 a:hover {
  color: var(--brand-red);
}
.ref-card__body p {
  margin: 0;
  font-size: 13px;
  line-height: 1.75;
  color: var(--ink-secondary);
}
.ref-card__footer {
  margin-top: auto;
  padding-top: var(--sp-3);
  border-top: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
}
.ref-source {
  font-size: 12px;
  color: var(--ink-muted);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ref-card__links {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  flex-shrink: 0;
}
.ref-ext-link {
  font-size: 12px;
  color: var(--brand-red);
  text-decoration: none;
  white-space: nowrap;
}
.ref-ext-link:hover {
  text-decoration: underline;
}

.archive-index {
  margin-top: var(--sp-6);
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  padding: var(--sp-4) var(--sp-6);
}
.archive-index__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: var(--sp-3);
  border-bottom: 1px solid var(--border-subtle);
  font: 600 15px/1.4 var(--brand-serif);
  color: var(--ink-primary);
}
.archive-index__head span:last-child {
  font: 400 12px/1.4 var(--brand-sans);
  color: var(--ink-muted);
}
.archive-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.archive-item {
  display: grid;
  grid-template-columns: 148px minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--sp-4);
  padding: var(--sp-4) 0;
  border-bottom: 1px solid var(--border-subtle);
}
.archive-item:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.archive-item__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--ink-muted);
}
.archive-city {
  font-weight: 500;
  color: var(--ink-primary);
}
.archive-item__body {
  display: grid;
  gap: 4px;
}
.archive-item__body h4 {
  margin: 0;
  font: 600 16px/1.4 var(--brand-serif);
}
.archive-item__body h4 a {
  color: var(--ink-primary);
  text-decoration: none;
}
.archive-item__body h4 a:hover {
  color: var(--brand-red);
}
.archive-item__body p {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-secondary);
}
.archive-item__body small {
  font-size: 12px;
  color: var(--ink-muted);
}

/* Sticky right sidebar */
.news-sidebar {
  position: sticky;
  top: calc(var(--brand-nav-height) + var(--sp-6));
  display: grid;
  gap: var(--sp-6);
}
.sidebar-card {
  padding: var(--sp-4);
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  display: grid;
  gap: var(--sp-3);
}
.sidebar-card__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: var(--sp-2);
  border-bottom: 1px solid var(--border-subtle);
}
.sidebar-card__head h3 {
  margin: 0;
  font: 600 16px/1.3 var(--brand-serif);
  color: var(--ink-primary);
}
.sidebar-card__head span {
  font-size: 12px;
  color: var(--ink-muted);
}
.city-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.city-chip {
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-secondary);
  font: 400 13px/1 var(--brand-serif);
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-ui), color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.city-chip:hover {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.city-chip.active {
  background: #ede1d0;
  border-color: #bc8a79;
  color: var(--brand-red-dark);
}
.sidebar-city-link {
  display: inline-block;
  font-size: 12px;
  color: var(--brand-red);
  text-decoration: none;
  padding-top: var(--sp-2);
  border-top: 1px solid var(--border-subtle);
}
.sidebar-city-link:hover {
  text-decoration: underline;
}

.institution-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
}
.institution-list li {
  border-bottom: 1px solid var(--border-subtle);
}
.institution-list li:last-child {
  border-bottom: 0;
}
.institution-list a {
  display: grid;
  gap: 2px;
  padding: var(--sp-2) 0;
  text-decoration: none;
}
.institution-list strong {
  font: 500 13px/1.4 var(--brand-serif);
  color: var(--ink-primary);
  transition: color var(--duration-fast) var(--ease-ui);
}
.institution-list small {
  font-size: 12px;
  line-height: 1.5;
  color: var(--ink-muted);
}
.institution-list a:hover strong {
  color: var(--brand-red);
}

.sidebar-cta {
  background: var(--brand-jade);
  border-color: #b7c6b3;
}
.sidebar-cta__eyebrow {
  margin: 0;
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--brand-deep-green);
}
.sidebar-cta h3 {
  margin: 0;
  font: 600 18px/1.35 var(--brand-serif);
  color: var(--ink-primary);
}
.sidebar-cta p {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-secondary);
}
.sidebar-cta__btn {
  width: 100%;
  min-height: 44px;
}
.sidebar-cta__btn :deep(.brand-button__label) {
  font-size: 20px;
  letter-spacing: 1px;
}

/* Reader dialog */
.reader-state {
  margin: 0;
  padding: var(--sp-6) 0;
  font-size: 14px;
  color: var(--ink-muted);
}
.reader-state--error {
  color: var(--state-danger);
}
.reader-article {
  display: grid;
  gap: var(--sp-4);
  color: var(--ink-primary);
}
.reader-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2) var(--sp-4);
  padding-bottom: var(--sp-3);
  border-bottom: 1px solid var(--border-subtle);
  font-size: 12px;
  color: var(--ink-muted);
}
.reader-cover {
  margin: 0;
  border: 1px solid var(--border-subtle);
  background: var(--surface-inset);
}
.reader-cover img {
  display: block;
  width: 100%;
  max-height: 280px;
  object-fit: cover;
}
.reader-cover figcaption {
  padding: var(--sp-2) var(--sp-3);
  font-size: 12px;
  color: var(--ink-muted);
  background: var(--surface-overlay);
  border-top: 1px solid var(--border-subtle);
}
.reader-summary {
  margin: 0;
  padding: var(--sp-3) var(--sp-4);
  background: var(--surface-inset);
  border-left: 2px solid var(--brand-red);
  font-size: 14px;
  line-height: 1.75;
  color: var(--ink-secondary);
}
.reader-content {
  font-size: 15px;
  line-height: 1.9;
  color: var(--ink-primary);
  overflow-wrap: anywhere;
}
.reader-content :deep(h2),
.reader-content :deep(h3) {
  font-family: var(--brand-serif);
  margin: var(--sp-6) 0 var(--sp-2);
  color: var(--ink-primary);
}
.reader-content :deep(p) {
  margin: 0 0 var(--sp-3);
}
.reader-content :deep(ul),
.reader-content :deep(ol) {
  margin: 0 0 var(--sp-3);
  padding-left: var(--sp-6);
}
.reader-sections {
  display: grid;
  gap: var(--sp-6);
}
.reader-section {
  display: grid;
  gap: var(--sp-3);
}
.reader-section h3 {
  margin: 0;
  font: 600 19px/1.4 var(--brand-serif);
  color: var(--ink-primary);
  padding-left: var(--sp-3);
  border-left: 3px solid var(--brand-red);
}
.reader-section p {
  margin: 0;
  font-size: 15px;
  line-height: 1.95;
  color: var(--ink-primary);
}
.reader-quote {
  margin: var(--sp-1) 0;
  padding: var(--sp-3) var(--sp-4);
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  border-left: 3px solid var(--brand-deep-green);
  font: 500 15px/1.8 var(--brand-serif);
  color: var(--brand-deep-green);
}
.reader-figure {
  margin: var(--sp-2) 0 0;
  border: 1px solid var(--border-subtle);
  background: var(--surface-overlay);
  overflow: hidden;
}
.reader-figure img {
  display: block;
  width: 100%;
  max-height: 360px;
  object-fit: cover;
}
.reader-figure figcaption {
  padding: var(--sp-2) var(--sp-3);
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--ink-muted);
  border-top: 1px solid var(--border-subtle);
}
.reader-related {
  padding-top: var(--sp-4);
  border-top: 1px solid var(--border-subtle);
  display: grid;
  gap: var(--sp-3);
}
.reader-related h4 {
  margin: 0;
  font: 600 15px/1.4 var(--brand-serif);
  color: var(--ink-primary);
}
.reader-related-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-3);
}
.reader-related-card {
  padding: 0;
  border: 1px solid var(--border-subtle);
  background: var(--surface-overlay);
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  display: grid;
  align-content: start;
  transition: border-color var(--duration-fast) var(--ease-ui);
}
.reader-related-card:hover {
  border-color: var(--brand-red);
}
.reader-related-card img {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 2;
  object-fit: cover;
}
.reader-related-card > div {
  padding: 8px 10px;
  display: grid;
  gap: 4px;
}
.reader-related-card span {
  font-size: 11px;
  color: var(--ink-muted);
}
.reader-related-card strong {
  font: 500 13px/1.45 var(--brand-serif);
  color: var(--ink-primary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
@media (max-width: 767px) {
  .reader-related-grid {
    grid-template-columns: 1fr;
  }
}
.reader-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-3);
  padding-top: var(--sp-3);
  border-top: 1px solid var(--border-subtle);
}
.reader-create-btn {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.reader-provenance {
  padding-top: var(--sp-3);
  border-top: 1px solid var(--border-subtle);
  display: grid;
  gap: var(--sp-2);
  font-size: 13px;
  color: var(--ink-muted);
}
.reader-provenance p {
  margin: 0;
}
.reader-provenance a {
  color: var(--brand-red);
  text-decoration: underline;
  width: fit-content;
}

@media (max-width: 1023px) {
  .news-layout {
    grid-template-columns: 1fr;
  }
  .news-sidebar {
    position: static;
  }
  .lead-story {
    grid-template-columns: 1fr;
  }
  .lead-story__media {
    border-left: 0;
    border-top: 1px solid var(--border-subtle);
    height: 220px;
  }
}
@media (max-width: 767px) {
  .news-page {
    padding-top: calc(var(--brand-nav-height) + var(--sp-6));
  }
  .news-search {
    width: 100%;
  }
  .news-search .ui-input {
    flex: 1;
    width: auto;
  }
  .lead-story__body {
    padding: var(--sp-4);
  }
  .ref-grid {
    grid-template-columns: 1fr;
  }
  .ref-card--featured {
    grid-template-columns: 1fr;
  }
  .ref-card--featured .ref-card__thumb {
    min-height: 184px;
    height: 184px;
  }
  .ref-card--featured .ref-card__body {
    padding: var(--sp-4);
  }
  .archive-item {
    grid-template-columns: 1fr;
    gap: var(--sp-2);
  }
  .feed-item {
    grid-template-columns: 1fr;
    gap: var(--sp-2);
  }
}
</style>
