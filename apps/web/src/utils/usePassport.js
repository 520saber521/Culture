import { computed, onMounted, onUnmounted, ref } from 'vue'
import { getToken, request } from './api/request'
import { computePassportSummary, legacyMarks, mergeMarks } from './culturePassport'

const prefix = 'jiangsu-cultural-passport-v2:'
const memory = new Map()
const version = ref(0)
const syncState = ref('')
const storageFailed = ref(false)
let timer, sequence = 0

function account() {
  try { return getToken() ? localStorage.getItem('username') || '' : '' }
  catch { return '' }
}
function keyFor(user) { return prefix + (user ? 'account:' + user : 'guest') }
function read(user) {
  const key = keyFor(user)
  let saved
  try {
    const raw = localStorage.getItem(key)
    if (raw) saved = JSON.parse(raw)
    else if (user !== 'guest') saved = legacyMarks(JSON.parse(localStorage.getItem('jiangsu-cultural-passport-v1:' + (user || 'guest'))))
  } catch { /* Corrupt records are isolated from the live session. */ }
  return mergeMarks(saved, memory.get(key))
}
function save(user, marks) {
  const key = keyFor(user)
  memory.set(key, marks)
  try {
    localStorage.setItem(key, JSON.stringify(marks))
    storageFailed.value = false
  } catch { storageFailed.value = true }
  version.value++
}

export async function syncPassport() {
  clearTimeout(timer)
  const user = account()
  const seq = ++sequence
  if (!user) { syncState.value = ''; return }
  syncState.value = 'pending'
  const marks = read(user)
  const result = await request('/passport/sync', {
    method: 'POST', body: JSON.stringify({ marks, username: user }),
  }, true, true)
  if (seq !== sequence || user !== account()) return
  if (result.code === 401) { syncState.value = 'expired'; return }
  if (result.code !== 200 || !result.data?.marks) { syncState.value = 'failed'; return }
  save(user, mergeMarks(read(user), result.data.marks))
  syncState.value = 'synced'
}

function record(key) {
  const user = account()
  const current = read(user)
  if (current[key]) return
  const next = mergeMarks(current, { [key]: Date.now() })
  if (!next[key]) return
  save(user, next)
  if (user) {
    clearTimeout(timer)
    syncState.value = 'pending'
    timer = setTimeout(syncPassport, 250)
  }
}
export const recordCityVisit = id => record('visit:' + id)
export const recordEntryRead = id => record('read:' + id)
export const recordCityCreation = id => record('create:' + id)

export function usePassport() {
  const user = computed(() => { version.value; return account() })
  const marks = computed(() => { version.value; return read(user.value) })
  const summary = computed(() => computePassportSummary(marks.value))
  const guestCount = computed(() => {
    if (!user.value) return 0
    return Object.entries(read('')).filter(([key, at]) => !marks.value[key] || at < marks.value[key]).length
  })
  function importGuest() {
    if (!user.value || account() !== user.value) return
    save(user.value, mergeMarks(marks.value, read('')))
    syncPassport()
  }
  function refresh(event) {
    version.value++
    if (event.key === 'username' || event.key === 'auth_token') syncPassport()
  }
  onMounted(() => {
    version.value++
    syncPassport()
    window.addEventListener('storage', refresh)
    window.addEventListener('online', syncPassport)
  })
  onUnmounted(() => {
    window.removeEventListener('storage', refresh)
    window.removeEventListener('online', syncPassport)
  })
  return { summary, marks, user, syncState, storageFailed, guestCount, importGuest, syncPassport }
}
