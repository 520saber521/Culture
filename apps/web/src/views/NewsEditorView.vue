<template>
  <main class="editor-page">
    <div class="editor-container">
      <header class="editor-header">
        <div><RouterLink to="/admin?tab=content" class="ui-btn-text">← 管理后台</RouterLink><h1>文化动态编辑台</h1></div>
        <button v-if="canEdit" type="button" class="ui-btn-secondary" @click="createArticle">＋ 新建草稿</button>
      </header>
      <div class="editor-layout">
        <aside class="editor-sidebar" aria-label="文章目录">
          <div class="sidebar-head">
            <h2>文章列表</h2>
            <span class="sidebar-count">{{ articles.length }} 篇</span>
          </div>
          <p v-if="loading" class="editor-state" role="status">正在加载…</p>
          <p v-else-if="!articles.length" class="editor-state">暂无文章记录。</p>
          <ul v-else class="article-list">
            <li v-for="item in articles" :key="item.id">
              <button
                type="button"
                class="article-item"
                :class="{ active: item.id === selectedId }"
                :aria-current="item.id === selectedId ? 'true' : undefined"
                @click="openArticle(item.id)"
              >
                <span class="article-title">{{ item.title || '未命名草稿' }}</span>
                <span class="article-status" :data-status="item.status">{{ statusLabel[item.status] }}</span>
              </button>
            </li>
          </ul>
        </aside>

        <section v-if="selectedId" class="editor-sheet">
          <div class="field-group">
            <label for="news-title">标题</label>
            <input id="news-title" v-model.trim="title" class="ui-input" maxlength="200" :readonly="!editable" />
          </div>
          <div class="field-group">
            <label for="news-summary">摘要</label>
            <textarea id="news-summary" v-model.trim="summary" class="ui-textarea" maxlength="500" rows="3" :readonly="!editable" />
          </div>
          <div class="field-row">
            <div class="field-group">
              <label for="news-source">来源链接</label>
              <input id="news-source" v-model.trim="sourceUrl" class="ui-input" type="url" maxlength="2000" placeholder="https://" :readonly="!editable" />
            </div>
            <div class="field-group">
              <label for="news-license">授权说明</label>
              <input id="news-license" v-model.trim="licenseNote" class="ui-input" maxlength="500" :readonly="!editable" />
            </div>
          </div>

          <div class="field-group">
            <span class="body-label">正文</span>
            <div v-if="editor && editable" class="editor-toolbar" role="toolbar" aria-label="正文格式工具栏">
              <button type="button" :class="{ active: editor.isActive('bold') }" :aria-pressed="editor.isActive('bold')" @click="editor.chain().focus().toggleBold().run()">加粗</button>
              <button type="button" :class="{ active: editor.isActive('heading', { level: 2 }) }" :aria-pressed="editor.isActive('heading', { level: 2 })" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()">小标题</button>
              <button type="button" :class="{ active: editor.isActive('bulletList') }" :aria-pressed="editor.isActive('bulletList')" @click="editor.chain().focus().toggleBulletList().run()">列表</button>
            </div>
            <EditorContent :editor="editor" class="editor-content" :class="{ 'has-toolbar': editor && editable }" />
          </div>

          <p v-if="reviewMessage" class="review-note" role="status">审核意见：{{ reviewMessage }}</p>
          <div v-if="canDecide" class="field-group">
            <label for="news-review-note">审核意见</label>
            <textarea id="news-review-note" v-model.trim="reviewNote" class="ui-textarea" maxlength="500" rows="2" placeholder="退回修改时请填写具体意见" />
          </div>

          <div class="editor-actions">
            <span class="action-status" role="status">{{ message }}</span>
            <div class="action-buttons">
              <button v-if="status === 3 && canEdit && (role === 'admin' || submittedBy === viewerId)" type="button" class="ui-btn-secondary" :disabled="saving" @click="changeStatus(0)">撤回送审</button>
              <button v-if="canReview && status === 1" type="button" class="ui-btn-danger" :disabled="saving" @click="changeStatus(2)">下架</button>
              <button v-if="canDecide" type="button" class="ui-btn-danger" :disabled="saving || !reviewNote" @click="changeStatus(4)">退回修改</button>
              <button v-if="editable" type="button" class="ui-btn-secondary" :disabled="saving || !title" @click="changeStatus(3, true)">提交审核</button>
              <BrandButton v-if="editable" serif class="editor-primary-btn" :loading="saving" :disabled="!title" @click="save">
                {{ saving ? '保存中…' : '保存文章' }}
              </BrandButton>
              <BrandButton v-else-if="canDecide" serif class="editor-primary-btn" :loading="saving" @click="changeStatus(1)">
                {{ saving ? '处理中…' : '审核发布' }}
              </BrandButton>
            </div>
          </div>
        </section>

        <section v-else class="empty-sheet">
          <p role="status">{{ message || '请从左侧选择一篇文章，或新建草稿。' }}</p>
        </section>
      </div>
    </div>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import BrandButton from '@/components/BrandButton.vue'
import { get, post, put } from '@/utils/api/request'

const route = useRoute()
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
  if (canEdit.value || canReview.value) {
    const id = Number(route.query.id)
    if (Number.isSafeInteger(id) && id > 0) await openArticle(id)
  }
})
onBeforeUnmount(() => editor.value?.destroy())
</script>

