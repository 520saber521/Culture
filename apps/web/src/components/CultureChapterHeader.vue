<template>
  <div class="chapter-opening" :class="kind">
    <header class="chapter-cover">
      <div>
        <RouterLink to="/culture" class="chapter-back">← 走进江苏</RouterLink>
        <h1>{{ chapter.title }}</h1>
        <p>{{ chapter.description }}</p>
      </div>
      <div class="chapter-mark" aria-hidden="true">{{ chapter.mark }}</div>
    </header>
    <CultureChapterNav :current="kind" />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import CultureChapterNav from './CultureChapterNav.vue'

const props = defineProps({ kind: { type: String, required: true } })

const chapters = {
  heritage: { title: '非遗技艺', description: '从材料、工序到传承，翻阅江苏的非遗项目。', mark: '艺' },
  people: { title: '历史人物', description: '按朝代与领域，读与江苏有关的人物小传。', mark: '传' },
  arts: { title: '传统艺术', description: '细读作品的笔墨、声腔与造型。', mark: '赏' },
  works: { title: '影像作品', description: '看创作者镜头和画笔下的江苏。', mark: '影' },
}

const chapter = computed(() => chapters[props.kind])
</script>

<style scoped>
.chapter-opening {
  --chapter-paper: #eee4d2;
  --chapter-ink: #77563e;
  max-width: 1440px;
  margin: auto;
  padding: 0 var(--brand-gutter);
  color: var(--brand-ink);
}
.chapter-opening.people { --chapter-paper: #ece5db; --chapter-ink: #794e44; }
.chapter-opening.arts { --chapter-paper: #e4e9de; --chapter-ink: #435e53; }
.chapter-opening.works { --chapter-paper: #e5eaeb; --chapter-ink: #47606f; }
.chapter-cover {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  padding: clamp(22px, 4vw, 50px);
  margin: 24px 0 16px;
  border-top: 3px solid var(--chapter-ink);
  background: var(--chapter-paper) url('/paper-grain.svg');
}
.chapter-back { color: var(--chapter-ink); font-size: 13px; text-decoration: none; }
.chapter-back:hover { text-decoration: underline; }
.chapter-cover h1 {
  margin: 15px 0 10px;
  color: var(--chapter-ink);
  font: 400 clamp(38px, 5vw, 68px)/1.12 "Jiangnan Chapters", var(--brand-display);
}
.chapter-cover p { margin: 0; font-size: 14px; line-height: 1.7; }
.chapter-mark {
  flex: 0 0 auto;
  width: clamp(64px, 13vw, 146px);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  color: var(--chapter-ink);
  border: 4px double currentColor;
  font: 400 clamp(38px, 8vw, 100px)/1 "Jiangnan Chapters", var(--brand-display);
}
.people .chapter-mark { transform: rotate(-4deg); }
.arts .chapter-mark { border-radius: 50%; }
.works .chapter-mark { border-inline-width: 1px; width: clamp(56px, 11vw, 120px); }
@media (max-width: 480px) {
  .chapter-cover { margin-top: 12px; padding: 19px 14px; gap: 10px; }
  .chapter-cover p { font-size: 12px; }
  .chapter-mark { width: 52px; font-size: 35px; }
}
</style>
