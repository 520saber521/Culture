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
    <router-link to="/gallery">返回图库</router-link>
    <p v-if="loading" role="status">正在加载…</p>
    <p v-if="error" role="status">{{ error }}</p>
    <template v-if="creator">
      <header>
        <el-avatar :src="creator.avatar" :size="68">{{ creator.nickname?.slice(0, 1) || '创' }}</el-avatar>
        <div>
          <h1>{{ creator.nickname || '创作者' }}</h1>
          <p v-if="creator.bio">{{ creator.bio }}</p>
          <p>{{ creator.followerCount }} 位关注者</p>
        </div>
        <BrandButton v-if="!creator.isSelf" :loading="following" @click="toggleFollow">
          {{ creator.isFollowing ? '取消关注' : '关注' }}
        </BrandButton>
      </header>
      <h2>公开作品</h2>
      <p v-if="!creator.works.total">暂无公开作品。</p>
      <div v-else class="creator-works">
        <article v-for="work in creator.works.records" :key="work.id">
          <a v-if="work.imageUrl" :href="work.imageUrl" target="_blank" rel="noopener noreferrer">
            <img v-media-guard :src="work.imageUrl" :alt="work.title" loading="lazy">
          </a>
          <h3>{{ work.title }}</h3>
          <p v-if="work.description">{{ work.description }}</p>
        </article>
      </div>
      <nav v-if="creator.works.pages > 1" aria-label="作品分页">
        <button :disabled="page === 1 || loading" @click="load(page - 1)">上一页</button>
        <button :disabled="page === creator.works.pages || loading" @click="load(page + 1)">下一页</button>
      </nav>
    </template>
  </main>
</template>

<style scoped>
.creator-page { min-height: 100svh; max-width: 1180px; margin: auto; padding: calc(var(--brand-nav-height) + 28px) var(--brand-gutter) 48px; }
header { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; margin: 20px 0; padding: 24px; background: var(--brand-jade); }
header > div { flex: 1; }
h1, h2 { font-family: var(--brand-serif); }
.creator-page :deep(.brand-button__label) { font-family: var(--brand-serif); }
h1, h3 { margin: 0; }
a { color: var(--brand-red); }
.creator-works { display: grid; gap: 18px; grid-template-columns: repeat(auto-fit, minmax(min(225px, 100%), 1fr)); }
article { border: 1px solid var(--brand-line); padding: 12px; }
article img { width: 100%; height: 220px; object-fit: contain; background: var(--brand-paper); }
nav { display: flex; gap: 12px; margin-top: 20px; }
</style>
