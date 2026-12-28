<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElAvatar, ElDialog, ElMessage } from 'element-plus'
import 'element-plus/es/components/avatar/style/css'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/message/style/css'
import BrandButton from '@/components/BrandButton.vue'
import {
  buildInspirationPrompt,
  copyTextToClipboard,
  formatWorkDate,
  isAiGeneratedWork,
  normalizeWorkTags,
  workCategoryLabel,
  workTimestamp,
} from '@/data/workOptions'
import { del, get, getToken, put } from '@/utils/api/request'

const route = useRoute()
const router = useRouter()
const creator = ref(null)
const page = ref(1)
const loading = ref(false)
const following = ref(false)
const error = ref('')
const copiedLink = ref(false)

const selectedCategory = ref('')
const selectedTag = ref('')
const activeWork = ref(null)

let requestNumber = 0

const normalizedWorks = computed(() => {
  const records = creator.value?.works?.records || []
  return records
    .filter((work) => work.isPublic !== false && work.isPublic !== 0 && work.is_public !== 0)
    .map((work) => ({
      ...work,
      _aiGenerated: isAiGeneratedWork(work),
      _categoryLabel: workCategoryLabel(work.category),
      _tags: normalizeWorkTags(work.tags),
      _likes: Number(work.likeCount) || 0,
      _views: Number(work.viewCount) || 0,
      _dateLabel: formatWorkDate(workTimestamp(work)),
    }))
})

const totalLikes = computed(() => {
  if (typeof creator.value?.totalLikes === 'number') return creator.value.totalLikes
  return normalizedWorks.value.reduce((sum, item) => sum + item._likes, 0)
})

const categoryFilters = computed(() => {
  const counts = new Map()
  for (const work of normalizedWorks.value) {
    if (!work._categoryLabel) continue
    counts.set(work._categoryLabel, (counts.get(work._categoryLabel) || 0) + 1)
  }
  return [...counts.entries()].map(([label, count]) => ({ label, count }))
})

