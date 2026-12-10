<template>
  <main class="works-page">
    <header><p>JIANGSU · CREATIVE ARCHIVE</p><h1>我的文化作品</h1><span>把一份灵感，留在江苏文化的长卷里。</span></header>
    <section v-if="!loggedIn" class="notice"><h2>登录后开始收藏你的创作</h2><BrandButton @click="router.push('/login?redirect=/works')">前往登录</BrandButton></section>
    <template v-else>
      <section class="create">
        <div><small>01 / 新建作品</small><h2>上传一幅作品</h2><p>支持 JPG、PNG、WebP，单张不超过 5 MB。作品将保存到你的账户。</p></div>
        <form @submit.prevent="saveWork">
          <label>作品名称<input v-model.trim="form.title" maxlength="200" required placeholder="例如：云锦中的江南" /></label>
          <label>创作说明<textarea v-model.trim="form.description" maxlength="1000" rows="3" placeholder="说说你使用的文化元素与创作想法" /></label>
          <label>作品图片<input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" required @change="onFileChange" /></label>
          <img v-media-guard loading="lazy" v-if="preview" :src="preview" alt="作品预览" class="preview" />
          <div class="actions"><span>{{ message }}</span><BrandButton type="submit" :loading="busy">{{ busy ? '正在保存…' : '发布作品' }}</BrandButton></div>
        </form>
      </section>
      <section class="gallery"><div class="gallery-heading"><h2>已保存的作品</h2><input v-model="search" placeholder="搜索作品名称" aria-label="搜索作品名称" /></div>
        <p v-if="loading">正在加载作品…</p><p v-else-if="!filteredWorks.length">暂无作品，上传第一幅创作吧。</p>
        <div v-else class="work-grid"><article v-for="work in filteredWorks" :key="work.id" class="work-card"><img v-media-guard loading="lazy" :src="work.imageUrl" :alt="work.title" /><div><h3>{{ work.title }}</h3><p>{{ work.description }}</p></div></article></div>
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
  if (!file.value) return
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
    if (uploadedPath) await del(`/works/upload?path=${encodeURIComponent(uploadedPath)}`)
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
  padding: calc(var(--brand-nav-height) + 32px) max(var(--brand-gutter), calc((100% - 1160px) / 2)) 90px;
  background: var(--brand-paper) url('/paper-grain.svg');
  color: var(--brand-ink);
  font-family: var(--brand-sans);
}
header { border-bottom: 1px solid var(--brand-line); padding-bottom: 32px; margin-bottom: 32px; }
header > p, small { color: var(--brand-deep-green); letter-spacing: 2px; font-size: 12px; }
h1, h2, h3 { font-family: var(--brand-serif); font-weight: 500; }
h1 { font-size: clamp(36px, 5vw, 64px); margin: 13px 0; }
header > span, .work-card p, .create p { color: var(--brand-muted); line-height: 1.7; }
.notice, .create { background: var(--brand-overlay); border-block: 1px solid var(--brand-line); }
.notice { padding: clamp(28px, 5vw, 60px) 20px; text-align: center; }
.create { display: grid; grid-template-columns: minmax(220px, 1fr) minmax(0, 1.5fr); gap: 48px; padding: 32px; }
.create h2 { font-size: 32px; }
form, label { display: grid; min-width: 0; }
form { gap: 18px; }
label { gap: 8px; font-size: 14px; }
input, textarea {
  font: inherit; width: 100%; box-sizing: border-box; min-width: 0; padding: 11px 13px;
  border: 1px solid var(--brand-line); border-radius: 3px; background: var(--brand-surface);
}
input:focus-visible, textarea:focus-visible { outline: 2px solid var(--brand-red); outline-offset: 1px; }
.preview { max-width: 100%; max-height: 240px; object-fit: contain; }
.actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; color: var(--brand-red); }
.brand-button { min-height: 46px; }
:deep(.brand-button__label) { font-family: var(--brand-serif); font-size: 19px; }
.gallery { margin-top: 56px; }
.gallery-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.gallery-heading input { max-width: 260px; }
.work-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; margin-top: 20px; }
.work-card { border-block: 1px solid var(--brand-line); overflow-wrap: anywhere; }
.work-card img { display: block; width: 100%; height: 210px; object-fit: contain; background: var(--brand-overlay); }
.work-card div { padding: 0 4px; }
@media (max-width: 760px) {
  .create { grid-template-columns: minmax(0, 1fr); padding: 20px; gap: 10px; }
  .work-grid { grid-template-columns: minmax(0, 1fr); }
  .gallery-heading { align-items: flex-start; flex-direction: column; }
}
</style>
