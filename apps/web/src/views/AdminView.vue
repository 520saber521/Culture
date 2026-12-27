<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElDialog, ElMessage, ElMessageBox } from 'element-plus'
import BrandButton from '@/components/BrandButton.vue'
import { get, post, put } from '@/utils/api/request'
import { roles, types, sections, states, actions, fieldsFor, formValues, changes, sectionsFor, logLabel } from '@/data/admin'

const route = useRoute(), router = useRouter()
const me = ref(null), checking = ref(true), denied = ref('')
const tabs = computed(() => sectionsFor(me.value?.role))
const tab = computed(() => tabs.value.includes(route.query.tab) ? route.query.tab : tabs.value[0])
const type = ref('news'), status = ref(''), username = ref(''), filterName = ref('')
const page = ref(1), data = ref(null), loading = ref(false), problem = ref('')
const rows = computed(() => data.value?.records || [])
const canEdit = computed(() => ['editor','admin'].includes(me.value?.role))
const canReview = computed(() => ['reviewer','admin'].includes(me.value?.role))
const metrics = { profiles: '注册账号', user_works: '作品', comments: '评论', news: '文化动态', heritage: '非遗技艺', traditional_arts: '传统艺术', celebrities: '历史人物', city_features: '城市资料' }
const ratios = [
  ['搜索有结果', 'searchWithResults', 'searchRequests'], ['作品保存成功', 'workSaveSucceeded', 'workSaveAttempts'],
]
const labels = { ...types, work: '作品', comment: '评论', profile: '账号' }
const details = ref(false), selected = ref({}), draft = ref({}), note = ref(''), newRole = ref('')
const target = ref(null), fetching = ref(false), saving = ref(false), dialogError = ref('')
const fields = computed(() => fieldsFor(type.value))
const editable = computed(() => canEdit.value && [0,2,4].includes(selected.value.status))
const independent = computed(() => ![selected.value.submittedBy, selected.value.updatedBy].includes(me.value.id))
const contentPath = computed(() => '/admin/content/' + type.value)
let sequence = 0, inspection = 0

function date(value) {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—'
}
async function check() {
  checking.value = true
  const res = await get('/auth/info')
  me.value = res.code === 200 ? res.data : null
  denied.value = res.code === 200 ? '当前账号没有管理权限' : res.message || '账号信息读取失败'
  checking.value = false
}
function navigate(key) {
  router.push({ path: '/admin', query: { tab: key } })
}
async function load(n = 1) {
  const requestId = ++sequence
  if (!tab.value) return
  loading.value = true
  data.value = null
  problem.value = ''
  page.value = n
  const params = { pageNum: n, pageSize: 12 }
  if (tab.value === 'content' && status.value !== '') params.status = status.value
  if (tab.value === 'users') params.username = filterName.value
  const res = await get(tab.value === 'content' ? contentPath.value : '/admin/' + tab.value, params)
  if (requestId !== sequence) return
  loading.value = false
  if (res.code !== 200) { problem.value = res.message || '暂时无法读取，请重试'; return }
  if (n > 1 && n > res.data.pages) return load(Math.max(1, res.data.pages))
  data.value = res.data
}
watch([tab,type,status], () => { details.value = false; load() })
onMounted(check)

async function inspect(row = { status: 0 }) {
  const ticket = ++inspection
  selected.value = row
  newRole.value = row.role
  note.value = ''
  target.value = null
  dialogError.value = ''
  draft.value = formValues(fields.value, row)
  details.value = true
  fetching.value = false
  if (tab.value !== 'reports') return
  fetching.value = true
  const res = await get('/admin/reports/' + row.id + '/target')
  if (ticket !== inspection) return
  fetching.value = false
  if (res.code === 200) target.value = res.data
  else dialogError.value = res.message || '未能读取被举报的内容'
}
async function perform(task, question) {
  if (saving.value) return
  const ticket = inspection
  saving.value = true
  dialogError.value = ''
  try {
    if (question) {
      const ok = await ElMessageBox.confirm(question, '确认操作', { confirmButtonText: '确认', cancelButtonText: '取消' }).catch(() => false)
      if (!ok || !details.value || ticket !== inspection) return
    }
    const res = await task()
    if (res.code !== 200) throw new Error(res.message || '未能完成操作，请重试')
    details.value = false
    ElMessage.success(res.message || '操作成功')
    await load(page.value)
  } catch (e) { dialogError.value = e.message }
  finally { saving.value = false }
}
function save() {
  perform(() => {
    const values = changes(fields.value, selected.value, draft.value)
    if (!Object.keys(values).length) throw new Error('还没有修改内容')
    return selected.value.id ? put(contentPath.value + '/' + selected.value.id, values) : post(contentPath.value, values)
  })
}
function changeStatus(next) {
  if (next === 4 && !note.value.trim()) { dialogError.value = '请填写退回原因'; return }
  const row = selected.value
  if (next === 3) {
    const original = formValues(fields.value, row)
    if (fields.value.some(({ key }) => original[key] !== draft.value[key])) {
      dialogError.value = '请先保存已修改的草稿，再提交审核'
      return
    }
  }
  perform(() => post(contentPath.value + '/' + row.id + '/status', { status: next, note: note.value.trim() }),
    '确认对《' + (row.name || row.title) + '》执行“' + actions[next] + '”？')
}
function moderate(action) {
  perform(() => post('/admin/reports/' + selected.value.id + '/review', { action }),
    action === 'hide' ? '确认隐藏该内容？处理后将停止公开展示。' : '确认驳回这条举报？')
}
function updateRole() {
  const row = selected.value
  perform(() => put('/admin/users/' + row.id + '/role', { role: newRole.value, expectedRole: row.role }),
    '将 ' + row.username + ' 从' + roles[row.role] + '调整为' + roles[newRole.value] + '？')
}
</script>