const tagFilters = computed(() => {
  const counts = new Map()
  for (const work of normalizedWorks.value) {
    for (const tag of work._tags) {
      counts.set(tag, (counts.get(tag) || 0) + 1)
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([tag, count]) => ({ tag, count }))
})

const filteredWorks = computed(() => normalizedWorks.value.filter((work) => {
  if (selectedCategory.value && work._categoryLabel !== selectedCategory.value) return false
  if (selectedTag.value && !work._tags.includes(selectedTag.value)) return false
  return true
}))

async function load(pageNum = 1) {
  const request = ++requestNumber
  loading.value = true
  error.value = ''
  const result = await get(`/creators/${encodeURIComponent(route.params.id)}`, { pageNum, pageSize: 24 })
  if (request !== requestNumber) return
  loading.value = false
  if (result.code !== 200) {
    error.value = result.message || '创作者资料加载失败'
    return
  }
  creator.value = result.data
  page.value = pageNum
  selectedCategory.value = ''
  selectedTag.value = ''
}

async function toggleFollow() {
  if (!getToken()) {
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  const current = creator.value
  if (!current || following.value) return
  following.value = true
  const path = `/creators/${current.id}/follow`
  const result = current.isFollowing ? await del(path) : await put(path, {})
  following.value = false
  if (creator.value?.id !== current.id) return
  if (result.code === 200) {
    creator.value.followerCount += result.data.isFollowing === current.isFollowing ? 0 : result.data.isFollowing ? 1 : -1
    creator.value.isFollowing = result.data.isFollowing
  } else {
    error.value = result.message || '关注操作失败'
  }
}

async function shareCreatorProfile() {
  if (!creator.value?.id) return
  const url = `${window.location.origin}/creators/${creator.value.id}`
  const ok = await copyTextToClipboard(url)
  if (ok) {
    copiedLink.value = true
    ElMessage.success('创作者主页链接已复制')
    setTimeout(() => { copiedLink.value = false }, 2200)
  } else {
    ElMessage.info(`请手动复制：${url}`)
  }
}

async function copyWorkLink(work) {
  const url = `${window.location.origin}/gallery?id=${work.id}`
  const ok = await copyTextToClipboard(url)
  if (ok) ElMessage.success('作品链接已复制')
  else ElMessage.info(`请手动复制：${url}`)
}

function inspireInStudio(work) {
  const prompt = buildInspirationPrompt(work)
  activeWork.value = null
  router.push({
    path: '/design',
    query: {
      prompt,
      item: work.atlasItemId || undefined,
    },
  })
}

function clearWorkFilters() {
  selectedCategory.value = ''
  selectedTag.value = ''
}

watch(() => route.params.id, () => {
  creator.value = null
  activeWork.value = null
  load()
}, { immediate: true })
</script>

<template>
  <main class="creator-page">
    <div class="creator-container">
      <div class="creator-back">
        <router-link to="/gallery" class="ui-btn-text">← 返回图库</router-link>
        <router-link v-if="creator?.isSelf" to="/profile" class="ui-btn-text">返回个人主页 ↗</router-link>
      </div>

      <p v-if="loading" class="creator-state" role="status">正在加载创作者资料…</p>
      <div v-if="error" class="creator-state creator-state--error" role="status">
        <span>{{ error }}</span>
        <button type="button" class="ui-btn-secondary" @click="load(page)">重新加载</button>
      </div>

      <template v-if="creator">
        <header class="creator-header">
          <div class="creator-profile-row">
            <el-avatar class="creator-avatar" :src="creator.avatar" :size="76">{{ creator.nickname?.slice(0, 1) || '创' }}</el-avatar>
            <div class="creator-identity">
              <h1>{{ creator.nickname || '创作者' }}</h1>
              <p v-if="creator.bio" class="creator-bio">{{ creator.bio }}</p>
              <p v-else class="creator-bio creator-bio--muted">在江苏文创记录传统工艺与城市风物。</p>
            </div>
            <div class="creator-actions">
              <button type="button" class="ui-btn-secondary share-btn" @click="shareCreatorProfile">
                {{ copiedLink ? '已复制主页链接' : '分享主页链接' }}
              </button>
              <BrandButton v-if="!creator.isSelf" class="follow-btn" :loading="following" @click="toggleFollow">
                {{ creator.isFollowing ? '取消关注' : '关注' }}
              </BrandButton>
              <router-link v-else to="/works" class="ui-btn-secondary">管理我的作品 ↗</router-link>
            </div>
          </div>

          <dl class="creator-stats" aria-label="创作者公开数据统计">
            <div class="stat-cell">
              <dt>关注者</dt>
              <dd>{{ creator.followerCount ?? 0 }}</dd>
            </div>
            <div class="stat-cell">
              <dt>公开作品</dt>
              <dd>{{ creator.works?.total ?? 0 }}</dd>
            </div>
            <div class="stat-cell">
              <dt>累计获赞</dt>
              <dd>{{ totalLikes }}</dd>
            </div>
          </dl>
        </header>

        <section class="works-section">
          <div class="section-heading">
            <h2>公开作品</h2>
            <span v-if="creator.works?.total" class="section-count">
              共 {{ creator.works.total }} 件<template v-if="selectedCategory || selectedTag"> · 当前筛选 {{ filteredWorks.length }} 件</template>
            </span>
          </div>

          <!-- Category & Tag Filters -->
          <div v-if="categoryFilters.length || tagFilters.length" class="creator-filters">
            <nav v-if="categoryFilters.length" class="filter-bar" aria-label="按分类筛选作品">
              <button
                type="button"
                class="filter-pill"
                :aria-pressed="selectedCategory === ''"
                @click="selectedCategory = ''"
              >全部分类 <span>{{ normalizedWorks.length }}</span></button>
              <button
                v-for="cat in categoryFilters"
                :key="cat.label"
                type="button"
                class="filter-pill"
                :aria-pressed="selectedCategory === cat.label"
                @click="selectedCategory = selectedCategory === cat.label ? '' : cat.label"
              >{{ cat.label }} <span>{{ cat.count }}</span></button>
            </nav>

            <div v-if="tagFilters.length" class="tag-bar" role="group" aria-label="按标签筛选作品">
              <span class="tag-bar__label">标签：</span>
              <button
                v-for="item in tagFilters"
                :key="item.tag"
                type="button"
                class="tag-chip"
                :aria-pressed="selectedTag === item.tag"
                @click="selectedTag = selectedTag === item.tag ? '' : item.tag"
              >#{{ item.tag }} <small>{{ item.count }}</small></button>
              <button v-if="selectedCategory || selectedTag" type="button" class="ui-btn-text clear-filter-btn" @click="clearWorkFilters">
                清除筛选
              </button>
            </div>
          </div>

          <p v-if="!creator.works?.total" class="creator-state">暂无公开作品。</p>
          <div v-else-if="!filteredWorks.length" class="creator-state">
            <span>当前分类或标签下暂无公开作品。</span>
            <button type="button" class="ui-btn-text" @click="clearWorkFilters">查看全部公开作品</button>
          </div>
          <div v-else class="creator-works">
            <article v-for="work in filteredWorks" :key="work.id" class="work-entry">
              <button type="button" class="work-card-trigger" @click="activeWork = work">
                <div v-if="work.imageUrl" class="work-media">
                  <img v-media-guard :src="work.imageUrl" :alt="work.title" loading="lazy" />
                </div>
                <div v-else class="work-media work-media--empty">
                  <span>影像待补</span>
                </div>
                <div class="work-body">
                  <div class="work-badges">
                    <span v-if="work._aiGenerated" class="ui-source-tag ui-source-tag--ai">AI 生成</span>
                    <span v-if="work._categoryLabel" class="cat-badge">{{ work._categoryLabel }}</span>
                    <span v-if="work.culturalElement" class="cat-badge">{{ work.culturalElement }}</span>
                  </div>
                  <h3>{{ work.title }}</h3>
                  <p v-if="work.description" class="work-desc">{{ work.description }}</p>
                  <div v-if="work._tags.length" class="work-tags">
                    <span v-for="tag in work._tags.slice(0, 3)" :key="tag" class="mini-tag">#{{ tag }}</span>
                  </div>
                  <div class="work-foot">
                    <span>赞 {{ work._likes }}<template v-if="work._dateLabel"> · {{ work._dateLabel }}</template></span>
                    <b>查看详情 ↗</b>
                  </div>
                </div>
              </button>
            </article>
          </div>

          <nav v-if="creator.works?.pages > 1" class="ui-pager" aria-label="作品分页">
            <button type="button" class="ui-btn-secondary" :disabled="page === 1 || loading" @click="load(page - 1)">上一页</button>
            <span class="ui-pager__info">第 {{ page }} / {{ creator.works.pages }} 页</span>
            <button type="button" class="ui-btn-secondary" :disabled="page === creator.works.pages || loading" @click="load(page + 1)">下一页</button>
          </nav>
        </section>
      </template>
    </div>

    <!-- In-Page Work Detail Modal -->
    <el-dialog
      :model-value="!!activeWork"
      @update:model-value="activeWork = null"
      :title="activeWork?.title || '作品详情'"
      width="min(880px, calc(100vw - 32px))"
      class="creator-work-dialog"
      destroy-on-close
    >
      <div v-if="activeWork" class="modal-layout">
        <div class="modal-media">
          <img v-media-guard v-if="activeWork.imageUrl" :src="activeWork.imageUrl" :alt="activeWork.title" />
          <div v-else class="work-media work-media--empty"><span>影像待补</span></div>
          <a
            v-if="activeWork.allowDownload && activeWork.imageUrl"
            :href="activeWork.imageUrl"
            :download="activeWork.title || 'jiangsu-work'"
            target="_blank"
            rel="noopener noreferrer"
            class="ui-btn-text download-link"
          >下载原图 ↗</a>
        </div>

        <div class="modal-info">
          <div class="work-badges">
            <span v-if="activeWork._aiGenerated" class="ui-source-tag ui-source-tag--ai">AI 生成</span>
            <span v-if="activeWork._categoryLabel" class="cat-badge">{{ activeWork._categoryLabel }}</span>
            <span v-if="activeWork.culturalElement" class="cat-badge">{{ activeWork.culturalElement }}</span>
            <span v-if="activeWork.style" class="cat-badge">{{ activeWork.style }}</span>
          </div>

          <p v-if="activeWork._aiGenerated" class="ui-privacy-notice ai-note" role="note">
            本作品由 AI 辅助生成并附生成标识，仅作文化创意展示，不作为历史实物依据。
          </p>

          <p class="modal-desc">{{ activeWork.description || '创作者暂未补充创作说明。' }}</p>

          <div v-if="activeWork._tags.length" class="work-tags">
            <span v-for="tag in activeWork._tags" :key="tag" class="mini-tag">#{{ tag }}</span>
          </div>

          <p class="modal-stats">
            <span>赞 {{ activeWork._likes }}</span>
            <span>浏览 {{ activeWork._views }}</span>
            <span v-if="activeWork._dateLabel">发布于 {{ activeWork._dateLabel }}</span>
          </p>

          <div class="modal-actions">
            <BrandButton aria-label="以此灵感去画室创作" @click="inspireInStudio(activeWork)">以此灵感创作</BrandButton>
            <div class="modal-sub-actions">
              <button type="button" class="ui-btn-secondary" @click="copyWorkLink(activeWork)">复制作品链接</button>
              <router-link :to="{ path: '/gallery', query: { id: String(activeWork.id) } }" class="ui-btn-secondary">在社区图库查看 ↗</router-link>
            </div>
          </div>
        </div>
      </div>
    </el-dialog>
  </main>
</template>

<style scoped>
.creator-page {
  min-height: 100svh;
  background: var(--surface-paper-cool);
  color: var(--ink-primary);
  padding: calc(var(--brand-nav-height) + var(--sp-8)) var(--brand-gutter) var(--sp-12);
}
.creator-container {
  max-width: var(--container-std);
  margin: 0 auto;
}
.creator-back {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--sp-4);
  margin-bottom: var(--sp-4);
}
.creator-state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-4);
  margin: var(--sp-6) 0;
  padding: var(--sp-6) 0;
  border-block: 1px solid var(--border-subtle);
  color: var(--ink-muted);
  font-size: 14px;
}
.creator-state--error { color: var(--state-danger); }

