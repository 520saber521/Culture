<template>
  <nav class="chapter-directory" aria-label="江苏文化主题">
    <RouterLink
      v-for="chapter in chapters"
      :key="chapter.to"
      :to="chapter.to"
      :aria-current="chapter.key === current ? 'page' : undefined"
    >{{ chapter.title }}</RouterLink>
  </nav>
</template>

<script setup>
defineProps({ current: { type: String, required: true } })

const chapters = [
  { key: 'city', title: '城市风物', to: '/culture' },
  { key: 'heritage', title: '非遗技艺', to: '/feiyi' },
  { key: 'people', title: '历史人物', to: '/celebrities' },
  { key: 'arts', title: '传统艺术', to: '/traditional-arts' },
  { key: 'works', title: '影像作品', to: '/gallery' },
]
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
  padding: 15px 4px;
  color: inherit;
  font: 24px/1.2 "Jiangnan Chapters", var(--brand-display);
  text-align: center;
  text-decoration: none;
  white-space: nowrap;
}

.chapter-directory a:hover,
.chapter-directory a[aria-current="page"] { color: var(--brand-red); }
.chapter-directory a[aria-current="page"]::after {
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
