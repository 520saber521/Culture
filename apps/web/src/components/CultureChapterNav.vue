<template>
  <nav class="chapter-directory" aria-label="江苏文化主题">
    <RouterLink
      v-for="chapter in cultureChapters"
      :key="chapter.to"
      :to="chapter.to"
      :class="{ 'is-current': chapter.key === current }"
    >{{ chapter.title }}</RouterLink>
  </nav>
</template>

<script setup>
import { cultureChapters } from '@/data/cultureChapters'

defineProps({ current: { type: String, required: true } })
</script>

<style scoped>
.chapter-directory {
  display: flex;
  flex-wrap: wrap;
  border-block: 1px solid var(--brand-line);
  color: var(--brand-ink);
}

.chapter-directory a {
  position: relative;
  flex: 1 1 20%;
  box-sizing: border-box;
  padding: 12px 4px;
  color: inherit;
  font: 22px/1.2 "Jiangnan Chapters", var(--brand-display);
  text-align: center;
  text-decoration: none;
  white-space: nowrap;
  transition: color var(--duration-fast) var(--ease-ui);
}

.chapter-directory a:hover,
.chapter-directory a.is-current { color: var(--brand-red); }
.chapter-directory a.is-current::after {
  position: absolute;
  inset: auto calc(50% - 13px) -1px;
  height: 3px;
  background: currentColor;
  content: "";
}
.chapter-directory a:focus-visible { z-index: 1; outline: 2px solid var(--brand-red); outline-offset: -3px; }

@media (max-width: 600px) {
  .chapter-directory a { flex: 0 0 calc(100% / 3); padding-block: 12px; font-size: 19px; }
}
</style>
