<script setup>
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandButton from '@/components/BrandButton.vue'
import { ElAvatar } from 'element-plus'
import 'element-plus/es/components/avatar/style/css'
import { del, get, getToken, put } from '@/utils/api/request'

const route = useRoute()
const router = useRouter()
const creator = ref(null)
const page = ref(1)
const loading = ref(false)
const following = ref(false)
const error = ref('')
let requestNumber = 0

async function load(pageNum = 1) {
  const request = ++requestNumber
  loading.value = true
  error.value = ''
  const result = await get(`/creators/${encodeURIComponent(route.params.id)}`, { pageNum, pageSize: 12 })
  if (request !== requestNumber) return
  loading.value = false
  if (result.code !== 200) {
    error.value = result.message || '创作者资料加载失败'
    return
  }
  creator.value = result.data
  page.value = pageNum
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
  } else error.value = result.message || '关注操作失败'
}

watch(() => route.params.id, () => { creator.value = null; load() }, { immediate: true })
</script>

<template>
  <main class="creator-page">
    <div class="creator-container">
      <div class="creator-back">
        <router-link to="/gallery" class="ui-btn-text">← 返回图库</router-link>
      </div>
      <p v-if="loading" class="creator-state" role="status">正在加载创作者资料…</p>
      <div v-if="error" class="creator-state creator-state--error" role="status">
        <span>{{ error }}</span>
        <button type="button" class="ui-btn-secondary" @click="load(page)">重新加载</button>
      </div>
      <template v-if="creator">
        <header class="creator-header">
          <el-avatar class="creator-avatar" :src="creator.avatar" :size="72">{{ creator.nickname?.slice(0, 1) || '创' }}</el-avatar>
          <div class="creator-identity">
            <h1>{{ creator.nickname || '创作者' }}</h1>
            <p v-if="creator.bio" class="creator-bio">{{ creator.bio }}</p>
            <p class="creator-meta">{{ creator.followerCount }} 位关注者 · {{ creator.works?.total || 0 }} 件公开作品</p>
          </div>
          <BrandButton v-if="!creator.isSelf" class="follow-btn" :loading="following" @click="toggleFollow">
            {{ creator.isFollowing ? '取消关注' : '关注' }}
          </BrandButton>
        </header>

        <section class="works-section">
          <div class="section-heading">
            <h2>公开作品</h2>
            <span v-if="creator.works?.total" class="section-count">共 {{ creator.works.total }} 件</span>
          </div>
          <p v-if="!creator.works.total" class="creator-state">暂无公开作品。</p>
          <div v-else class="creator-works">
            <article v-for="work in creator.works.records" :key="work.id" class="work-entry">
              <a v-if="work.imageUrl" class="work-media" :href="work.imageUrl" target="_blank" rel="noopener noreferrer">
                <img v-media-guard :src="work.imageUrl" :alt="work.title" loading="lazy">
              </a>
              <div v-else class="work-media work-media--empty">
                <span>影像待补</span>
              </div>
              <div class="work-body">
                <h3>{{ work.title }} <span v-if="work.aiGenerated || work.prompt" class="ui-source-tag ui-source-tag--ai">AI 生成</span></h3>
                <p v-if="work.description">{{ work.description }}</p>
              </div>
            </article>
          </div>

          <nav v-if="creator.works.pages > 1" class="ui-pager" aria-label="作品分页">
            <button type="button" class="ui-btn-secondary" :disabled="page === 1 || loading" @click="load(page - 1)">上一页</button>
            <span class="ui-pager__info">第 {{ page }} / {{ creator.works.pages }} 页</span>
            <button type="button" class="ui-btn-secondary" :disabled="page === creator.works.pages || loading" @click="load(page + 1)">下一页</button>
          </nav>
        </section>
      </template>
    </div>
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
.creator-state--error {
  color: var(--state-danger);
}
.creator-header {
  display: flex;
  align-items: center;
  gap: var(--sp-6);
  flex-wrap: wrap;
  margin-bottom: var(--sp-12);
  padding: var(--sp-6);
  background: var(--brand-jade);
  border-top: 2px solid var(--brand-deep-green);
  border-bottom: 1px solid var(--border-subtle);
}
.creator-avatar {
  flex-shrink: 0;
  background: var(--surface-overlay);
  color: var(--brand-deep-green);
  font: 500 28px var(--brand-serif);
}
.creator-identity {
  flex: 1;
  min-width: 220px;
}
.creator-identity h1 {
  margin: 0 0 var(--sp-2);
  font: 500 clamp(26px, 3vw, 34px)/1.25 var(--brand-serif);
  color: var(--ink-primary);
}
.creator-bio {
  margin: 0 0 var(--sp-2);
  max-width: 640px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--ink-secondary);
}
.creator-meta {
  margin: 0;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--brand-deep-green);
}
.follow-btn {
  min-height: 44px;
  min-width: 124px;
}
.section-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-4);
  padding-bottom: var(--sp-3);
  margin-bottom: var(--sp-6);
  border-bottom: 1px solid var(--border-subtle);
}
.section-heading h2 {
  margin: 0;
  font: 400 30px/1.25 var(--brand-display);
  letter-spacing: .04em;
}
.section-count {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--ink-muted);
}
.creator-works {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-6);
}
.work-entry {
  min-width: 0;
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: var(--sp-4);
  transition: border-color var(--duration-fast) var(--ease-ui);
}
.work-entry:hover {
  border-bottom-color: var(--brand-gold);
}
.work-entry:hover h3 {
  color: var(--brand-red);
}
.work-media {
  display: grid;
  place-items: center;
  aspect-ratio: 3 / 2;
  background: var(--surface-inset);
  overflow: hidden;
  text-decoration: none;
}
.work-media:focus-visible {
  outline: 2px solid var(--brand-red);
  outline-offset: 2px;
}
.work-media img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.work-media--empty {
  color: var(--ink-muted);
  font: 400 13px var(--brand-serif);
}
.work-body {
  padding-top: var(--sp-3);
}
.work-body h3 {
  margin: 0 0 var(--sp-2);
  font: 600 18px/1.4 var(--brand-serif);
  color: var(--ink-primary);
  overflow-wrap: anywhere;
  transition: color var(--duration-fast) var(--ease-ui);
}
.work-body p {
  margin: 0;
  font-size: 13px;
  line-height: 1.75;
  color: var(--ink-muted);
  overflow-wrap: anywhere;
}

@media (max-width: 1023px) {
  .creator-works { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 767px) {
  .creator-page { padding-top: calc(var(--brand-nav-height) + var(--sp-6)); }
  .creator-header { padding: var(--sp-4); gap: var(--sp-4); margin-bottom: var(--sp-8); }
  .creator-works { grid-template-columns: 1fr; }
}
</style>
