<template>
  <main class="works-page">
    <header><h1>我的文化作品</h1><span>管理与发布你的原创江苏文化创作。</span></header>
    <section v-if="!loggedIn" class="notice"><h2>登录后开始收藏你的创作</h2><BrandButton @click="router.push('/login?redirect=/works')">前往登录</BrandButton></section>
    <template v-else>
      <section class="create">
        <div>
          <h2>上传作品</h2>
          <p>支持 JPG、PNG、WebP，单张不超过 5 MB。</p>
          <p class="ui-privacy-notice" role="note">公开发布的作品对所有访客可见，请勿上传包含个人私密信息、证件或未获授权的图片。</p>
        </div>
        <form @submit.prevent="saveWork">
          <label>作品名称<input v-model.trim="form.title" class="ui-input" maxlength="200" required placeholder="例如：云锦中的江南" /></label>
          <label>创作说明<textarea v-model.trim="form.description" class="ui-textarea" maxlength="1000" rows="3" placeholder="说说你使用的文化元素与创作想法" /></label>
          <label>作品图片<input ref="fileInput" class="ui-input file-input" type="file" accept="image/jpeg,image/png,image/webp" required @change="onFileChange" /></label>
          <img v-media-guard loading="lazy" v-if="preview" :src="preview" alt="作品预览" class="preview" />
          <div class="actions"><span role="status">{{ message }}</span><BrandButton type="submit" :loading="busy">{{ busy ? '正在保存…' : '发布作品' }}</BrandButton></div>
        </form>
      </section>
      <section class="gallery"><div class="gallery-heading"><h2>已保存的作品</h2><input v-model="search" class="ui-input" placeholder="搜索作品名称" aria-label="搜索作品名称" /></div>
        <p v-if="loading">正在加载作品…</p><p v-else-if="!filteredWorks.length">暂无作品，上传第一幅创作吧。</p>
        <div v-else class="work-grid"><article v-for="work in filteredWorks" :key="work.id" class="work-card"><img v-media-guard loading="lazy" :src="work.imageUrl" :alt="work.title" /><div><h3>{{ work.title }} <span v-if="work.aiGenerated || work.prompt" class="ui-source-tag ui-source-tag--ai">AI 生成</span></h3><p>{{ work.description }}</p></div></article></div>
      </section>
    </template>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import BrandButton from '@/components/BrandButton.vue'
import { useRouter } from 'vue-router'
import { del, get, getToken, post, upload } from '@/utils/api/request'

const router = useRouter()
const loggedIn = ref(Boolean(getToken()))
const loading = ref(false)
const busy = ref(false)
const message = ref('')
const works = ref([])
const search = ref('')
const form = reactive({ title: '', description: '' })
const file = ref(null)
const fileInput = ref(null)
const preview = ref('')
const filteredWorks = computed(() => works.value.filter((work) => work.title?.includes(search.value)))

function onFileChange(event) {
  if (preview.value) URL.revokeObjectURL(preview.value)
  file.value = event.target.files?.[0] || null
  preview.value = file.value ? URL.createObjectURL(file.value) : ''
}
async function loadWorks() {
  loading.value = true
  const result = await get('/works/my', { pageSize: 100 })
  works.value = result.code === 200 ? result.data.records || [] : []
  if (result.code !== 200) message.value = result.message || '作品加载失败'
  loading.value = false
}
async function saveWork() {
  if (busy.value || !file.value) return
  if (file.value.size > 5 * 1024 * 1024) { message.value = '图片不能超过 5 MB'; return }
  busy.value = true
  message.value = ''
  let uploadedPath = ''
  try {
    const image = await upload('/works/upload', file.value)
    if (image.code !== 200) throw new Error(image.message || '上传失败')
    uploadedPath = image.data.path
    const saved = await post('/works', { title: form.title, description: form.description, imagePath: uploadedPath, isPublic: true })
    if (saved.code !== 200) throw new Error(saved.message || '作品保存失败')
    uploadedPath = ''
    form.title = ''
    form.description = ''
    file.value = null
    if (fileInput.value) fileInput.value.value = ''
    if (preview.value) URL.revokeObjectURL(preview.value)
    preview.value = ''
    message.value = '作品已保存'
    await loadWorks()
  } catch (error) {
    if (uploadedPath) await del(`/works/upload?path=${encodeURIComponent(uploadedPath)}`).catch(() => {})
    message.value = error.message
  }
  finally { busy.value = false }
}
onMounted(() => { if (loggedIn.value) loadWorks() })
onBeforeUnmount(() => { if (preview.value) URL.revokeObjectURL(preview.value) })
</script>

