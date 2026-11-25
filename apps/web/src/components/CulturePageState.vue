<template>
  <div v-if="loading || error || empty" class="chapter-state" role="status" :aria-busy="loading">
    <template v-if="loading">
      <p>正在加载资料…</p>
    </template>
    <template v-else-if="error">
      <h3>资料加载失败</h3>
      <button type="button" @click="$emit('retry')">重新加载 ↗</button>
    </template>
    <template v-else-if="filtered">
      <h3>未找到符合条件的内容</h3>
      <button type="button" @click="$emit('reset')">清除筛选 ↗</button>
    </template>
    <template v-else>
      <h3>{{ unpublished }}</h3>
      <slot><RouterLink to="/culture">浏览城市风物 ↗</RouterLink></slot>
    </template>
  </div>
</template>

<script setup>
defineProps({
  loading: Boolean,
  error: [String, Boolean],
  empty: Boolean,
  filtered: Boolean,
  unpublished: { type: String, default: '资料尚未发布' },
})
defineEmits(['retry', 'reset'])
</script>

<style scoped>
.chapter-state {
  border-block: 1px solid var(--brand-line);
  background: #f7f1e6;
  padding: 26px 22px;
  color: var(--brand-ink);
}
h3 { font: 400 21px/1.45 var(--brand-serif); margin: 0 0 9px; }
p { margin: 0; font-size: 14px; }
:is(a, button) {
  display: inline-block;
  padding: 5px 0;
  border: 0;
  background: none;
  color: var(--brand-red-dark);
  text-decoration: underline;
  cursor: pointer;
  font: 13px var(--brand-sans);
}
</style>
