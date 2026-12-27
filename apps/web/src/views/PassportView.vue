<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandButton from '@/components/BrandButton.vue'
import SolarTermSlip from '@/components/SolarTermSlip.vue'
import { atlasMedia } from '@/data/atlas/visuals'
import { usePassport } from '@/utils/usePassport'
import { sealUrl, dateLabel, downloadPassport } from '@/utils/passportPrint'

const route = useRoute()
const router = useRouter()
const { summary, user, syncState, storageFailed, guestCount, importGuest, syncPassport } = usePassport()
const city = computed(() => {
  const cards = summary.value.cityCards
  return cards.find(c => c.cityId === route.query.city)
    || cards.filter(c => c.stamped).sort((a,b) => b.stampDate - a.stampDate)[0]
    || cards[0]
})
const detail = ref(null)
const printing = ref(false)
const printError = ref('')
async function choose(card) {
  await router.replace({ path: '/passport', query: { city: card.cityId } })
  if (window.matchMedia('(max-width: 850px)').matches) {
    detail.value.focus({ preventScroll: true })
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    detail.value.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
  }
}
function explore(id) {
  return { path: '/', query: { atlas: '1', city: city.value.cityId, item: id } }
}
async function save(card) {
  printing.value = true
  printError.value = ''
  try { await downloadPassport(summary.value, card) }
  catch { printError.value = '纪念图未能生成，请重试。' }
  finally { printing.value = false }
}
</script>

<template>
  <main class="passport">
    <div class="folio">
      <header class="mast">
        <div>
          <span class="overline">{{ summary.rank }}</span>
          <h1>江苏文化护照</h1>
        </div>
        <dl aria-label="探索进度">
          <div><dt>城市印章</dt><dd>{{ summary.stampedCount }}<small> / {{ summary.totalCities }}</small></dd></div>
          <div><dt>已读图鉴</dt><dd>{{ summary.totalReads }}<small> / {{ summary.totalItems }}</small></dd></div>
          <div><dt>深游城市</dt><dd>{{ summary.completedCount }}<small> / {{ summary.totalCities }}</small></dd></div>
        </dl>
      </header>
      <div class="status" role="status">
        <span v-if="storageFailed">当前浏览器无法保存足迹。</span>
        <template v-if="!user">
          <span v-if="!storageFailed">游客足迹仅保存在本机</span>
          <RouterLink to="/login?redirect=/passport">登录同步 ↗</RouterLink>
        </template>
        <template v-else>
          <RouterLink v-if="syncState === 'expired'" to="/login?redirect=/passport">登录已过期，重新登录同步 ↗</RouterLink>
          <span v-else-if="syncState === 'failed'">同步失败，已保留当前进度</span>
          <span v-else>{{ syncState === 'synced' ? '已同步到我的账户' : '正在同步足迹…' }}</span>
          <button v-if="syncState === 'failed'" @click="syncPassport">重试</button>
          <button v-if="guestCount" @click="importGuest">合并本机游客足迹</button>
        </template>
        <span v-if="printError">{{ printError }}</span>
      </div>

      <SolarTermSlip variant="card" />

      <div class="spread">
        <section class="album" aria-labelledby="album-title">
          <div class="section-title">
            <h2 id="album-title">十三城印记</h2>
            <RouterLink class="ui-btn-text" to="/?atlas=1">文化地图 ↗</RouterLink>
          </div>
          <p>走进城市展场即可集章。读两篇不同图鉴，或完成一次本城创作，即可解锁深游。</p>
          <div class="stamps">
            <button v-for="(card,i) in summary.cityCards" :key="card.cityId"
              :aria-pressed="city.cityId === card.cityId" aria-controls="city-page"
              :aria-label="card.name + (card.completed ? ' · 已深游' : card.stamped ? ' · 已集章' : ' · 待探索')"
              class="stamp" :class="{ collected: card.stamped }" @click="choose(card)">
              <img :src="sealUrl(card,i)" :style="{ transform: 'rotate(' + (i%3-1)*4 + 'deg)' }" alt="">
              <span>{{ card.name }}</span>
              <small>{{ card.completed ? '已深游' : card.stamped ? '已集章' : '待探索' }}</small>
            </button>
            <div class="print-zone">
              <button v-if="summary.stampedCount" class="ui-btn-secondary" :disabled="printing" @click="save(null)">保存足迹长图 ↓</button>
              <span v-else>集得首枚印章后可保存足迹长图</span>
            </div>
          </div>
        </section>

        <section id="city-page" ref="detail" tabindex="-1" class="city" aria-labelledby="city-title">
          <figure>
            <img class="landscape" :src="atlasMedia[city.cityId].src" :alt="atlasMedia[city.cityId].alt">
            <figcaption>
              <span>{{ city.stamped ? '落印于 ' + dateLabel(city.stampDate) : '尚未落印' }}</span>
              <img v-if="city.stamped" :src="sealUrl(city, summary.cityCards.indexOf(city))" alt="">
            </figcaption>
          </figure>
          <div class="city-title">
            <div><h2 id="city-title">{{ city.name }}</h2><p>{{ city.motto }}</p></div>
            <BrandButton :serif="city.stamped" class="entry" @click="router.push(explore())">{{ city.stamped ? '继续漫游' : '走进' + city.name }}</BrandButton>
          </div>
          <div class="list-label"><span>本城图鉴　{{ city.readCount }} / {{ city.totalItems }}</span><span>{{ city.completed ? '已解锁深游' : '再读 ' + (2 - city.readCount) + ' 篇解锁深游' }}</span></div>
          <nav class="entries" :aria-label="city.name + '图鉴'">
            <RouterLink v-for="item in city.city.items" :key="item.id" :to="explore(item.id)" :class="{ read: city.readIds.includes(item.id) }">
              <span>{{ item.title }}</span><i :aria-label="city.readIds.includes(item.id) ? '已读' : '前往阅读'">{{ city.readIds.includes(item.id) ? '✓' : '↗' }}</i>
            </RouterLink>
          </nav>
          <div class="actions">
            <RouterLink class="ui-btn-text" :to="{ path: '/design', query: { city: city.cityId, prompt: '以' + city.name + '为主题，将' + city.city.keywords.join('、') + '融入一张江苏旅行纪念明信片。' } }">以{{ city.name }}为灵感创作 ↗</RouterLink>
            <button v-if="city.stamped" class="ui-btn-text" :disabled="printing" @click="save(city)">保存城市纪念卡 ↓</button>
            <RouterLink class="ui-btn-text" :to="city.pavilionPath">
              {{ city.name }}数字展馆 ↗
            </RouterLink>
          </div>
          <a class="back" href="#album-title">返回印章册 ↑</a>
        </section>
      </div>
    </div>
  </main>
