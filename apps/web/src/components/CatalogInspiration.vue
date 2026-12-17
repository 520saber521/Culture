<script setup>
import { computed } from 'vue'
import { atlasSource } from '@/data/atlas/inspiration'

const props = defineProps({ entry: { type: Object, required: true }, guide: Array })
const source = computed(() => atlasSource(props.entry.atlasId || props.guide?.find(item => item.name === props.entry.name)?.atlasId))
const design = computed(() => {
  const name = props.entry.name
  const city = source.value?.cityName || props.entry.region || props.entry.city || '江苏'
  return {
    path: '/design',
    query: {
      item: source.value?.itemId,
      prompt: `以${city}「${name}」为灵感，创作一幅当代江苏文创插画。参考${props.entry.brief || props.entry.description || name}`.slice(0, 1000),
    },
  }
})
</script>

<template>
  <nav class="entry-links" aria-label="延伸探索">
    <router-link v-if="source" class="ui-btn-text" :to="source.to">图鉴 · {{ source.label }} ↗</router-link>
    <router-link class="ui-btn-secondary" :to="design">以此为灵感创作 ↗</router-link>
  </nav>
</template>

<style scoped>
.entry-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  margin-block: var(--sp-4);
  padding-top: var(--sp-4);
  border-top: 1px solid var(--brand-line);
}
</style>
