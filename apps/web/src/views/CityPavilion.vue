<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MediaCredit from '@/components/PavilionCredit.vue'
import BrandButton from '@/components/BrandButton.vue'
import PavilionTrail from '@/components/PavilionTrail.vue'
import { trailFor } from '@/data/atlas/pavilionTrails'
import PavilionFilm from '@/components/PavilionFilm.vue'
import { disc, film } from '@/data/atlas/xuzhouPavilion'
import { catalogueFor } from '@/data/atlas/pavilionCatalogue'
import { pavilionShots } from '@/data/atlas/pavilionShots'
import { pavilions } from '@/data/atlas/pavilions'
import { recordCityVisit } from '@/utils/usePassport'

const { pavilion } = defineProps({ pavilion: { type: Object, required: true } })
const halls = Object.values(pavilions)
const nextHall = halls[(halls.findIndex(hall => hall.id === pavilion.id) + 1) % halls.length]
const exhibits = catalogueFor(pavilion.id)
const shots = pavilionShots(pavilion.id)
const router = useRouter()
const route = useRoute()
const catalogue = ref(null)
const exhibit = computed(() => exhibits.find(entry => entry.id === route.query.exhibit) || exhibits[0])
const trail = computed(() => trailFor(pavilion.id, exhibit.value.id))
const viewIndex = computed(() => route.query.view === '2' && route.query.exhibit === exhibit.value.id ? 1 : 0)
const copied = ref(false)
const copyFallback = ref('')
let copyTimer
const view = computed(() => exhibit.value.views[viewIndex.value])
const viewer = ref(null)
const picture = ref(null)
const filmTime = window.history.state?.filmTime || 0
const zoom = ref(false)
const viewport = ref(null)

function enter() {
  catalogue.value.focus({ preventScroll: true })
  catalogue.value.scrollIntoView({ block: 'start' })
}

function exhibitRoute(id, index) {
  return { path: pavilion.path, query: { ...route.query, exhibit: id, view: index === 1 ? '2' : undefined } }
}
function choose(id, index = 0) {
  router.replace(exhibitRoute(id, index))
}
function clearCopy() {
  clearTimeout(copyTimer)
  copied.value = false
  copyFallback.value = ''
}
async function copyLink() {
  clearCopy()
  const href = router.resolve(exhibitRoute(exhibit.value.id, viewIndex.value)).href
  const url = new URL(href, window.location.origin).href
  try {
    await navigator.clipboard.writeText(url)
    copied.value = true
    copyTimer = setTimeout(clearCopy, 2500)
  } catch {
    copyFallback.value = url
  }
}
watch([exhibit, viewIndex], clearCopy)
onBeforeUnmount(clearCopy)
onMounted(() => {
  recordCityVisit(pavilion.id)
  if (exhibits.some(item => item.id === route.query.exhibit)) enter()
})