.creator-header {
  margin-bottom: var(--sp-12);
  background: var(--brand-jade);
  border: 1px solid var(--border-subtle);
  border-top: 2px solid var(--brand-deep-green);
}
.creator-profile-row {
  display: flex;
  align-items: center;
  gap: var(--sp-6);
  flex-wrap: wrap;
  padding: var(--sp-6);
}
.creator-avatar {
  flex-shrink: 0;
  background: var(--surface-overlay);
  color: var(--brand-deep-green);
  font: 500 28px var(--brand-serif);
  outline: 1px solid var(--border-subtle);
  outline-offset: 3px;
}
.creator-identity { flex: 1; min-width: 220px; }
.creator-identity h1 {
  margin: 0 0 var(--sp-2);
  font: 600 clamp(26px, 3vw, 34px)/1.25 var(--brand-serif);
  color: var(--ink-primary);
  overflow-wrap: anywhere;
}
.creator-bio {
  margin: 0;
  max-width: 640px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--ink-secondary);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.creator-bio--muted { color: var(--ink-muted); }
.creator-actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-3); }
.creator-actions a { text-decoration: none; }
.follow-btn { min-height: 44px; min-width: 124px; }

.creator-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
  background: var(--surface-overlay);
  border-top: 1px solid var(--border-subtle);
}
.stat-cell {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-2);
  padding: var(--sp-4) var(--sp-6);
  border-right: 1px solid var(--border-subtle);
}
.stat-cell:last-child { border-right: 0; }
.stat-cell dt { font-size: 12px; color: var(--ink-muted); }
.stat-cell dd {
  margin: 0;
  font: 600 22px/1.2 Georgia, var(--brand-serif);
  font-variant-numeric: tabular-nums;
  color: var(--ink-primary);
}

