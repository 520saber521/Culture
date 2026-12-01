<template>
  <main class="editor-page">
    <header><p>EDITORIAL DESK · JIANGSU</p><h1>文化动态编辑台</h1></header>
    <div class="editor-layout">
      <aside><h2>选择文章</h2><button v-if="canEdit" @click="createArticle">＋ 新建草稿</button><p v-if="loading">正在加载…</p><button v-for="item in articles" :key="item.id" :class="{ active: item.id === selectedId }" @click="openArticle(item.id)">{{ item.title }} · {{ statusLabel[item.status] }}</button></aside>
      <section v-if="selectedId" class="editor-sheet">
        <label>标题<input v-model.trim="title" maxlength="200" :readonly="!editable" /></label>
        <label>摘要<textarea v-model.trim="summary" maxlength="500" rows="3" :readonly="!editable" /></label>
        <label>来源链接<input v-model.trim="sourceUrl" type="url" maxlength="2000" placeholder="https://" :readonly="!editable" /></label>
        <label>授权说明<input v-model.trim="licenseNote" maxlength="500" :readonly="!editable" /></label>
        <span class="body-label">正文</span>
        <div v-if="editor && editable" class="editor-toolbar">
          <button type="button" :class="{ active: editor.isActive('bold') }" @click="editor.chain().focus().toggleBold().run()">加粗</button>
          <button type="button" :class="{ active: editor.isActive('heading', { level: 2 }) }" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()">小标题</button>
          <button type="button" :class="{ active: editor.isActive('bulletList') }" @click="editor.chain().focus().toggleBulletList().run()">列表</button>
        </div>
        <EditorContent :editor="editor" class="editor-content" />
        <p v-if="reviewMessage">{{ reviewMessage }}</p>
        <label v-if="canDecide">审核意见<textarea v-model.trim="reviewNote" maxlength="500" rows="2" /></label>
        <div class="editor-actions">
          <span role="status">{{ message }}</span>
          <div>
            <button v-if="editable" :disabled="saving || !title" @click="save">保存文章</button>
            <button v-if="editable" :disabled="saving || !title" @click="changeStatus(3, true)">提交审核</button>
            <button v-if="status === 3 && canEdit && (role === 'admin' || submittedBy === viewerId)" :disabled="saving" @click="changeStatus(0)">撤回送审</button>
            <button v-if="canDecide" :disabled="saving || !reviewNote" @click="changeStatus(4)">退回修改</button>
            <button v-if="canDecide" :disabled="saving" @click="changeStatus(1)">审核发布</button>
            <button v-if="canReview && status === 1" :disabled="saving" @click="changeStatus(2)">下架</button>
          </div>
        </div>
      </section>
      <section v-else class="empty-sheet">{{ message || '选择一篇文章。' }}</section>
    </div>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import { get, post, put } from '@/utils/api/request'

const articles = ref([])
const selectedId = ref(null)
const status = ref(0)
const title = ref('')
const summary = ref('')
const sourceUrl = ref('')
const licenseNote = ref('')
const message = ref('')
const loading = ref(false)
const saving = ref(false)
const editor = ref(null)
const role = ref('')
const viewerId = ref(null)
const submittedBy = ref(null)
const updatedBy = ref(null)
const reviewMessage = ref('')
const reviewNote = ref('')
const statusLabel = ['草稿', '已发布', '已下架', '待审核', '退回修改']
const canEdit = computed(() => ['admin', 'editor'].includes(role.value))
const canReview = computed(() => ['admin', 'reviewer'].includes(role.value))
const editable = computed(() => canEdit.value && [0, 2, 4].includes(status.value))
const canDecide = computed(() => canReview.value && status.value === 3 && ![submittedBy.value, updatedBy.value].includes(viewerId.value))