async function open(media) {
  picture.value = media
  zoom.value = false
  await nextTick()
  viewer.value.showModal()
}
function close() {
  viewer.value.close()
}
function reset() {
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
          <nav class="edition" aria-label="展馆位置">
            <RouterLink :to="{ path: '/', query: { atlas: '1', city: pavilion.id } }">← {{ pavilion.name }}城市展场</RouterLink>
            <span aria-hidden="true">/</span> <RouterLink to="/pavilion">十三馆总览</RouterLink>
          </nav>
          <h1>{{ pavilion.title }}</h1>
          <p class="lead">{{ pavilion.lead }}</p>
          <div class="controls">
            <BrandButton class="enter" @click="enter">浏览图录</BrandButton>
            <button v-if="pavilion.id === 'xuzhou'" class="treasure" aria-label="放大西汉龙纹青玉璧" aria-haspopup="dialog" @click="open(disc)">
              <img v-media-guard :src="disc.src" :alt="disc.alt">
              <span>龙纹青玉璧 <b aria-hidden="true">＋</b></span>
            </button>
          </div>
        </div>
        <PavilionFilm :pavilion="pavilion" :active="!picture" :start-at="filmTime" />
      </div>
    </header>

    <section ref="catalogue" class="width catalogue" tabindex="-1" aria-labelledby="catalogue-heading">
      <div class="heading">
        <h2 id="catalogue-heading">展厅图录</h2>
        <RouterLink class="ui-btn-text" :to="{ path: '/passport', query: { city: pavilion.id } }">查看{{ pavilion.name }}印章 ↗</RouterLink>
      </div>
      <div role="group" aria-label="选择展览主题" class="chapters" :style="{ '--count': exhibits.length }">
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
              <button v-for="(frame,i) in exhibit.views" :key="frame.name" :aria-pressed="i === viewIndex" @click="choose(exhibit.id, i)">{{ frame.name }}</button>
            </div>
            <span class="credit">
              <MediaCredit :media="view.media" />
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
          <div class="share" aria-live="polite">
            <button type="button" class="ui-btn-text" @click="copyLink">{{ copied ? '已复制展图链接' : '复制展图链接' }}</button>
            <input v-if="copyFallback" aria-label="手动复制展图链接" readonly :value="copyFallback" @focus="$event.target.select()">
          </div>
          <a v-if="exhibit.reference" class="source" :href="exhibit.reference.url" target="_blank" rel="noopener">{{ exhibit.reference.title }} ↗</a>
        </div>
      </article>

      <section v-if="exhibit.paragraphs?.length || exhibit.extraGallery?.length" class="exhibit-deep-read" aria-label="展品深度解读与延伸图集">
        <div v-if="exhibit.paragraphs?.length" class="exhibit-essay">
          <h4>展品背景与细读</h4>
          <p v-for="para in exhibit.paragraphs" :key="para">{{ para }}</p>
          <div v-if="exhibit.observations?.length" class="exhibit-cues">
            <span>细读要点</span>
            <ul>
              <li v-for="cue in exhibit.observations" :key="cue">{{ cue }}</li>
            </ul>
          </div>
        </div>
        <div v-if="exhibit.extraGallery?.length" class="exhibit-gallery">
          <h4>同城延伸图集</h4>
          <div class="exhibit-gallery-grid">
            <figure v-for="extra in exhibit.extraGallery" :key="extra.media.src" class="exhibit-gallery-card">
              <button type="button" class="exhibit-gallery-btn" :aria-label="'放大' + extra.label" aria-haspopup="dialog" @click="open(extra.media)">
                <img v-media-guard loading="lazy" :src="extra.media.src" :alt="extra.media.alt || extra.label">
                <span>放大 ＋</span>
              </button>
              <figcaption>
                <strong>{{ extra.label }}</strong>
                <small>{{ extra.media.alt }}</small>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      <PavilionTrail :trail="trail" :current-city="pavilion.id" />
      <nav class="outro" aria-label="继续探索">
        <RouterLink :to="{ path: '/culture', query: { city: pavilion.name } }">{{ pavilion.name }}风物志 ↗</RouterLink>
        <RouterLink :to="nextHall.path">下一馆　{{ nextHall.name }} · {{ nextHall.title }} →</RouterLink>
      </nav>
      <details class="credits">
        <summary>画面与短片来源</summary>
        <template v-if="pavilion.id === 'xuzhou'">
          <p>序厅 · 西汉龙纹青玉璧　<MediaCredit :media="disc" /></p>
          <p>《徐州 · 古今同框》由江苏文创制作。照片经裁切、调色与动态图文编排，配乐与音效由程序合成。以下摄影作品采用 <a :href="film.licenseUrl">CC0</a>。</p>
          <div class="photos">
            <a v-for="photo in film.photos" :key="photo.id" :href="photo.sourceUrl" target="_blank" rel="noopener">{{ photo.id }} · {{ photo.credit }} ↗</a>
          </div>
        </template>
        <template v-else>
          <p>《{{ pavilion.filmTitle }}》为江苏文创编排的无声导览。下列图像经裁切、配字与转场处理，插画已标注。采用相同方式共享许可的图像，其改编部分按 <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a> 共享。</p>
          <ol>
            <li v-for="shot in shots" :key="shot.media.src">{{ shot.title }}{{ shot.illustrated ? '（示意插画）' : '' }}　<MediaCredit :media="shot.media" /></li>
          </ol>
        </template>
      </details>
    </section>

    <dialog ref="viewer" class="viewer" aria-labelledby="viewer-title" @close="reset" @click.self="close">
      <div class="bar">
        <span id="viewer-title">{{ picture?.alt }}</span>
        <button v-if="picture" @click="magnify">{{ zoom ? '还原' : '放大' }}</button>
        <button autofocus @click="close">关闭 ×</button>
      </div>
      <div v-if="picture" ref="viewport" class="viewport" tabindex="0">
        <img v-media-guard :src="picture.src" :alt="picture.alt" :class="{ zoom }">
      </div>
    </dialog>
  </main>
</template>

<style scoped src="@/styles/city-pavilion.css"></style>