.section-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-4);
  padding-bottom: var(--sp-3);
  margin-bottom: var(--sp-4);
  border-bottom: 1px solid var(--border-subtle);
}
.section-heading h2 {
  margin: 0;
  font: 600 26px/1.3 var(--brand-serif);
  letter-spacing: 0.02em;
}
.section-count { font-size: 12px; font-variant-numeric: tabular-nums; color: var(--ink-muted); }

/* Filters */
.creator-filters { display: grid; gap: var(--sp-3); margin-bottom: var(--sp-6); }
.filter-bar { display: flex; flex-wrap: wrap; gap: var(--sp-2); }
.filter-pill {
  padding: 6px var(--sp-3);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-secondary);
  font-size: 13px;
  cursor: pointer;
}
.filter-pill span { font: 400 12px Georgia, serif; font-variant-numeric: tabular-nums; margin-left: var(--sp-1); color: var(--ink-muted); }
.filter-pill:hover { border-color: var(--brand-red); color: var(--brand-red); }
.filter-pill[aria-pressed='true'] {
  background: var(--brand-deep-green);
  border-color: var(--brand-deep-green);
  color: var(--surface-overlay);
}
.filter-pill[aria-pressed='true'] span { color: var(--brand-jade); }

.tag-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); }
.tag-bar__label { font-size: 12px; color: var(--ink-muted); }
.tag-chip {
  padding: 3px var(--sp-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-overlay);
  color: var(--ink-secondary);
  font-size: 12px;
  cursor: pointer;
}
.tag-chip small { color: var(--ink-muted); margin-left: 2px; font-variant-numeric: tabular-nums; }
.tag-chip:hover { border-color: var(--brand-red); color: var(--brand-red); }
.tag-chip[aria-pressed='true'] {
  border-color: var(--brand-red);
  background: color-mix(in srgb, var(--brand-red) 8%, var(--surface-overlay));
  color: var(--brand-red);
}
.clear-filter-btn { font-size: 12px; }