async function openArticle(id) {
  message.value = ''
  const result = await get(`/admin/content/news/${id}`)
  if (result.code !== 200) { message.value = result.message || '文章读取失败'; return }
  selectedId.value = id
  status.value = result.data.status
  submittedBy.value = result.data.submittedBy
  updatedBy.value = result.data.updatedBy
  reviewMessage.value = result.data.reviewMessage || ''
  reviewNote.value = ''
  title.value = result.data.title || ''
  summary.value = result.data.summary || ''
  sourceUrl.value = result.data.sourceUrl || ''
  licenseNote.value = result.data.licenseNote || ''
  editor.value?.commands.setContent(result.data.content || '')
  editor.value?.setEditable(editable.value)
}
async function save() {
  saving.value = true
  const result = await put(`/admin/content/news/${selectedId.value}`, { title: title.value, summary: summary.value, content: editor.value?.getHTML() || '', sourceUrl: sourceUrl.value, licenseNote: licenseNote.value })
  message.value = result.code === 200 ? '已保存' : result.message || '保存失败'
  if (result.code === 200) {
    await openArticle(selectedId.value)
    await loadArticles()
    message.value = '已保存'
  }
  saving.value = false
}
async function createArticle() {
  const result = await post('/admin/content/news', { title: '未命名草稿', summary: '', content: '' })
  if (result.code !== 200) { message.value = result.message || '创建失败'; return }
  await loadArticles()
  await openArticle(result.data)
}
async function changeStatus(nextStatus, saveFirst = false) {
  saving.value = true
  const saved = saveFirst ? await put(`/admin/content/news/${selectedId.value}`, { title: title.value, summary: summary.value, content: editor.value?.getHTML() || '', sourceUrl: sourceUrl.value, licenseNote: licenseNote.value }) : { code: 200 }
  const result = saved.code === 200 ? await post(`/admin/content/news/${selectedId.value}/status`, { status: nextStatus, note: reviewNote.value }) : saved
  if (result.code === 200) { await openArticle(selectedId.value); await loadArticles() }
  message.value = result.code === 200 ? '状态已更新' : result.message || '操作失败'
  saving.value = false
}
async function loadArticles() {
  loading.value = true
  const result = await get('/admin/content/news', { pageSize: 100 })
  articles.value = result.code === 200 ? result.data.records || [] : []
  if (result.code !== 200) message.value = result.message || '新闻加载失败'
  loading.value = false
}
onMounted(async () => {
  editor.value = new Editor({ extensions: [StarterKit], content: '' })
  const result = await get('/auth/info')
  role.value = result.data?.role || ''
  viewerId.value = result.data?.id
  await loadArticles()
})
onBeforeUnmount(() => editor.value?.destroy())
</script>

<style scoped>
.editor-page { min-height:100vh; background:#f6f3ec; color:#303c35; padding:100px max(20px,calc((100vw - 1180px)/2)); }
header { border-bottom:1px solid #b7a785; padding-bottom:25px; margin-bottom:30px; } header p { letter-spacing:3px; color:#a4794a; font-size:12px; } h1,h2 { font-family:Georgia,'Noto Serif SC',serif; font-weight:500; } h1 { font-size:48px; margin:10px 0; } header span { color:#747a71; }
.editor-layout { display:grid; grid-template-columns:280px 1fr; gap:25px; } aside,.editor-sheet,.empty-sheet { background:#fffef9; border:1px solid #e6ddcc; border-radius:14px; padding:25px; }
aside button { display:block; width:100%; padding:12px; margin:7px 0; text-align:left; background:none; color:#445047; border:0; border-radius:7px; cursor:pointer; } aside button.active,aside button:hover { background:#eee7d7; }
label { display:grid; gap:8px; margin-bottom:20px; font-size:13px; } input,textarea { padding:12px; font:inherit; border:1px solid #d9d0bd; border-radius:7px; }.body-label { font-size:13px; }
.editor-toolbar { display:flex; gap:8px; margin-top:10px; padding:8px; border:1px solid #d9d0bd; border-bottom:0; border-radius:7px 7px 0 0; }.editor-toolbar button { border:0; background:#f1ece1; padding:7px 12px; border-radius:5px; cursor:pointer; }.editor-toolbar button.active { background:#6d2d3a; color:white; }
.editor-content { min-height:300px; padding:16px; border:1px solid #d9d0bd; border-radius:0 0 7px 7px; line-height:1.8; }.editor-content :deep(.ProseMirror) { min-height:280px; outline:none; }
.editor-actions { display:flex; justify-content:space-between; align-items:center; margin-top:22px; color:#8c423e; }.editor-actions button { border:0; border-radius:999px; background:#7e313c; color:white; padding:11px 25px; cursor:pointer; }.editor-actions button:disabled { opacity:.5; }
@media(max-width:760px) { .editor-layout { grid-template-columns:1fr; } h1 { font-size:34px; } }
</style>