</template>

<style scoped>
.passport { background:var(--surface-paper-warm) url('/paper-grain.svg'); color:var(--brand-ink); padding:calc(var(--brand-nav-height) + clamp(24px,3.2vw,44px)) var(--brand-gutter) 72px; min-height:100dvh; }
.folio { max-width:1200px; margin:auto; }
.passport :is(h1,h2,p,dl,dd,figure) { margin:0; }
.passport button { cursor:pointer; }
.passport a { text-decoration:none; }
.passport :is(a,button):focus-visible { outline:2px solid var(--brand-red); outline-offset:3px; }
.mast,.section-title,.city-title,.actions,.list-label { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.mast { align-items:end; padding-bottom:22px; border-bottom:2px solid var(--brand-deep-green); }
.overline { color:var(--brand-deep-green); font-size:13px; letter-spacing:.12em; }
.mast h1 { font:600 clamp(34px,4vw,56px)/1.12 var(--brand-serif); letter-spacing:.09em; margin-top:10px; }
.mast dl { display:flex; gap:clamp(24px,4vw,60px); }
.mast dl div { border-left:1px solid #cfcabc; padding-left:20px; }
.mast dt,.city p,.album p,.list-label,.print-zone,.stamp small,.status { color:var(--ink-muted); font-size:13px; line-height:1.75; }
.mast dd { color:var(--brand-red); font:500 38px/1.2 Georgia,serif; }
.mast small { font:16px Georgia,serif; color:var(--brand-deep-green); }
.status { display:flex; flex-wrap:wrap; gap:4px 14px; padding:12px 0 20px; align-items:center; }
.status :is(button,a),.back { background:none; border:0; color:var(--brand-red); font:inherit; padding:0; }
.spread { display:grid; grid-template-columns:1fr 1fr; background:var(--surface-overlay); border:1px solid var(--border-subtle); box-shadow:0 12px 32px rgb(40 43 37 / 7%); }
.album,.city { min-width:0; padding:clamp(22px,3vw,42px); }
.city { border-left:1px dashed #c0b8a6; scroll-margin-top:calc(var(--brand-nav-height) + 8px); outline:none; }
.section-title h2 { font:600 26px var(--brand-serif); letter-spacing:.06em; scroll-margin-top:calc(var(--brand-nav-height) + 20px); }
.album p { margin:10px 0 20px; max-width:36em; }
.stamps { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); border:solid var(--brand-line); border-width:1px 0 0 1px; }
.stamp,.print-zone { background:transparent; border:solid var(--brand-line); border-width:0 1px 1px 0; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:14px 2px 9px; gap:3px; color:var(--brand-ink); transition:background-color var(--duration-fast) var(--ease-ui); }
.stamp:hover { background:#f5efe2; }
.stamp[aria-pressed=true] { outline:1.5px solid var(--brand-red); outline-offset:-1.5px; background:#f8efe4; }
.stamp img { width:min(68%,74px); height:auto; opacity:.38; filter:sepia(0.45) contrast(0.92); transition:opacity var(--duration-fast) var(--ease-ui); }
.stamp:hover img { opacity:.62; }
.stamp.collected img { opacity:1; filter:none; }
.stamp span { font:600 16px var(--brand-serif); margin-top:5px; }
.stamp small { font-size:12px; }
.collected small { color:var(--brand-red); }
.print-zone { grid-column:span 3; padding:14px; text-align:center; color:var(--brand-deep-green); }
.city figure { position:relative; }
.landscape { width:100%; aspect-ratio:2.1; object-fit:cover; display:block; }
.city figcaption { display:flex; align-items:center; position:absolute; right:10px; bottom:10px; padding:6px 10px; background:var(--surface-overlay); gap:10px; font:13px var(--brand-serif); }
.city figcaption img { width:52px; height:auto; transform:rotate(5deg); }
.city-title { padding:22px 0; }
.city-title h2 { font:400 44px/1.25 var(--brand-display); letter-spacing:.1em; }
.city-title .entry { min-width:0; padding:0 16px; }
.list-label { border-bottom:1px solid var(--brand-deep-green); padding-block:8px; color:var(--brand-deep-green); }
.entries { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); column-gap:22px; }
.entries a { display:flex; align-items:center; justify-content:space-between; padding:12px 0; border-bottom:1px solid var(--brand-line); color:var(--brand-ink); font:500 16px/1.45 var(--brand-serif); }
.entries a:hover,.entries a.read,.entries i { color:var(--brand-red); }
.entries i { font:15px var(--brand-sans); }
.actions { padding-top:22px; flex-wrap:wrap; }
.back { display:none; }
@media(max-width:1000px) { .album,.city { padding:20px; } .mast dl { gap:16px; } }
@media(max-width:850px) {
  .spread { grid-template-columns:1fr; }
  .city { border-left:0; border-top:1px dashed #c0b8a6; }
  .back { display:inline-block; font-size:13px; padding:12px 0; margin-top:8px; }
  .mast { flex-direction:column; align-items:start; gap:20px; }
  .mast dl { width:100%; justify-content:space-between; }
  .mast dl div { flex:1; padding-left:12px; }
  .mast dl div:first-child { border:none; padding-left:0; }
  .mast dd { font-size:30px; }
}
@media(max-width:520px) {
  .album,.city { padding:16px 12px; }
  .stamp { padding:11px 0 6px; }
  .stamp span,.entries a { font-size:14px; }
  .entries { column-gap:12px; }
  .city-title h2 { font-size:36px; }
  .city-title .entry { padding:0 10px; gap:6px; }
  .city-title .entry :deep(.brand-button__label) { font-size:18px; letter-spacing:1px; }
  .section-title h2 { font-size:22px; }
  .actions { gap:4px; }
  .mast small { font-size:14px; }
  .print-zone { font-size:12px; }
}
</style>