/* Works Grid */
.creator-works {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-6);
}
.work-entry {
  min-width: 0;
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  transition: border-color var(--duration-fast) var(--ease-ui);
}
.work-entry:hover { border-color: var(--brand-gold); }
.work-entry:hover h3 { color: var(--brand-red); }
.work-card-trigger {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  color: inherit;
  cursor: pointer;
}
.work-card-trigger:focus-visible { outline: 2px solid var(--brand-red); outline-offset: -2px; }
.work-media {
  display: grid;
  place-items: center;
  aspect-ratio: 3 / 2;
  width: 100%;
  padding: var(--sp-2);
  background: var(--surface-inset);
  overflow: hidden;
}
.work-media img { width: 100%; height: 100%; object-fit: contain; display: block; }
.work-media--empty { color: var(--ink-muted); font: 400 13px var(--brand-serif); }

.work-body { padding: var(--sp-4); display: flex; flex-direction: column; gap: var(--sp-2); flex: 1; width: 100%; }
.work-badges { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-1); }
.cat-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background: var(--surface-overlay);
  color: var(--brand-deep-green);
  font-size: 11px;
}
.work-body h3 {
  margin: 0;
  font: 600 18px/1.4 var(--brand-serif);
  color: var(--ink-primary);
  overflow-wrap: anywhere;
  transition: color var(--duration-fast) var(--ease-ui);
}
.work-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.work-tags { display: flex; flex-wrap: wrap; gap: var(--sp-1); }
.mini-tag {
  font-size: 11px;
  color: var(--ink-secondary);
  background: var(--surface-inset);
  padding: 2px 6px;
  border-radius: var(--radius-sm);
}
.work-foot {
  margin-top: auto;
  padding-top: var(--sp-3);
  border-top: 1px solid var(--border-subtle);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--sp-2);
  font-size: 12px;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}
.work-foot b { font-weight: 500; color: var(--brand-red); }

/* Detail Modal */
.modal-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(240px, 1fr);
  gap: var(--sp-6);
  align-items: start;
}
.modal-media { display: grid; gap: var(--sp-2); }
.modal-media img {
  width: 100%;
  max-height: 460px;
  object-fit: contain;
  background: var(--surface-inset);
  padding: var(--sp-2);
  display: block;
}
.download-link { justify-self: start; font-size: 13px; }
.modal-info { display: grid; gap: var(--sp-3); min-width: 0; }
.ai-note { margin: 0; font-size: 12px; }
.modal-desc { margin: 0; font-size: 14px; line-height: 1.8; color: var(--ink-secondary); white-space: pre-wrap; overflow-wrap: anywhere; }
.modal-stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-4);
  margin: 0;
  padding-top: var(--sp-3);
  border-top: 1px solid var(--border-subtle);
  font-size: 12px;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}
.modal-actions { display: grid; gap: var(--sp-3); padding-top: var(--sp-2); }
.modal-sub-actions { display: flex; flex-wrap: wrap; gap: var(--sp-2); }
.modal-sub-actions a { text-decoration: none; }

@media (max-width: 1023px) {
  .creator-works { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .modal-layout { grid-template-columns: 1fr; }
}
@media (max-width: 767px) {
  .creator-page { padding-top: calc(var(--brand-nav-height) + var(--sp-6)); }
  .creator-profile-row { padding: var(--sp-4); gap: var(--sp-4); }
  .creator-header { margin-bottom: var(--sp-8); }
  .creator-stats { grid-template-columns: 1fr; }
  .stat-cell { border-right: 0; border-bottom: 1px solid var(--border-subtle); padding: var(--sp-3) var(--sp-4); }
  .stat-cell:last-child { border-bottom: 0; }
  .creator-works { grid-template-columns: 1fr; }
}
</style>