<style scoped>
.editor-page {
  min-height: 100svh;
  background: var(--surface-paper-warm);
  color: var(--ink-primary);
  padding: calc(var(--brand-nav-height) + var(--sp-8)) var(--brand-gutter) var(--sp-12);
}
.editor-container {
  max-width: var(--container-std);
  margin: 0 auto;
}
.editor-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
  padding-bottom: var(--sp-6);
  margin-bottom: var(--sp-6);
  border-bottom: 1px solid var(--border-subtle);
}
.editor-header h1 {
  margin: 0;
  font: 500 clamp(28px, 3.2vw, 38px)/1.25 var(--brand-serif);
  letter-spacing: 1px;
}
.editor-layout {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: var(--sp-6);
  align-items: start;
}
.editor-sidebar,
.editor-sheet,
.empty-sheet {
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  padding: var(--sp-6);
}
.sidebar-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-2);
  padding-bottom: var(--sp-3);
  margin-bottom: var(--sp-3);
  border-bottom: 1px solid var(--border-subtle);
}
.sidebar-head h2 {
  margin: 0;
  font: 600 18px/1.4 var(--brand-serif);
}
.sidebar-count {
  font: 400 12px/1.4 var(--brand-sans);
  font-variant-numeric: tabular-nums;
  color: var(--ink-muted);
}
.editor-state {
  margin: 0;
  font-size: 13px;
  color: var(--ink-muted);
}
.article-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.article-list li + li {
  border-top: 1px solid var(--border-subtle);
}
.article-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--sp-1);
  width: 100%;
  min-height: 48px;
  padding: var(--sp-3) var(--sp-3);
  border: 0;
  border-left: 3px solid transparent;
  background: transparent;
  color: var(--ink-primary);
  text-align: left;
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-ui), border-color var(--duration-fast) var(--ease-ui);
}
.article-item:hover {
  background: var(--surface-inset);
}
.article-item.active {
  background: var(--surface-card);
  border-left-color: var(--brand-red);
}
.article-item:focus-visible {
  outline: 2px solid var(--brand-red);
  outline-offset: -2px;
}
.article-title {
  font-size: 14px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.article-status {
  font-size: 12px;
  color: var(--ink-muted);
}
.article-status[data-status="1"] { color: var(--state-success); }
.article-status[data-status="3"] { color: var(--state-warn); }
.article-status[data-status="4"] { color: var(--state-danger); }

.field-group {
  display: grid;
  gap: var(--sp-2);
  margin-bottom: var(--sp-4);
}
.field-group label,
.body-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-secondary);
}
.field-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-4);
}
.editor-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
  padding: var(--sp-2);
  background: var(--surface-inset);
  border: 1px solid var(--border-control);
  border-bottom: 0;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
}
.editor-toolbar button {
  min-height: 36px;
  padding: 0 var(--sp-3);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  color: var(--ink-primary);
  font-size: 13px;
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-ui), color var(--duration-fast) var(--ease-ui), border-color var(--duration-fast) var(--ease-ui);
}
.editor-toolbar button:hover {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.editor-toolbar button.active {
  background: var(--brand-red);
  border-color: var(--brand-red);
  color: #fff8e9;
}
.editor-toolbar button:focus-visible {
  outline: 2px solid var(--brand-red);
  outline-offset: 2px;
}
.editor-content {
  min-height: 300px;
  padding: var(--sp-4);
  background: var(--surface-card);
  border: 1px solid var(--border-control);
  border-radius: var(--radius-md);
  font-size: 14px;
  line-height: 1.75;
}
.editor-content.has-toolbar {
  border-radius: 0 0 var(--radius-md) var(--radius-md);
}
.editor-content:focus-within {
  border-color: var(--brand-red);
  box-shadow: 0 0 0 2px rgb(173 36 64 / 16%);
}
.editor-content :deep(.ProseMirror) {
  min-height: 268px;
  outline: none;
}
.review-note {
  margin: 0 0 var(--sp-4);
  padding: var(--sp-3) var(--sp-4);
  background: var(--surface-inset);
  border-left: 3px solid var(--state-warn);
  font-size: 13px;
  color: var(--ink-primary);
}
.editor-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--sp-4);
  margin-top: var(--sp-6);
  padding-top: var(--sp-4);
  border-top: 1px solid var(--border-subtle);
}
.action-status {
  font-size: 13px;
  color: var(--brand-red);
}
.action-buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-3);
}
.editor-primary-btn {
  min-height: 44px;
  min-width: 136px;
}
.empty-sheet {
  min-height: 240px;
  display: grid;
  place-items: center;
  color: var(--ink-muted);
  font-size: 14px;
}
.empty-sheet p { margin: 0; }

@media (max-width: 1023px) {
  .editor-layout { grid-template-columns: 1fr; }
  .field-row { grid-template-columns: 1fr; gap: 0; }
}
@media (max-width: 767px) {
  .editor-page { padding-top: calc(var(--brand-nav-height) + var(--sp-6)); }
  .editor-sidebar,
  .editor-sheet,
  .empty-sheet { padding: var(--sp-4); }
  .action-buttons { width: 100%; justify-content: flex-end; }
}
</style>