<style scoped>
.works-page {
  min-height: 100svh;
  padding: calc(var(--brand-nav-height) + var(--sp-8)) max(var(--brand-gutter), calc((100% - var(--container-std)) / 2)) var(--sp-16);
  background: var(--surface-paper-warm) url('/paper-grain.svg');
  color: var(--ink-primary);
  font-family: var(--brand-sans);
}
header { border-bottom: 1px solid var(--border-subtle); padding-bottom: var(--sp-6); margin-bottom: var(--sp-8); }
h2, h3 { font-family: var(--brand-serif); font-weight: 500; }
h1 { font: 400 clamp(34px, 4.2vw, 52px)/1.18 var(--brand-display); letter-spacing: .04em; margin: 0 0 var(--sp-2); }
header > span, .work-card p, .create p { color: var(--ink-muted); font-size: 14px; line-height: 1.75; }
.notice, .create { background: var(--surface-overlay); border-block: 1px solid var(--border-subtle); }
.notice { padding: clamp(32px, 5vw, 64px) var(--sp-6); text-align: center; }
.notice h2 { margin: 0 0 var(--sp-6); font-size: 24px; }
.create { display: grid; grid-template-columns: minmax(220px, 1fr) minmax(0, 1.5fr); gap: var(--sp-12); padding: var(--sp-8); }
.create h2 { font-size: 24px; margin: 0 0 var(--sp-2); }
form, label { display: grid; min-width: 0; }
form { gap: var(--sp-4); }
label { gap: var(--sp-2); font-size: 13px; color: var(--ink-secondary); }
.file-input { padding-top: 8px; }
.preview { max-width: 100%; max-height: 240px; object-fit: contain; background: var(--surface-inset); border: 1px solid var(--border-subtle); }
.actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--sp-3); color: var(--brand-red); font-size: 13px; }
.brand-button { min-height: 44px; }
.gallery { margin-top: var(--sp-12); }
.gallery-heading { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-4); border-bottom: 1px solid var(--border-subtle); padding-bottom: var(--sp-3); }
.gallery-heading h2 { margin: 0; font-size: 24px; }
.gallery-heading input { max-width: 280px; }
.work-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-6); margin-top: var(--sp-6); }
.work-card { border-bottom: 1px solid var(--border-subtle); padding-bottom: var(--sp-4); overflow-wrap: anywhere; }
.work-card img { display: block; width: 100%; aspect-ratio: 3 / 2; object-fit: contain; background: var(--surface-inset); }
.work-card div { padding-top: var(--sp-3); }
.work-card h3 { margin: 0 0 var(--sp-2); font-size: 18px; line-height: 1.4; }
.work-card p { margin: 0; font-size: 13px; }
@media (max-width: 1023px) {
  .work-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 767px) {
  .works-page { padding-top: calc(var(--brand-nav-height) + var(--sp-6)); }
  .create { grid-template-columns: minmax(0, 1fr); padding: var(--sp-4); gap: var(--sp-4); }
  .work-grid { grid-template-columns: minmax(0, 1fr); }
  .gallery-heading { align-items: stretch; flex-direction: column; }
  .gallery-heading input { max-width: none; }
}
</style>