<template>
  <main class="admin-page">
    <div class="desk">
      <header class="mast">
        <h1>管理后台</h1>
        <span v-if="tabs.length">{{ me.nickname || me.username }}　/　{{ roles[me.role] }}</span>
        <RouterLink to="/profile">返回个人中心 ↗</RouterLink>
      </header>
      <p v-if="checking" role="status">正在核对账号…</p>
      <p v-else-if="!tabs.length" class="empty" role="alert">{{ denied }}　<button class="ui-btn-text" @click="check">重新检查</button></p>
      <template v-else>
        <nav aria-label="管理栏目">
          <button v-for="key in tabs" :key="key" :aria-current="key === tab ? 'page' : undefined" @click="navigate(key)">{{ sections[key] }}</button>
        </nav>
        <div class="tools">
          <template v-if="tab === 'content'">
            <select v-model="type" aria-label="内容类型"><option v-for="(title,key) in types" :key="key" :value="key">{{ title }}</option></select>
            <select v-model="status" aria-label="发布状态"><option value="">全部状态</option><option v-for="(name,i) in states" :key="i" :value="i">{{ name }}</option></select>
            <RouterLink v-if="type === 'news'" to="/admin/news" class="ui-btn-text">文化动态编辑台 ↗</RouterLink>
            <BrandButton v-else-if="canEdit" serif @click="inspect()">新建草稿</BrandButton>
          </template>
          <form v-else-if="tab === 'users'" @submit.prevent="filterName = username.trim(); load()">
            <input v-model="username" aria-label="用户名" type="search" placeholder="完整用户名" maxlength="50">
            <button class="ui-btn-secondary">查找</button>
            <button v-if="filterName" type="button" class="ui-btn-text" @click="username = filterName = ''; load()">清空</button>
          </form>
          <h2 v-else>{{ tab === 'metrics' ? '平台总量' : tab === 'reports' ? '待处理举报' : '最近操作' }}</h2>
          <span class="total" v-if="data?.total != null">共 {{ data.total }} 条</span>
          <button class="ui-btn-text refresh" :disabled="loading" @click="load(page)">刷新 ↻</button>
        </div>
        <p v-if="loading" class="empty" role="status">正在读取…</p>
        <p v-else-if="problem" role="alert" class="empty">{{ problem }}　<button class="ui-btn-text" @click="load(page)">重试</button></p>
        <template v-else-if="data">
          <template v-if="tab === 'metrics'">
            <dl class="figures"><div v-for="(label,key) in metrics" :key="key"><dt>{{ label }}</dt><dd>{{ data.counts[key] ?? '—' }}</dd></div></dl>
            <h2>近七日表现</h2>
            <div class="ratios">
              <div v-for="[title,success,total] in ratios" :key="total">
                <span>{{ title }}</span>
                <strong>{{ data.last7Days[total] ? (100 * data.last7Days[success] / data.last7Days[total]).toFixed(1) + '%' : '暂无数据' }}</strong>
                <progress :value="data.last7Days[success]" :max="data.last7Days[total] || 1" :aria-label="title"></progress>
                {{ data.last7Days[success] }} / {{ data.last7Days[total] }} 次
              </div>
            </div>
            <template v-if="data.last7Days.aiGenerations != null">
              <h2>近七日 AI 画室调用与成本估算</h2>
              <dl class="figures">
                <div><dt>创作成功</dt><dd>{{ data.last7Days.aiGenerations }}</dd></div>
                <div><dt>模型出图</dt><dd>{{ data.last7Days.aiRenderCalls }}</dd></div>
                <div><dt>规划/自检 Tokens</dt><dd>{{ data.last7Days.aiTotalTokens }}</dd></div>
                <div><dt>估算成本（元）</dt><dd>¥{{ Number(data.last7Days.aiEstimatedCostCny || 0).toFixed(4) }}</dd></div>
              </dl>
            </template>
            <template v-if="data.last7Days.imageReviewed != null">
              <h2>近七日 AI 画面自检通过率</h2>
              <div class="ratios">
                <div>
                  <span>首版自检通过</span>
                  <strong>{{ data.last7Days.imageReviewed ? (100 * data.last7Days.imageReviewPassed / data.last7Days.imageReviewed).toFixed(1) + '%' : '暂无数据' }}</strong>
                  <progress :value="data.last7Days.imageReviewPassed" :max="data.last7Days.imageReviewed || 1" aria-label="首版自检通过"></progress>
                  {{ data.last7Days.imageReviewPassed }} / {{ data.last7Days.imageReviewed }} 次
                </div>
                <div>
                  <span>最终通过（含重绘复审）</span>
                  <strong>{{ data.last7Days.imageReviewed ? (100 * (data.last7Days.imageReviewPassed + (data.last7Days.imageRecheckPassed || 0)) / data.last7Days.imageReviewed).toFixed(1) + '%' : '暂无数据' }}</strong>
                  <progress :value="data.last7Days.imageReviewPassed + (data.last7Days.imageRecheckPassed || 0)" :max="data.last7Days.imageReviewed || 1" aria-label="最终自检通过"></progress>
                  {{ data.last7Days.imageReviewPassed + (data.last7Days.imageRecheckPassed || 0) }} / {{ data.last7Days.imageReviewed }} 次（重绘 {{ data.last7Days.imageRevised || 0 }} 次，复审通过 {{ data.last7Days.imageRecheckPassed || 0 }} 次）
                </div>
              </div>
              <div v-if="data.last7Days.imageReviewByElement?.length" class="review-elements">
                <h3>按文化条目统计</h3>
                <ul>
                  <li v-for="item in data.last7Days.imageReviewByElement" :key="item.id">
                    <span>{{ item.name }}</span>
                    <progress :value="item.passed" :max="item.reviewed || 1" :aria-label="item.name + '自检通过率'"></progress>
                    <strong>{{ item.reviewed ? (100 * item.passed / item.reviewed).toFixed(1) + '%' : '—' }}</strong>
                    <small>{{ item.passed }} / {{ item.reviewed }} 次</small>
                  </li>
                </ul>
              </div>
            </template>
          </template>
          <p v-else-if="!rows.length" class="empty">暂无{{ tab === 'reports' ? '待处理举报' : '符合条件的记录' }}</p>
          <template v-else>
            <ul class="register">
              <li v-for="row in rows" :key="row.id">
                <template v-if="tab === 'content'">
                  <strong>{{ row.name || row.title }}</strong>
                  <span :class="{ accent: row.status === 3 }">{{ states[row.status] }}</span>
                  <time>{{ date(row.updateTime || row.createTime) }}</time>
                  <button class="ui-btn-text" @click="inspect(row)">查看详情 ↗</button>
                </template>
                <template v-else-if="tab === 'reports'">
                  <strong>{{ row.reason }}</strong>
                  <span>{{ labels[row.targetType] }} #{{ row.targetId }}</span>
                  <time>{{ date(row.createTime) }}</time>
                  <button class="ui-btn-text" @click="inspect(row)">处理举报 ↗</button>
                </template>
                <template v-else-if="tab === 'users'">
                  <strong>{{ row.username }}</strong><span>{{ roles[row.role] }}</span><span>{{ row.nickname }}</span>
                  <button v-if="row.role !== 'admin' && row.status === 1 && row.id !== me.id" class="ui-btn-text" @click="inspect(row)">调整角色 ↗</button>
                  <span v-else>{{ row.status === 1 ? '仅查看' : '已禁用' }}</span>
                </template>
                <template v-else>
                  <strong>{{ logLabel(row) }}</strong><span>{{ labels[row.targetType] || row.targetType }} #{{ row.targetId }}</span>
                  <time>{{ date(row.createTime) }}</time><span>操作人 #{{ row.operatorId ?? '—' }}</span>
                </template>
              </li>
            </ul>
            <div v-if="data.pages > 1" class="pages">
              <button class="ui-btn-secondary" :disabled="page === 1" @click="load(page-1)">上一页</button>
              {{ page }} / {{ data.pages }}
              <button class="ui-btn-secondary" :disabled="page === data.pages" @click="load(page+1)">下一页</button>
            </div>
          </template>
        </template>
      </template>
    </div>
    <ElDialog v-model="details" class="admin-dialog" width="min(720px,94vw)" top="6vh" destroy-on-close
      :close-on-click-modal="false" :close-on-press-escape="!saving" :show-close="!saving"
      :title="tab === 'content' ? types[type] + ' · ' + states[selected.status] : sections[tab]">
      <template v-if="tab === 'content'">
        <p v-if="selected.reviewMessage" class="notice">审核意见　{{ selected.reviewMessage }}</p>
        <RouterLink v-if="type === 'news'" class="ui-btn-text" :to="{ path: '/admin/news', query: { id: selected.id } }">在文化动态编辑台打开 ↗</RouterLink>
        <form id="admin-details" class="editor-grid" @submit.prevent="save">
          <template v-for="field in fields" :key="field.key">
            <label v-if="(editable && type !== 'news') || draft[field.key] !== ''" :class="{ wide: field.large }">
              {{ field.label }}{{ field.list ? '（每行一项）' : '' }}{{ field.required ? ' *' : '' }}
              <select v-if="field.key === 'featureType'" v-model="draft.featureType" required :disabled="!editable || saving">
                <option value="">请选择</option><option value="attraction">景点</option><option value="food">美食</option><option value="activity">活动</option>
              </select>
              <textarea v-else-if="field.large" v-model="draft[field.key]" :rows="field.key === 'content' ? 7 : 3" :readonly="!editable || type === 'news' || saving"></textarea>
              <input v-else v-model="draft[field.key]" :type="field.number ? 'number' : field.key === 'sourceUrl' ? 'url' : 'text'" :required="field.required" :readonly="!editable || type === 'news' || saving">
            </label>
          </template>
        </form>
        <template v-if="selected.status === 3 && canReview">
          <label v-if="independent">审核意见<textarea v-model="note" maxlength="500" placeholder="退回时必填"></textarea></label>
          <p v-else>此稿由你编辑或送审，需由另一位审核人处理。</p>
        </template>
      </template>
      <template v-else-if="tab === 'users'">
        <p>{{ selected.username }}　当前为{{ roles[selected.role] }}</p>
        <label>新角色<select v-model="newRole" :disabled="saving"><option v-for="key in ['user','editor','reviewer']" :key="key" :value="key">{{ roles[key] }}</option></select></label>
      </template>
      <template v-else-if="tab === 'reports'">
        <p class="notice">举报原因　{{ selected.reason }}</p>
        <p v-if="fetching">正在读取原内容…</p>
        <template v-else-if="target">
          <h3>{{ target.title || '被举报的评论' }}</h3><p>{{ target.content || target.description }}</p>
          <img v-if="target.imageUrl" v-media-guard :src="target.imageUrl" :alt="target.title">
        </template>
        <p v-else-if="!dialogError">原内容已不可见，可驳回举报并结束处理。</p>
      </template>
      <template #footer>
        <p class="warning" v-if="dialogError" role="alert">{{ dialogError }}</p>
        <div class="actions">
          <button class="ui-btn-text" :disabled="saving" @click="details = false">关闭</button>
          <template v-if="tab === 'content'">
            <BrandButton v-if="editable && type !== 'news'" type="submit" form="admin-details" serif :disabled="saving">保存草稿</BrandButton>
            <button v-if="editable && selected.id" class="ui-btn-secondary" :disabled="saving" @click="changeStatus(3)">提交审核</button>
            <button v-if="selected.status === 3 && canEdit && (me.role === 'admin' || selected.submittedBy === me.id)" class="ui-btn-secondary" :disabled="saving" @click="changeStatus(0)">撤回送审</button>
            <template v-if="selected.status === 3 && canReview && independent">
              <button class="ui-btn-secondary" :disabled="saving" @click="changeStatus(4)">退回修改</button>
              <BrandButton serif :disabled="saving" @click="changeStatus(1)">审核发布</BrandButton>
            </template>
            <button v-if="selected.status === 1 && canReview" class="ui-btn-secondary" :disabled="saving" @click="changeStatus(2)">下架</button>
          </template>
          <BrandButton v-if="tab === 'users'" serif :disabled="saving || newRole === selected.role" @click="updateRole">保存角色</BrandButton>
          <template v-if="tab === 'reports' && !fetching">
            <button class="ui-btn-secondary" :disabled="saving || (!target && !!dialogError)" @click="moderate('dismiss')">驳回举报</button>
            <BrandButton v-if="target" serif :disabled="saving" @click="moderate('hide')">隐藏内容</BrandButton>
          </template>
        </div>
      </template>
    </ElDialog>
  </main>
</template>

<style src="@/styles/admin.css"></style>
