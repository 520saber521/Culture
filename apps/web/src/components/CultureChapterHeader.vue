<template>
  <div class="chapter-opening" :class="kind">
    <header class="chapter-cover">
      <div class="chapter-intro">
        <RouterLink to="/culture" class="chapter-back">← 走进江苏</RouterLink>
        <div class="chapter-heading">
          <h1>{{ chapter.title }}</h1>
        </div>
        <p>{{ chapter.description }}</p>
      </div>
      <img v-media-guard loading="lazy" class="chapter-illustration" :src="`/images/chapter-covers/${kind}.webp`"
        width="960" height="640" alt="" decoding="async">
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
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, .92fr);
  align-items: center;
  overflow: hidden;
  margin: 16px 0 12px;
  border-block: 1px solid color-mix(in srgb, var(--chapter-ink) 45%, var(--chapter-paper));
  box-shadow: inset 0 0 0 6px var(--chapter-paper), inset 0 0 0 7px color-mix(in srgb, var(--chapter-ink) 14%, transparent);
  background: var(--chapter-paper) url('/paper-grain.svg');
}
.chapter-intro { padding: clamp(18px, 2.4vw, 32px) clamp(20px, 3vw, 40px); }
.chapter-back { color: var(--chapter-ink); font-size: 13px; text-decoration: none; }
.chapter-back:hover { text-decoration: underline; }
.chapter-back:focus-visible { outline: 2px solid var(--brand-red); outline-offset: 3px; }
.chapter-heading { display: flex; align-items: center; gap: 14px; margin: 10px 0 8px; }
.chapter-heading h1 {
  margin: 0;
  color: var(--chapter-ink);
  font: 400 clamp(34px, 4.4vw, 58px)/1.12 "Jiangnan Chapters", var(--brand-display);
}
.chapter-intro p { margin: 0; font-size: 14px; line-height: 1.7; }
.chapter-mark {
  display: grid;
  place-items: center;
  flex: none;
  width: 1.22em;
  aspect-ratio: 1;
  color: var(--brand-red-dark);
  border: 3px double currentColor;
  font: 400 clamp(17px, 1.8vw, 24px)/1 "Jiangnan Chapters", var(--brand-display);
}
.people .chapter-mark { transform: rotate(-4deg); }
.arts .chapter-mark { border-radius: 50%; }
.chapter-illustration {
  position: absolute;
  right: 0;
  top: 0;
  width: 49%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 52%;
  mix-blend-mode: multiply;
  mask-image: linear-gradient(to right, transparent, black 15%);
  pointer-events: none;
}
@media (min-width: 880px) {
  .chapter-illustration {
    inset-inline-end: 3%;
    width: auto;
    max-width: 46%;
    aspect-ratio: 1.85;
    mask-image: linear-gradient(to right, transparent, black 9%, black 92%, transparent);
  }
  .works .chapter-illustration { aspect-ratio: 1.65; }
}
@media (max-width: 600px) {
  .chapter-cover { grid-template-columns: 58% 42%; margin-top: 12px; }
  .chapter-intro { padding: 19px 0 20px 14px; }
  .chapter-heading { gap: 6px; margin-block: 10px 8px; }
  .chapter-heading h1 { font-size: clamp(30px, 7.7vw, 40px); }
  .chapter-mark { font-size: 15px; border-width: 1px; }
  .chapter-intro p { font-size: 12px; }
  .chapter-illustration { width: 42%; }
}
@media (max-width: 359px) {
  .chapter-mark { display: none; }
}
</style>
