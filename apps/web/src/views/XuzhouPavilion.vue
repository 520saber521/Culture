<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandButton from '@/components/BrandButton.vue'
import { disc, exhibits, film, selectExhibit } from '@/data/atlas/xuzhouPavilion'
import { recordCityVisit } from '@/utils/usePassport'

const router = useRouter()
const route = useRoute()
const catalogue = ref(null)
const exhibit = computed(() => selectExhibit(route.query.exhibit))
const viewIndex = ref(0)
const view = computed(() => exhibit.value.views[viewIndex.value])
const viewer = ref(null)
const picture = ref(null)
const filmOpen = ref(false)
const video = ref(null)
const zoom = ref(false)
const failed = ref(false)
const viewport = ref(null)

function enter() {
  catalogue.value.focus({ preventScroll: true })
  catalogue.value.scrollIntoView({ block: 'start' })
}

function choose(id) {
  router.replace({ path: route.path, query: { ...route.query, exhibit: id } })
}

watch(exhibit, () => { viewIndex.value = 0 })
onMounted(() => {
  recordCityVisit('xuzhou')
  if (exhibits.some(item => item.id === route.query.exhibit)) enter()
})

async function open(media) {
  picture.value = media
  filmOpen.value = !media
  zoom.value = false
  failed.value = false
  await nextTick()
  viewer.value.showModal()
  if (!media) video.value.play().catch(() => { /* Native controls allow manual playback. */ })
}
function close() {
  viewer.value.close()
}
function reset() {
  video.value?.pause()
  filmOpen.value = false
  picture.value = null
}
async function magnify() {
  zoom.value = !zoom.value
  await nextTick()
  const box = viewport.value
  box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2
  box.scrollTop = (box.scrollHeight - box.clientHeight) / 2
}
</script>

<template>
  <main class="pavilion">
    <header class="front">
      <div class="width opening">
        <div class="intro">
          <p class="edition"><span></span>江苏城市数字展馆　/　壹</p>
          <h1>徐州<small>两汉风华</small></h1>
          <p class="lead">从狮子山出土的一枚玉璧出发，循着金丝、陶俑与石刻，走进汉代的彭城。</p>
          <div class="controls">
            <BrandButton class="enter" @click="enter">走进展厅</BrandButton>
            <button class="play" aria-haspopup="dialog" @click="open(null)">
              <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="none" stroke="currentColor"/><path d="M13 10.5 22 16 13 21.5Z" fill="currentColor"/></svg>
              城市短片 <span>00:30</span>
            </button>
          </div>
        </div>
        <button class="treasure" aria-label="放大西汉龙纹青玉璧" aria-haspopup="dialog" @click="open(disc)">
          <img v-media-guard :src="disc.src" :alt="disc.alt" fetchpriority="high">
          <span>西汉　·　龙纹青玉璧 <b aria-hidden="true">＋</b></span>
        </button>
      </div>
    </header>

    <section ref="catalogue" class="width catalogue" tabindex="-1" aria-labelledby="catalogue-heading">
      <div class="heading">
        <h2 id="catalogue-heading">展厅图录</h2>
        <RouterLink class="ui-btn-text" to="/passport?city=xuzhou">查看徐州印章 ↗</RouterLink>
      </div>
      <div role="group" aria-label="选择展览主题" class="chapters">
        <button v-for="(entry,i) in exhibits" :key="entry.id" :aria-pressed="entry === exhibit" @click="choose(entry.id)">
          <span>0{{ i + 1 }}</span>{{ entry.title }}
        </button>
      </div>
      <article :key="exhibit.id" class="spread">
        <figure>
          <button class="plate" :aria-label="'放大' + view.name" aria-haspopup="dialog" @click="open(view.media)">
            <img v-media-guard loading="lazy" :key="view.media.src" :src="view.media.src" :alt="view.media.alt">
            <span>放大 ＋</span>
          </button>
          <figcaption>
            <div role="group" aria-label="切换图片">
              <button v-for="(frame,i) in exhibit.views" :key="frame.name" :aria-pressed="i === viewIndex" @click="viewIndex = i">{{ frame.name }}</button>
            </div>
            <span class="credit">
              <a :href="view.media.sourceUrl" target="_blank" rel="noopener">{{ view.media.credit }}</a>
              · <a :href="view.media.licenseUrl" target="_blank" rel="noopener">{{ view.media.license }}</a>
            </span>
          </figcaption>
        </figure>
        <div class="story">
          <div aria-live="polite">
            <p class="place">{{ exhibit.place }}</p>
            <h3>{{ exhibit.title }}</h3>
            <p>{{ exhibit.story }}</p>
            <p class="note">{{ view.note }}</p>
          </div>
          <div class="controls">
            <BrandButton serif @click="router.push(exhibit.design)">以此创作</BrandButton>
            <RouterLink class="ui-btn-text" :to="exhibit.atlas">读《{{ exhibit.atlasTitle }}》图鉴 ↗</RouterLink>
          </div>
          <a v-if="exhibit.reference" class="source" :href="exhibit.reference.url" target="_blank" rel="noopener">{{ exhibit.reference.title }} ↗</a>
        </div>
      </article>
      <nav class="outro" aria-label="继续探索徐州">
        <RouterLink to="/culture?city=徐州">徐州风物志 ↗</RouterLink>
        <RouterLink to="/?atlas=1&city=xuzhou">漫游徐州展场 ↗</RouterLink>
      </nav>
      <details class="credits">
        <summary>画面与短片来源</summary>
        <p>封面 · 西汉龙纹青玉璧　<a :href="disc.sourceUrl">{{ disc.credit }}</a> · <a :href="disc.licenseUrl">{{ disc.license }}</a></p>
        <p>《徐州 · 古今同框》由江苏文创制作。照片经裁切、调色与动态图文编排，配乐与音效由程序合成。以下摄影作品采用 <a :href="film.licenseUrl">CC0</a>。</p>
        <div class="photos">
          <a v-for="photo in film.photos" :key="photo.id" :href="photo.sourceUrl" target="_blank" rel="noopener">{{ photo.id }} · {{ photo.credit }} ↗</a>
        </div>
      </details>
    </section>

    <dialog ref="viewer" class="viewer" aria-labelledby="viewer-title" @close="reset" @click.self="close">
      <div class="bar">
        <span id="viewer-title">{{ picture ? picture.alt : '徐州 · 古今同框' }}</span>
        <button v-if="picture" @click="magnify">{{ zoom ? '还原' : '放大' }}</button>
        <button autofocus @click="close">关闭 ×</button>
      </div>
      <div v-if="picture" ref="viewport" class="viewport" tabindex="0">
        <img v-media-guard :src="picture.src" :alt="picture.alt" :class="{ zoom }">
      </div>
      <template v-else-if="filmOpen">
        <p v-if="failed" class="failure">短片暂时无法播放。<a :href="film.src" download>下载视频</a></p>
        <video v-else ref="video" controls playsinline preload="none" :src="film.src" aria-label="徐州古今同框，配乐短片" @error="failed = true"></video>
        <p class="synopsis">从云龙山俯瞰湖城，走近音乐厅、金缕玉衣和汉兵马俑，再到户部山、回龙窝与夜市。</p>
      </template>
    </dialog>
  </main>
</template>

<style scoped src="@/styles/xuzhou-pavilion.css"></style>
