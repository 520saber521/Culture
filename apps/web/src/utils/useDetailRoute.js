import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import 'element-plus/es/components/message/style/css'
import { get } from './api/request'

// Keep the URL shareable even when a result is outside the current list page.
// Local guide IDs and asset IDs never go to the numeric detail endpoints.
export function useDetailRoute({ selected, visible, endpoint, local, map }) {
  const route = useRoute()
  const router = useRouter()
  const path = route.path
  function replaceId(id) {
    if (route.path === path && route.query.id !== id) {
      router.replace({ path, query: { ...route.query, id }, hash: route.hash })
    }
  }
  function show(item) {
    selected.value = item
    visible.value = true
    replaceId(String(item.id))
  }
  watch(visible, open => {
    if (!open && String(selected.value?.id) === route.query.id) replaceId(undefined)
  })
  watch(() => route.query.id, async (id, previous, onCleanup) => {
    if (route.path !== path) return
    if (!id) {
      visible.value = false
      return
    }
    if (visible.value && String(selected.value?.id) === id) return
    let stale = false
    onCleanup(() => { stale = true })
    let item = local.find(entry => entry.id === id)
    let message = '该条目已下架或链接无效'
    if (typeof id === 'string' && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))) {
      const result = await get(`/${endpoint}/detail/${id}`)
      if (stale) return
      if (result.code === 200) item = result.data
      else message = result.message || message
    }
    if (item) show(map(item))
    else {
      visible.value = false
      replaceId(undefined)
      ElMessage.warning(message)
    }
  }, { immediate: true })
  return show
}
