export const roles = { user: '普通用户', editor: '编辑', reviewer: '审核员', admin: '管理员' }
export const types = { news: '文化动态', heritage: '非遗技艺', arts: '传统艺术', celebrities: '历史人物', cityFeatures: '城市资料', cities: '城市', categories: '分类' }
export const states = ['草稿', '已发布', '已下架', '待审核', '已退回']
export const actions = ['撤回送审', '审核发布', '下架', '提交审核', '退回修改']
export const sections = {
  metrics: '运营概览', content: '内容管理', reports: '举报审核', users: '用户权限', 'operation-logs': '操作日志',
}
const permissions = {
  editor: ['content'], reviewer: ['content', 'reports'], admin: Object.keys(sections),
}
export function sectionsFor(role) {
  return Object.hasOwn(permissions, role) ? permissions[role] : []
}

const fields = {
  news: 'title summary source category coverImage content',
  heritage: 'name city category level coverImage description history features tags content',
  arts: 'name city category artForm levelLabel coverImage description history features representatives content',
  celebrities: 'name city dynasty title field avatar birthYear deathYear description achievements works content',
  cityFeatures: 'name city featureType imageUrl description highlights level tips crowd season history taste restaurant',
  cities: 'name code sortOrder description coverImage',
  categories: 'name code type sortOrder description',
}
const labels = {
  name: '名称', title: '标题', city: '城市', category: '类别', artForm: '艺术形式', levelLabel: '级别',
  coverImage: '封面地址', description: '简介', content: '正文（HTML）', summary: '摘要', source: '来源名称',
  history: '历史', features: '特色', representatives: '代表人物', level: '等级', tags: '标签',
  dynasty: '朝代', field: '领域', avatar: '头像地址', birthYear: '出生年份', deathYear: '逝世年份',
  achievements: '成就', works: '作品', featureType: '资料类型', imageUrl: '图片地址', highlights: '亮点',
  tips: '提示', crowd: '适宜人群', season: '时节', taste: '口味', restaurant: '餐厅',
  code: '编码', type: '分类类型', sortOrder: '排序', sourceUrl: '来源链接', licenseNote: '授权说明',
}
export function fieldsFor(type) {
  const keys = fields[type].split(' ')
  if (!['categories', 'cities'].includes(type)) keys.push('sourceUrl', 'licenseNote')
  return keys.map(key => {
    const list = ['features','tags','representatives','achievements','works','highlights'].includes(key)
    return {
      key, label: type === 'celebrities' && key === 'title' ? '称号' : labels[key], list,
      large: list || ['content','history','description','summary','licenseNote'].includes(key),
      number: ['birthYear','deathYear','sortOrder'].includes(key) || (type === 'heritage' && key === 'level'),
      required: key === keys[0] || ['code','type','featureType'].includes(key) || (key === 'city' && type === 'cityFeatures'),
    }
  })
}
export function formValues(fields, entry) {
  return Object.fromEntries(fields.map(({ key }) => [key, Array.isArray(entry[key]) ? entry[key].join('\n') : entry[key] ?? '']))
}
export function changes(fields, entry, draft) {
  const original = formValues(fields, entry)
  const result = {}
  for (const { key, list, number, label } of fields) {
    const value = draft[key]
    if (value === original[key]) continue
    if (number && value === '') throw new Error(label + '需填写整数')
    result[key] = list ? value.split('\n').map(line => line.trim()).filter(Boolean) : number ? Number(value) : value.trim()
  }
  return result
}

export function logLabel(row) {
  const names = { create: '创建草稿', update: '修改', delete: '删除', publish: '发布', withdraw: '下架',
    submit_review: '提交审核', cancel_review: '撤回送审', request_changes: '退回修改', hide: '隐藏', dismiss: '驳回举报' }
  const [, before, after] = row.action.split('_')
  if (row.action.startsWith('role_')) return roles[before] + ' → ' + roles[after]
  return names[row.action] || row.action
}
