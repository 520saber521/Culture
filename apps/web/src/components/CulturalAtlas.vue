<template>
  <div ref="root" class="cultural-atlas" :class="[{ 'atlas-active': active, 'in-city': phase !== 'overview', 'water-closeup': !!waterFocus, 'atlas-night': activeMood.isDark }, `atlas-mood-${activeMood.id}`]" :style="[anchorStyle, city ? { '--city-accent': cityVisuals[city.id].ink } : {}]" @pointermove.passive="clouds?.scatter($event)" @pointerleave="clouds?.settle()">
    <AtlasLandscape :mood="lightMood" :reduced="reduced" />
    <component v-if="mapView" :is="mapView" :mood="lightMood" :season="activeSeason" :water-focus="waterFocus" @water-select="openWater" ref="mapRef" :active="active" :selected="city?.id" :hover="hover || discoveryHighlight" :phase="phase" :recent="reading.recentCity" :counts="theme === 'all' ? null : counts" :reduced="reduced" @ready="emit('ready')" @select="enterCity" @hover="hover = $event">
      <template #clouds>
        <AtlasClouds ref="clouds" :mood="lightMood" :active="active && phase === 'overview' && !waterFocus" :reduced="reduced" />
      </template>
    </component>
    <div v-else-if="phase === 'overview'" class="map-pending" role="status">
      <button v-if="mapFailed" type="button" class="ui-btn-secondary" @click="loadMap">地图加载失败，点击重试</button>
      <span v-else>正在展开江苏地图…</span>
    </div>
    <AtlasSeasonEffects :season="activeSeason" :mood="lightMood" :active="active && phase === 'overview' && !waterFocus" :reduced="reduced" />
    <div class="overview-ui" :inert="phase !== 'overview' || !active">
      <div v-if="!waterFocus" class="atmosphere-bar" aria-label="天色与节气">
        <div class="mood-group" role="group" aria-label="地图天色光照">
          <button
            v-for="preset in moodOptions"
            :key="preset.id"
            type="button"
            class="mood-btn"
            :class="{ active: lightMood === preset.id }"
            :aria-pressed="lightMood === preset.id"
            :title="`${preset.name}（${preset.shichen}）· ${preset.note}`"
            @click="setMood(preset.id)"
          >
            {{ preset.name }}
          </button>
        </div>
        <span class="atmosphere-sep" aria-hidden="true"></span>
        <button
          type="button"
          class="shichen-btn"
          :class="{ synced: lightMood === currentShichen.mood }"
          :title="`当前${currentShichen.name}（${currentShichen.alias}），点击切换至「${shichenMoodName}」`"
          @click="syncToShichen"
        >
          {{ currentShichen.name }}
        </button>
        <span class="atmosphere-sep" aria-hidden="true"></span>
        <button
          type="button"
          class="solar-trigger-btn"
          :class="{ active: solarOpen }"
          :aria-expanded="solarOpen"
          aria-label="展开或收起今日节气风物签"
          @click="solarOpen = !solarOpen"
        >
          <span class="solar-dot" aria-hidden="true">{{ todayTermName }}</span>
          <span>节气签</span>
        </button>
      </div>
      <div v-if="!waterFocus" class="season-bar" role="group" aria-label="四时风物动效">
        <span class="season-label">四时</span>
        <button
          v-for="item in seasonOptions"
          :key="item.id"
          type="button"
          class="season-btn"
          :class="{ active: activeSeason === item.id }"
          :aria-pressed="activeSeason === item.id"
          :title="`${item.name}·${item.title} — ${item.note}`"
          @click="setSeason(item.id)"
        >
          {{ item.name }}<small>{{ item.title }}</small>
        </button>
        <span class="atmosphere-sep" aria-hidden="true"></span>
        <button
          type="button"
          class="season-btn season-btn--quiet"
          :class="{ active: activeSeason === 'none' }"
          :aria-pressed="activeSeason === 'none'"
          title="关闭四时风物飘落动效"
          @click="setSeason('none')"
        >
          静
        </button>
      </div>
      <div v-if="moodCaption && !waterFocus && !solarOpen" :key="moodCaption.key" class="mood-caption" role="status" aria-live="polite">
        <strong>{{ moodCaption.name }}</strong>
        <span>{{ moodCaption.note }}</span>
      </div>
      <div v-if="solarOpen && !waterFocus" class="atlas-solar-popover">
        <SolarTermSlip
          variant="popover"
          :dark="activeMood.isDark"
          @close="solarOpen = false"
          @open-entry="openSolarEntry"
          @apply-mood="applySolarMood"
        />
      </div>
      <nav class="water-entries" aria-label="水系近景">
        <span>观水</span><button v-for="(story,id) in waterStories" :key="id" :ref="el=>waterButtons[id]=el" :aria-pressed="waterFocus===id" @click="openWater(id)">{{ story.name }}</button>
        <button v-if="waterFocus" class="water-return" @click="closeWater">← 返回全省</button>
      </nav>
      <section v-if="waterFocus" class="water-story" aria-labelledby="water-story-title" aria-live="polite" data-atlas-scroll>
        <span class="eyebrow">水岸手记 / {{ waterStories[waterFocus].eyebrow || waterFocus.toUpperCase() }}</span>
        <h2 id="water-story-title">{{ waterStories[waterFocus].title }}</h2>
        <h3>{{ waterStories[waterFocus].subtitle }}</h3>
        <figure v-if="waterStories[waterFocus].image" class="water-story-media">
          <img v-media-guard :src="waterStories[waterFocus].image" :alt="waterStories[waterFocus].imageAlt || waterStories[waterFocus].title" loading="lazy" />
        </figure>
        <p>{{ waterStories[waterFocus].geography }}</p>
        <p>{{ waterStories[waterFocus].culture }}</p>
        <p v-if="waterStories[waterFocus].readingTip" class="water-story-tip">{{ waterStories[waterFocus].readingTip }}</p>
        <a :href="waterStories[waterFocus].source" target="_blank" rel="noopener noreferrer">资料与延伸阅读 ↗</a>
        <a class="water-story-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">水系 © OpenStreetMap</a>
      </section>
      <header class="atlas-heading"><h2>江苏<br><em>文化地图</em></h2><p>循山水脉络，读十三城风雅。</p><div class="heading-rule"></div><span class="map-instruction">轻点城市区域，走进一座城</span></header>
      <div class="atlas-compass" aria-hidden="true"><span>北</span><i></i><small>N</small></div>
      <span v-if="!waterFocus" class="atlas-sea-label">黄海</span>
      <aside v-if="theme === 'all' && !waterFocus" class="discovery-card" aria-label="文化发现">
        <div class="discovery-heading">
          <span>文化发现</span>
          <button type="button" @click="nextDiscovery">换个发现 <span aria-hidden="true">↻</span></button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <div :key="discoveryEntry.id" class="discovery-story">
            <div class="discovery-art">
              <AtlasArtwork :city-id="discoveryEntry.cityId" :title="discoveryEntry.title" :src="discoveryEntry.image" :media-id="discoveryEntry.id" thumbnail />
            </div>
            <div class="discovery-copy">
              <span>{{ discoveryCity.name }} · {{ discoveryEntry.category }}</span>
              <h3><button type="button" class="discovery-open" @click="openDiscovery">{{ discoveryEntry.title }} <span aria-hidden="true">↗</span></button></h3>
              <p>{{ discoveryEntry.summary }}</p>
            </div>
          </div>
        </div>
        <div class="discovery-actions">
          <button type="button" :class="{ 'discovery-located': discoveryHighlight }" @click="locateDiscovery">
            <span aria-hidden="true">◎</span> 在地图上找它
          </button>
        </div>
        <span class="discovery-status" role="status">{{ discoveryHighlight ? `已标出${discoveryCity.name}` : '' }}</span>
      </aside>
      <div v-if="theme !== 'all'" class="theme-stories" aria-label="主题代表文化" data-atlas-scroll><span class="eyebrow">{{ themeName }} · 城市之间的联系</span><div><button v-for="example in examples" :key="example.cityId" @click="enterCity({id:example.cityId})"><span>{{ example.cityName }}</span>{{ example.title }}<i>↗</i></button></div></div>
      <div class="roam-entry"><span>不知道从哪里开始？</span><BrandButton class="roam-button" @click="roam">随心漫游</BrandButton><small>{{ theme === 'all' ? '让一座城，带你发现江苏' : `在「${themeName}」之间相遇` }}</small></div>
      <div class="atlas-bottom"><div class="theme-row" aria-label="文化主题"><span class="theme-label">循文脉探索</span><button v-for="t in themes" :key="t.id" :aria-pressed="theme === t.id" :class="{active:theme === t.id}" @click="setTheme(t.id)">{{ t.name }}</button></div><div class="atlas-footer"><span aria-live="polite">{{ theme === 'all' ? '全部 13 座城市' : `涉及 ${matchedCities} 座城市` }} · {{ totalItems }} 个条目</span><button @click="indexOpen = !indexOpen" :aria-expanded="indexOpen">城市索引 {{ indexOpen ? '−' : '+' }}</button><a class="water-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">水系 © OpenStreetMap</a><span class="atlas-note">{{ reading.recentCity ? `刚刚浏览 · ${cities.find(c=>c.id===reading.recentCity)?.name}` : '江河湖海，共此青绿' }}</span></div></div>
      <div v-if="indexOpen" class="city-index-panel"><button v-for="c in cities" :key="c.id" @click="enterCity({id:c.id})">{{ c.name }}<small>{{ counts[c.id] }}</small></button></div>
    </div>
    <section v-if="city" ref="cityPanel" tabindex="-1" class="city-exhibition" :class="{ revealed: revealCity }" :inert="phase !== 'city' || !active" aria-label="城市文化展场" @scroll.passive="rememberCity" data-atlas-scroll>
      <header class="city-hero" :class="{ 'has-photo': heroPhotoReady }">
        <AtlasArtwork :city-id="city.id" :title="city.name" :src="city.image" priority @photo-state="heroPhotoReady = $event" />
        <div class="city-hero-inner atlas-sheet-width">
          <div class="city-hero-copy">
            <h2>{{ city.name }}</h2>
            <p>{{ city.tagline }}</p>
            <div>{{ city.keywords.join(' · ') }}</div>
          </div>
        </div>
      </header>

      <div class="city-editorial atlas-sheet-width">
        <section class="pavilion-preview" aria-labelledby="preview-title">
          <PavilionFilm :key="city.id" ref="cityFilm" :pavilion="pavilion" :active="active && phase === 'city'" />
          <div class="preview-copy">
            <span>{{ city.name }}数字展馆</span>
            <h3 id="preview-title">{{ pavilion.title }}</h3>
            <p>{{ pavilion.preview }}</p>
            <BrandButton @click="enterPavilion">进入特展</BrandButton>
          </div>
        </section>
        <p class="city-intro">{{ city.intro }}</p>

        <div class="collection-heading">
          <div>
            <h3>在细节里，遇见{{ city.name }}</h3>
          </div>
          <router-link class="ui-btn-text" :to="{ path: '/passport', query: { city: city.id } }">查看{{ city.name }}印章 ↗</router-link>
        </div>

        <p v-if="theme !== 'all'" class="theme-notice">
          {{ counts[city.id] ? `已优先呈现「${themeName}」相关内容` : `本城暂无「${themeName}」条目，以下为全部文化内容` }}
          <button type="button" @click="setTheme('all')">查看全部文脉</button>
        </p>

        <button v-if="featured" type="button" class="culture-entry featured-entry" :data-item-id="featured.id" @click="openItem(featured,$event)">
          <div class="featured-art"><AtlasArtwork :city-id="city.id" :title="featured.title" :src="featured.image" :media-id="featured.id" /></div>
          <div class="featured-copy">
            <h3>{{ featured.title }}</h3>
            <p>{{ featured.summary }}</p>
            <span class="featured-link">走近这项文化 <b aria-hidden="true">↗</b></span>
          </div>
        </button>

        <div class="collection-filters" aria-label="延伸内容分类">
          <span>延伸阅读</span>
          <div class="filter-pills">
            <button v-for="cat in ['全部',...categories]" :key="cat" type="button" :aria-pressed="category === cat" @click="setCategory(cat)">
              {{ cat }} <small>{{ cat === '全部' ? 7 : orderedItems.slice(1).filter(i=>i.category===cat).length }}</small>
            </button>
          </div>
        </div>

        <p v-if="!extensionItems.length" class="category-empty">该分类已作为上方主角展出，可选择其他分类继续阅读。</p>

        <div v-if="picturedExtensions.length" class="collection-grid">
          <button v-for="(entry,i) in picturedExtensions" :key="entry.id" type="button" class="culture-entry" :data-item-id="entry.id" @click="openItem(entry,$event)">
            <div class="entry-art"><AtlasArtwork :city-id="city.id" :title="entry.title" :index="i" :src="entry.image" :media-id="entry.id"/></div>
            <div class="entry-text">
              <div class="entry-head">
                <span class="entry-meta">{{ entryIndexLabel(entry) }} · {{ entry.category }}</span>
                <span class="entry-arrow" aria-hidden="true">↗</span>
              </div>
              <h4>{{ entry.title }}</h4>
              <p>{{ entry.summary }}</p>
            </div>
          </button>
        </div>

        <div v-if="textExtensions.length" class="text-extensions">
          <div class="text-extensions-head"><span>更多{{ city.name }}文化笔记</span><small>{{ textExtensions.length }} 项文字档案</small></div>
          <div class="text-extensions-grid">
            <button v-for="entry in textExtensions" :key="entry.id" type="button" class="text-entry" :data-item-id="entry.id" @click="openItem(entry,$event)">
              <span class="text-entry-num">{{ entryIndexLabel(entry) }}</span>
              <div class="text-entry-body">
                <span class="entry-meta">{{ entry.category }}</span>
                <h4>{{ entry.title }}</h4>
                <p>{{ entry.summary }}</p>
              </div>
              <span class="entry-arrow" aria-hidden="true">↗</span>
            </button>
          </div>
        </div>

        <div class="city-museum-section">
          <CityMuseumLinks :city="city.id" />
        </div>

        <nav class="city-journey" aria-label="城市漫游与站内联动">
          <button type="button" class="journey-step" @click="switchCity(prevCity.id)">
            <small>← 上一座城</small>
            <strong>{{ prevCity.name }}</strong>
          </button>
          <div class="journey-links">
            <button ref="cityBack" type="button" class="ui-btn-secondary" @click="back">← 返回江苏地图</button>
            <router-link class="ui-btn-secondary" :to="{ path: '/culture', query: { city: city.name } }">看{{ city.name }}风物志 ↗</router-link>
            <router-link class="ui-btn-secondary journey-create" :to="{ path: '/design', query: { prompt: cityDesignPrompt, city: city.id } }">用{{ city.name }}灵感创作 ↗</router-link>
          </div>
          <button type="button" class="journey-step journey-step--next" @click="switchCity(nextCity.id)">
            <small>下一座城 →</small>
            <strong>{{ nextCity.name }}</strong>
          </button>
        </nav>
      </div>
    </section>

    <section v-if="item" ref="detailPanel" class="item-detail" role="dialog" aria-modal="true" :aria-label="item.title" @scroll.passive="rememberItem" data-atlas-scroll @keydown.tab="trapFocus">
      <div class="detail-shell atlas-sheet-width">
        <div class="detail-top">
          <button ref="detailBack" type="button" class="ui-btn-text" @click="back">← 返回{{ city.name }}展场</button>
          <span class="detail-crumb">{{ cities.find(c=>c.id===item.cityId)?.name }} · {{ item.category }}</span>
          <button type="button" class="ui-btn-text" @click="share">分享条目 ↗</button>
        </div>
        <div class="detail-layout">
          <div class="detail-media-col">
            <div class="detail-art"><AtlasArtwork :city-id="item.cityId" :title="item.title" :src="item.image" :media-id="item.id" :variant="activeDetailVariant" /></div>
            <div v-if="itemGallery.length > 1" class="detail-gallery" role="group" aria-label="切换条目多图视角">
              <button
                v-for="shot in itemGallery"
                :key="shot.kind"
                type="button"
                class="detail-thumb"
                :class="{ active: activeDetailVariant === shot.kind }"
                :aria-pressed="activeDetailVariant === shot.kind"
                @click="activeDetailVariant = shot.kind"
              >
                <img v-media-guard :src="shot.src" :alt="shot.alt || item.title" loading="lazy" />
                <span>{{ shot.label }}</span>
              </button>
            </div>
          </div>
          <article>
            <span class="eyebrow">{{ cities.find(c=>c.id===item.cityId)?.name }} · {{ item.category }}</span>
            <h2>{{ item.title }}</h2>
            <p
              v-for="(paragraph, idx) in itemEssayParagraphs"
              :key="paragraph"
              :class="idx === 0 ? 'detail-lead' : 'detail-paragraph'"
            >{{ paragraph }}</p>
            <div v-if="item.observations?.length" class="detail-observations">
              <h3>细读线索</h3>
              <ul>
                <li v-for="cue in item.observations" :key="cue">{{ cue }}</li>
              </ul>
            </div>
            <div v-if="itemExtraFigures.length" class="detail-inline-figures" aria-label="延伸图录">
              <figure v-for="fig in itemExtraFigures" :key="fig.src" class="detail-inline-figure">
                <img v-media-guard :src="fig.src" :alt="fig.alt || item.title" loading="lazy" />
                <figcaption v-if="fig.caption || fig.alt">{{ formatFigureCaption(fig) }}</figcaption>
              </figure>
            </div>
            <div class="detail-create-bar">
              <router-link class="ui-btn-text" :to="{ path: '/passport', query: { city: item.cityId } }">文化护照 ↗</router-link>
              <router-link class="ui-btn-secondary" :to="{ path: '/design', query: { prompt: itemDesignPrompt, item: item.id } }">以此文化为灵感去 AI 创作 ↗</router-link>
            </div>
            <div class="sources">
              <h3>资料与延伸阅读</h3>
              <a v-for="source in item.sources" :key="source.url" :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.title }} {{ source.kind === 'directory' ? '（资料入口）' : '' }} ↗</a>
              <small v-for="media in itemPhotoCredits" :key="media.kind" class="item-photo-credit">
                <a :href="media.sourceUrl" target="_blank" rel="noopener noreferrer">{{ media.kind === 'detail' ? '细节图' : '配图' }} · {{ media.credit }}</a>
                <span aria-hidden="true"> · </span>
                <a v-if="media.licenseUrl" :href="media.licenseUrl" target="_blank" rel="noopener noreferrer">{{ media.license }}</a>
                <span v-else>{{ media.license }}</span>
              </small>
            </div>
            <h3>沿着文脉继续看</h3>
            <div class="related"><button v-for="related in relatedItems(item)" :key="related.id" type="button" @click="showRelated(related)">{{ related.title }} <span aria-hidden="true">↗</span></button></div>
          </article>
        </div>
      </div>
    </section>
    <div v-if="notice" class="atlas-notice" role="status">{{ notice }}</div>
    <div v-if="manualLink" class="share-fallback"><label>复制此链接<input readonly :value="manualLink" @focus="$event.target.select()" aria-label="分享链接" /></label><button @click="manualLink = ''">关闭</button></div>
  </div>
</template>
<script setup>
import { recordCityVisit, recordEntryRead } from '@/utils/usePassport'
import AtlasLandscape from './AtlasLandscape.vue'
import AtlasClouds from './AtlasClouds.vue'
import AtlasSeasonEffects from './AtlasSeasonEffects.vue'
import BrandButton from './BrandButton.vue'
import PavilionFilm from './PavilionFilm.vue'
import SolarTermSlip from './SolarTermSlip.vue'
import { ATLAS_MOOD_ORDER, ATLAS_MOODS, getShichen, isValidMood, resolveMood } from '@/data/atlas/lighting'
import { ATLAS_SEASONS, isValidSeason, resolveSeason, SEASON_ORDER, seasonIdFromLabel } from '@/data/atlas/seasons'
import { getTodayAlmanac } from '@/data/atlas/solar-terms'
import { pavilions } from '@/data/atlas/pavilions'
import { waterStories } from '@/data/atlas/water-stories'
import CityMuseumLinks from './CityMuseumLinks.vue'
import { computed, ref, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { readAtlasQuery, atlasQuery, loadReading, saveReading } from '@/data/atlas/navigation'
import { shallowRef } from 'vue'
import AtlasArtwork from './AtlasArtwork.vue'
import { cityVisuals, exhibitionItems, getMedia, themeExamples } from '@/data/atlas/visuals'
import { cities, categories, themes, themeCounts, relatedItems } from '@/data/atlas/content'
const route=useRoute(),router=useRouter()
let storage;try {storage=window.sessionStorage} catch {}
const reading=ref(loadReading(storage)),category=ref('全部'),notice=ref(''),manualLink=ref('')
let readingTimer=null,noticeTimer=null,navigationEpoch=0,restoring=false
const props = defineProps({ active: Boolean })
const emit = defineEmits(['navigation-lock', 'ready'])
// Direct links to the album and individual entries do not need WebGL or hydrography.
const mapView = shallowRef(null)
const mapFailed = ref(false)
let mapLoading = false
async function loadMap() {
  if (mapLoading || mapView.value) return
  mapLoading = true
  mapFailed.value = false
  try { mapView.value = (await import('./AtlasMap.vue')).default }
  catch {
    mapFailed.value = true
    emit('ready') // allow access to the city index and retry control
  } finally { mapLoading = false }
}
const heroPhotoReady=ref(false)
const cityFilm = ref(null)
function enterPavilion() {
  router.push({ path: pavilion.value.path, state: { filmTime: cityFilm.value.currentTime() } })
}
const mapRef=ref(null),root=ref(null),cityPanel=ref(null),detailPanel=ref(null),cityBack=ref(null),detailBack=ref(null)
const clouds = ref(null)
const moodOptions = ATLAS_MOOD_ORDER.map(id => ATLAS_MOODS[id])
const seasonOptions = SEASON_ORDER.map(id => ATLAS_SEASONS[id])
const initialMood = isValidMood(route.query.mood) ? route.query.mood : 'noon'
const todayInitial = getTodayAlmanac(new Date())
const initialSeason = isValidSeason(route.query.season) ? route.query.season : seasonIdFromLabel(todayInitial.term.season)
const lightMood = ref(initialMood)
const activeSeason = ref(initialSeason)
const activeMood = computed(() => resolveMood(lightMood.value))
const currentShichen = ref(getShichen(new Date()))
const shichenMoodName = computed(() => resolveMood(currentShichen.value.mood).name)
const todayTermName = ref(todayInitial.term.name)
const solarOpen = ref(false)
const moodCaption = ref(null)
let atmosphereTimer = null, moodCaptionTimer = null
function emitAtlasMood(active = props.active && phase.value === 'overview') {
  window.dispatchEvent(new CustomEvent('atlas-mood-change', {
    detail: { mood: active ? lightMood.value : null, active },
  }))
}
function showMoodCaption(preset) {
  clearTimeout(moodCaptionTimer)
  moodCaption.value = { key: Date.now(), name: preset.name, note: preset.note }
  moodCaptionTimer = setTimeout(() => { moodCaption.value = null }, 2600)
}
function setMood(id, silent = false) {
  if (!isValidMood(id)) return
  const changed = lightMood.value !== id
  lightMood.value = id
  if (changed && !silent) showMoodCaption(resolveMood(id))
}
function setSeason(id, silent = false) {
  if (!isValidSeason(id)) return
  const changed = activeSeason.value !== id
  activeSeason.value = id
  if (changed && !silent) {
    const preset = resolveSeason(id)
    showMoodCaption({
      name: id === 'none' ? '静景' : `${preset.name} · ${preset.title}`,
      note: preset.note,
    })
  }
}
function syncToShichen() {
  currentShichen.value = getShichen(new Date())
  const preset = resolveMood(currentShichen.value.mood)
  lightMood.value = preset.id
  showMoodCaption({ name: `${currentShichen.value.name} · ${preset.name}`, note: preset.note })
}
function applySolarMood(payload) {
  const moodId = typeof payload === 'string' ? payload : payload?.mood
  const seasonId = typeof payload === 'object' ? payload?.season : null
  const termName = typeof payload === 'object' ? payload?.termName : ''
  if (isValidMood(moodId)) lightMood.value = moodId
  if (isValidSeason(seasonId)) activeSeason.value = seasonId
  const moodPreset = resolveMood(lightMood.value)
  const seasonPreset = resolveSeason(activeSeason.value)
  showMoodCaption({
    name: termName ? `${termName} · ${seasonPreset.name}${seasonPreset.title}` : moodPreset.name,
    note: `${moodPreset.name}天色，${seasonPreset.note}`,
  })
}
function openSolarEntry({ cityId, itemId }) {
  if (phase.value !== 'overview') return
  solarOpen.value = false
  const targetCity = cities.find(c => c.id === cityId)
  const targetItem = targetCity?.items.find(entry => entry.id === itemId)
  if (!targetCity) return
  if (targetItem) pendingDiscovery = targetItem
  enterCity({ id: targetCity.id })
}
const waterFocus=ref(null),waterButtons={}
function openWater(id){if(phase.value!=='overview'||!props.active||!waterStories[id])return;solarOpen.value=false;waterFocus.value=id;hover.value=null;indexOpen.value=false}
function closeWater(){const id=waterFocus.value;waterFocus.value=null;nextTick(()=>waterButtons[id]?.focus({preventScroll:true}))}
const theme=ref('all'),hover=ref(null),city=ref(null),item=ref(null),phase=ref('overview'),revealCity=ref(false),indexOpen=ref(false),reduced=ref(false)
watch([lightMood, () => props.active, phase], () => emitAtlasMood(), { immediate: true })
const pavilion = computed(() => pavilions[city.value?.id])
const counts=computed(()=>themeCounts(theme.value)),themeName=computed(()=>themes.find(t=>t.id===theme.value).name)
const matchedCities=computed(()=>Object.values(counts.value).filter(n=>n>0).length)
const totalItems=computed(()=>Object.values(counts.value).reduce((a,b)=>a+b,0))
const extensionItems=computed(()=>orderedItems.value.slice(1).filter(i=>category.value==='全部'||i.category===category.value))
const picturedExtensions = computed(() => extensionItems.value.filter(entry => Boolean(entry.image || getMedia(entry.id).src)))
const textExtensions = computed(() => extensionItems.value.filter(entry => !entry.image && !getMedia(entry.id).src))
const cityIndex = computed(() => city.value ? cities.findIndex(c => c.id === city.value.id) : 0)
const prevCity = computed(() => cities[(cityIndex.value - 1 + cities.length) % cities.length])
const nextCity = computed(() => cities[(cityIndex.value + 1) % cities.length])
const cityDesignPrompt = computed(() => city.value ? `请以江苏${city.value.name}文化意象（${city.value.keywords.join('、')}）为灵感，创作一幅新中式淡彩插画，构图舒展、线条细腻。` : '')
const itemDesignPrompt = computed(() => item.value && city.value ? `请以江苏${cities.find(c => c.id === item.value.cityId)?.name || city.value.name}「${item.value.title}」为文化主题进行原创插画创作：${item.value.summary}` : '')
function entryIndexLabel(entry) { return String(orderedItems.value.findIndex(e => e.id === entry.id) + 1).padStart(2, '0') }
const orderedItems=computed(()=>exhibitionItems(city.value,theme.value))
const featured=computed(()=>orderedItems.value[0])
const examples=computed(()=>themeExamples(cities,theme.value))
const discoveryIndex = ref(0)
const discoveryHighlight = ref(null)
let discoveryTimer
const discoveries=cities.map(c=>exhibitionItems(c)[0])
const discoveryEntry=computed(()=>discoveries[discoveryIndex.value])
const discoveryCity=computed(()=>cities.find(c=>c.id===discoveryEntry.value.cityId))
const activeDetailVariant = ref('detail')
const itemEssayParagraphs = computed(() => item.value
  ? item.value.body.filter(p => !p.startsWith('细读这项文化，可以从三个角度开始'))
  : [])
const itemGallery = computed(() => {
  if (!item.value) return []
  const labels = { detail: '细部图', overview: '全貌图', supplement: '延伸图' }
  const seen = new Set()
  const list = []
  for (const kind of ['detail', 'overview', 'supplement']) {
    const media = getMedia(item.value.id, kind)
    if (media?.src && !seen.has(media.src)) {
      seen.add(media.src)
      list.push({ ...media, kind, label: media.caption || labels[kind] })
    }
  }
  return list
})
const itemExtraFigures = computed(() => itemGallery.value.filter(s => s.kind !== activeDetailVariant.value))
function formatFigureCaption(fig) {
  const cap = (fig?.caption || '').trim()
  const alt = (fig?.alt || '').trim()
  if (!cap) return alt
  if (!alt) return cap
  const cleanCap = cap.replace(/[《》·\s]/g, '')
  const cleanAlt = alt.replace(/[《》·\s]/g, '')
  if (cleanAlt.includes(cleanCap)) return alt
  return `${cap} · ${alt}`
}
const itemPhotoCredits = computed(() => item.value
  ? ['overview', 'detail', 'supplement'].map(kind => getMedia(item.value.id, kind)).filter(media => media.src && media.sourceUrl)
  : [])
watch(item, () => {
  const first = itemGallery.value[0]
  activeDetailVariant.value = first ? first.kind : 'detail'
})
const discoveryVisible = computed(() => props.active && phase.value === 'overview' && theme.value === 'all' && !waterFocus.value)
watch(discoveryVisible, visible => { if (!visible) clearDiscoveryHighlight() })
let pendingDiscovery=null
const anchorStyle=ref({ '--anchor-x':'60%', '--anchor-y':'50%' })
let timers=new Set(),lastCityTrigger=null,lastItemTrigger=null,detailOrigin=null,animation=null,portalAnimation=null,portalFrames=null,mq,disposed=false
function later(fn,ms){const id=setTimeout(()=>{timers.delete(id);if(!disposed)fn()},reduced.value?30:ms);timers.add(id)}
watch(phase, value => {
  emit('navigation-lock', value !== 'overview')
  if (value !== 'overview') { waterFocus.value = null; solarOpen.value = false }
  if (props.active && (value === 'overview' || value === 'leaving')) loadMap()
})
watch(()=>props.active,value=>{if(!value){waterFocus.value=null;solarOpen.value=false}})
async function enterCity({id,x,y}){
  const epoch=navigationEpoch
  if(phase.value!=='overview')return
  heroPhotoReady.value=false
  lastCityTrigger=document.activeElement
  city.value=cities.find(c=>c.id===id);if(!city.value)return
  visitCity();commitRoute();
  phase.value='lifting';hover.value=null;indexOpen.value=false
  await nextTick()
  later(()=>phase.value='focusing',180)
  later(async()=>{
    phase.value='entering'
    revealCity.value=true
    await nextTick()
    if(disposed || epoch!==navigationEpoch)return
    const rect=cityPanel.value.getBoundingClientRect()
    portalFrames=mapRef.value?.getPortal(id,rect)
    cityPanel.value.style.clipPath='none'
    portalAnimation=cityPanel.value.animate(reduced.value || !portalFrames ? [{opacity:0},{opacity:1}] : [{clipPath:portalFrames.closed,opacity:.6},{clipPath:portalFrames.open,opacity:1}],{duration:reduced.value?80:560,easing:'cubic-bezier(.4,0,.2,1)',fill:'both'})
    await portalAnimation.finished.catch(()=>{})
    if(disposed || epoch!==navigationEpoch)return
    phase.value='city';portalAnimation.cancel();await nextTick();restoreCity();cityBack.value?.focus({preventScroll:true})
    if(pendingDiscovery){const entry=pendingDiscovery;pendingDiscovery=null;await openItem(entry)}
  },600)
}
async function openItem(entry,event){
  const epoch=navigationEpoch
  if(phase.value!=='city')return
  rememberCity();lastItemTrigger=event?.currentTarget || null;detailOrigin=lastItemTrigger?.getBoundingClientRect() || {top:root.value.getBoundingClientRect().top+100,left:100,right:300,bottom:300}
  item.value=entry;phase.value='item';commitRoute();await nextTick();if(disposed||epoch!==navigationEpoch)return;restoreItem()
  const r=root.value.getBoundingClientRect(),b=detailOrigin
  const clip=`inset(${Math.max(0,b.top-r.top)}px ${Math.max(0,r.right-b.right)}px ${Math.max(0,r.bottom-b.bottom)}px ${Math.max(0,b.left-r.left)}px)`
  animation=detailPanel.value.animate([{clipPath:clip,opacity:.4},{clipPath:'inset(0px)',opacity:1}],{duration:reduced.value?80:400,easing:'cubic-bezier(.22,1,.36,1)'})
  detailBack.value?.focus({preventScroll:true})
}
async function showRelated(entry){rememberItem();item.value=entry;commitRoute();await nextTick();restoreItem();detailBack.value?.focus({preventScroll:true})}
async function back(){
  const epoch=navigationEpoch
  if(phase.value==='item'){
    if(animation?.playState==='running')return
    rememberItem();phase.value='closing-item'
    const r=root.value.getBoundingClientRect(),b=detailOrigin
    const clip=`inset(${Math.max(0,b.top-r.top)}px ${Math.max(0,r.right-b.right)}px ${Math.max(0,r.bottom-b.bottom)}px ${Math.max(0,b.left-r.left)}px)`
    animation=detailPanel.value.animate([{clipPath:'inset(0px)',opacity:1},{clipPath:clip,opacity:0}],{duration:reduced.value?80:350,fill:'forwards'})
    await animation.finished.catch(()=>{});if(disposed || epoch!==navigationEpoch)return
    item.value=null;phase.value='city';commitRoute();await nextTick();(lastItemTrigger?.isConnected ? lastItemTrigger : cityBack.value)?.focus({preventScroll:true});return
  }
  if(phase.value!=='city')return
  rememberCity();phase.value='leaving'
  const rect=cityPanel.value.getBoundingClientRect()
  portalFrames=mapRef.value?.getPortal(city.value.id,rect)
  portalAnimation=cityPanel.value.animate(reduced.value || !portalFrames ? [{opacity:1},{opacity:0}] : [{clipPath:portalFrames.open,opacity:1},{clipPath:portalFrames.closed,opacity:0}],{duration:reduced.value?80:460,easing:'cubic-bezier(.4,0,.2,1)',fill:'both'})
  await portalAnimation.finished.catch(()=>{})
  if(disposed || epoch!==navigationEpoch)return
  revealCity.value=false;phase.value='retreating'
  later(async()=>{city.value=null;phase.value='overview';commitRoute();portalAnimation?.cancel();await nextTick();if(lastCityTrigger?.isConnected)lastCityTrigger.focus({preventScroll:true})},500)
}
function nextDiscovery() {
  discoveryIndex.value = (discoveryIndex.value + 1) % discoveries.length
  locateDiscovery()
}
function locateDiscovery() {
  if (!discoveryVisible.value) return
  hover.value = null
  clearTimeout(discoveryTimer)
  discoveryHighlight.value = discoveryEntry.value.cityId
  discoveryTimer = setTimeout(clearDiscoveryHighlight, 1800)
}
function clearDiscoveryHighlight() {
  clearTimeout(discoveryTimer)
  discoveryHighlight.value = null
}
function openDiscovery(){
  if(phase.value!=='overview')return
  pendingDiscovery=discoveryEntry.value
  enterCity({id:pendingDiscovery.cityId})
}
function roam(){
  if(phase.value!=='overview')return
  let candidates=cities.filter(c=>counts.value[c.id]>0&&c.id!==reading.value.recentCity)
  if(!candidates.length)candidates=cities.filter(c=>counts.value[c.id]>0)
  const destination=candidates[Math.floor(Math.random()*candidates.length)]
  if(destination)enterCity({id:destination.id})
}
function positionKey(){return `city:${city.value?.id}:${theme.value}:${category.value}`}
function persist(){clearTimeout(readingTimer);readingTimer=setTimeout(()=>saveReading(storage,reading.value),180)}
function rememberCity(){if(!restoring&&city.value&&cityPanel.value){reading.value.positions[positionKey()]=cityPanel.value.scrollTop;persist()}}
function rememberItem(){if(!restoring&&item.value&&detailPanel.value){reading.value.positions[`item:${item.value.id}`]=detailPanel.value.scrollTop;persist()}}
function restoreCity(){if(cityPanel.value)cityPanel.value.scrollTop=reading.value.positions[positionKey()]||0}
function restoreItem(){if(detailPanel.value)detailPanel.value.scrollTop=reading.value.positions[`item:${item.value.id}`]||0}
watch(item, entry => { if (entry) recordEntryRead(entry.id) })
function visitCity(){
  recordCityVisit(city.value.id)
  reading.value.recentCity = city.value.id
  const saved = reading.value.categories[city.value.id]
  category.value = categories.includes(saved) ? saved : '全部'
  persist()
}
function announce(text){notice.value=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.value='',2400)}
async function setCategory(value){rememberCity();category.value=value;reading.value.categories[city.value.id]=value;persist();await nextTick()}
async function setTheme(value){rememberCity();theme.value=value;category.value='全部';commitRoute(true);await nextTick()}
function commitRoute(replace=false){router[replace?'replace':'push']({query:atlasQuery(route.query,{city:city.value,item:item.value,theme:theme.value})})}
async function switchCity(id){
  if(phase.value!=='city'||id===city.value.id)return
  const next=cities.find(c=>c.id===id);if(!next)return
  const epoch=navigationEpoch;rememberCity();phase.value='switching'
  portalAnimation=cityPanel.value.animate([{opacity:1,transform:'translateX(0)'},{opacity:0,transform:reduced.value?'none':'translateX(-18px)'}],{duration:reduced.value?60:180,fill:'both'})
  await portalAnimation.finished.catch(()=>{});if(disposed||epoch!==navigationEpoch)return
  restoring=true;heroPhotoReady.value=false;city.value=next;visitCity();await nextTick();restoreCity();restoring=false;commitRoute()
  portalAnimation.cancel();portalAnimation=cityPanel.value.animate([{opacity:0,transform:reduced.value?'none':'translateX(18px)'},{opacity:1,transform:'translateX(0)'}],{duration:reduced.value?60:240})
  await portalAnimation.finished.catch(()=>{});if(disposed||epoch!==navigationEpoch)return
  phase.value='city';await nextTick();cityPanel.value?.focus?.({preventScroll:true})
}
async function share(){
  const query=atlasQuery({},{city:city.value,item:item.value,theme:theme.value})
  const url=new URL(router.resolve({path:'/',query}).href,location.origin).href
  try{await navigator.clipboard.writeText(url);announce('链接已复制，可分享当前内容')}catch{manualLink.value=url;await nextTick();root.value.querySelector('.share-fallback input')?.focus()}
}
async function applyRoute(){
  if(route.path!=='/'||!props.active)return
  const state=readAtlasQuery(route.query)
  if (!state.city) loadMap()
  if(state.city?.id===city.value?.id&&state.item?.id===item.value?.id&&state.theme===theme.value){
    const canonical=atlasQuery(route.query,state)
    if(JSON.stringify(canonical)!==JSON.stringify(route.query))router.replace({query:canonical})
    return
  }
  rememberCity();rememberItem();pendingDiscovery=null;clearDiscoveryHighlight();navigationEpoch++;timers.forEach(clearTimeout);timers.clear();animation?.cancel();portalAnimation?.cancel()
  const epoch=navigationEpoch
  if(city.value?.id!==state.city?.id)heroPhotoReady.value=false
  restoring=true;theme.value=state.theme;city.value=state.city;item.value=state.item;indexOpen.value=false
  revealCity.value=!!state.city;phase.value=state.item?'item':state.city?'city':'overview'
  if(city.value)visitCity()
  await nextTick();if(disposed||epoch!==navigationEpoch)return
  if(cityPanel.value){cityPanel.value.style.clipPath='none';restoreCity()}
  if(item.value){detailOrigin={top:100,left:100,right:300,bottom:300};lastItemTrigger=null;restoreItem();detailBack.value?.focus({preventScroll:true})}
  else if(city.value)cityBack.value?.focus({preventScroll:true})
  restoring=false
  // Invalid IDs are dropped while preserving unrelated query parameters.
  const canonical=atlasQuery(route.query,{city:city.value,item:item.value,theme:theme.value})
  if(JSON.stringify(canonical)!==JSON.stringify(route.query))router.replace({query:canonical})
}
watch(()=>route.fullPath,applyRoute)
watch(()=>props.active,active=>{
  if(active){applyRoute();return}
  rememberCity();rememberItem();pendingDiscovery=null;clearDiscoveryHighlight();navigationEpoch++;timers.forEach(clearTimeout);timers.clear()
  animation?.cancel();portalAnimation?.cancel();item.value=null;city.value=null;phase.value='overview';revealCity.value=false;restoring=false
})
function trapFocus(event){const nodes=[...detailPanel.value.querySelectorAll('button,a[href]')];const first=nodes[0],last=nodes.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}
function keydown(event){if(props.active&&!document.fullscreenElement&&event.key==='Escape'){event.preventDefault();if(solarOpen.value)solarOpen.value=false;else if(waterFocus.value)closeWater();else back()}}
function motionChange(){reduced.value=mq.matches}
onMounted(()=>{mq=matchMedia('(prefers-reduced-motion: reduce)');motionChange();mq.addEventListener('change',motionChange);window.addEventListener('keydown',keydown);applyRoute();atmosphereTimer=window.setInterval(()=>{currentShichen.value=getShichen(new Date());todayTermName.value=getTodayAlmanac(new Date()).term.name},60000)})
onBeforeUnmount(()=>{rememberCity();rememberItem();saveReading(storage,reading.value);clearTimeout(readingTimer);clearTimeout(noticeTimer);clearTimeout(moodCaptionTimer);clearInterval(atmosphereTimer);clearDiscoveryHighlight();emitAtlasMood(false);disposed=true;timers.forEach(clearTimeout);animation?.cancel();portalAnimation?.cancel();mq?.removeEventListener('change',motionChange);window.removeEventListener('keydown',keydown);emit('navigation-lock',false)})
</script>
<style scoped>
.map-pending { position:absolute; top:45%; left:50%; transform:translateX(-50%); z-index:3; color:var(--brand-deep-green); font-family:var(--brand-serif); }

.cultural-atlas{position:relative;width:100%;height:100%;overflow:hidden;background:var(--brand-paper);color:var(--brand-ink);font-family:var(--brand-sans);--gold:var(--brand-deep-green);--serif:var(--brand-serif)}
.cultural-atlas button{font:inherit;cursor:pointer}
.cultural-atlas button:focus-visible,.cultural-atlas a:focus-visible{outline:2px solid var(--gold);outline-offset:5px}
.overview-ui{transition:opacity .3s}
.in-city .overview-ui{opacity:0;pointer-events:none}
.eyebrow{font-family:Georgia,serif;letter-spacing:.2em;font-size:12px;color:var(--gold)}
.atlas-heading{position:absolute;top:17%;left:6%;pointer-events:none}
.atlas-heading h2{font:400 clamp(36px,4.3vw,70px)/1.2 var(--brand-display);letter-spacing:.12em;margin:25px 0 20px;position:relative}
.title-seal{display:inline-block;font:12px/1.4 var(--serif);writing-mode:vertical-rl;border:1px solid var(--brand-red);color:var(--brand-red);padding:5px 3px;letter-spacing:.2em;vertical-align:middle;margin-left:14px}
.atlas-heading p{font-size:13px;letter-spacing:.17em;color:#746c60}
.heading-rule{height:1px;width:48px;background:var(--gold);margin:30px 0 18px}
.map-instruction{font-size:12px;color:var(--ink-muted)}
.atlas-compass{position:absolute;right:9%;top:17%;display:grid;justify-items:center;gap:8px;color:var(--ink-muted);font-size:12px}
.atlas-compass i{width:1px;height:36px;background:linear-gradient(#dcc58a,transparent)}
.atlas-compass small{font-family:Georgia,serif}
.city-preview{position:absolute;left:6%;bottom:19%;max-width:25%}
.city-preview h3{font:normal 26px var(--serif);letter-spacing:.12em;margin:14px 0}
.city-preview p,.preview-picks{font-size:12px;color:#6c6d5d;line-height:1.8}
.preview-picks{font-size:12px;color:var(--brand-deep-green)}
.atlas-bottom{position:absolute;bottom:0;left:6%;right:7%;padding-bottom:22px}
.theme-row{display:flex;gap:8px;align-items:center;border-bottom:1px solid #92784b2b;padding:0 0 20px}
.theme-label{font-size:12px;letter-spacing:.1em;color:var(--ink-muted);margin-right:18px}
.theme-row button{background:none;border:1px solid transparent;color:#635d50;padding:8px 14px;font-size:12px;border-radius:2px}
.theme-row button.active{background:var(--brand-red);color:#fff9ed}
.theme-row button:hover{border-color:#92784b50}
.atlas-footer{display:flex;align-items:center;gap:28px;padding-top:17px;font-size:12px;color:var(--ink-muted);letter-spacing:.08em}
.atlas-footer .water-credit{color:var(--brand-muted);font-size:12px;text-underline-offset:3px}
.atlas-footer button{border:0;background:none;color:var(--brand-red);font-size:12px}
.atlas-note{margin-left:auto}
.city-index-panel{position:absolute;right:7%;bottom:130px;background:var(--brand-surface);border:1px solid #92784b50;padding:20px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;z-index:5}
.city-index-panel button{border:0;background:#ffffff08;color:#3e4539;padding:10px 18px;font-size:13px}
.city-index-panel small{margin-left:10px;color:#77745e}
.city-exhibition,.item-detail{position:absolute;inset:var(--brand-nav-height) 0 0;z-index:10;background:var(--brand-paper);color:#283e32;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#9dad98 transparent}
.city-exhibition{clip-path:circle(0% at var(--anchor-x) var(--anchor-y));opacity:0;transition:clip-path .7s cubic-bezier(.22,1,.36,1),opacity .5s}
.city-exhibition.revealed{clip-path:circle(150% at var(--anchor-x) var(--anchor-y));opacity:1}
.exhibition-top{height:58px;position:sticky;top:0;z-index:3;background:var(--brand-surface);border-bottom:1px solid #2d4e3020;display:flex;align-items:center;justify-content:space-between;padding:0 6%;font-size:12px;letter-spacing:.08em}
.exhibition-top button{color:#284b3b;border:0;background:none;padding:10px 0;font-size:12px}
.city-hero{position:relative;height:clamp(360px,42.9vw,640px);min-height:280px}
.city-hero:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#f4eee7ed,transparent 85%)}
.city-hero-copy{position:absolute;z-index:1;left:8%;top:20%;color:#35342c}
.city-hero-copy h2{font:400 clamp(54px,7vw,100px) var(--brand-display);letter-spacing:.16em;margin:15px 0}
.city-hero-copy p{font:20px var(--serif);letter-spacing:.12em}
.city-hero-copy>div{font-size:12px;color:var(--ink-muted);margin-top:24px;letter-spacing:.12em}
.city-editorial{padding:45px 8% 100px}
.city-intro{font:20px/2 var(--serif);max-width:820px;margin:0 0 55px}
.collection-title{display:flex;justify-content:space-between;align-items:end;border-bottom:1px solid #21483130;padding-bottom:24px;margin-bottom:30px}
.collection-title .eyebrow,.item-detail .eyebrow{color:var(--brand-deep-green)}
.collection-title h3{font:normal 30px var(--serif);margin:12px 0 0}
.collection-title>span{font-size:12px;color:var(--brand-deep-green)}
.theme-notice{font-size:12px;color:#6b7c70;margin-bottom:25px}
.theme-notice button{margin-left:12px;background:none;border:0;border-bottom:1px solid;color:#375b47;font-size:12px}
.collection-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:36px 22px}
.culture-entry{background:none;border:0;text-align:left;padding:0;color:inherit}
.entry-art{height:190px;position:relative;overflow:hidden}
.entry-art>div{transition:opacity var(--duration-fast) var(--ease-ui)}
.culture-entry:hover .entry-art>div{opacity:.92}
.entry-number{position:absolute;left:15px;top:12px;color:#63553e;font:12px Georgia,serif}
.entry-arrow{position:absolute;right:12px;top:8px;color:#63553e;font-size:22px}
.entry-text{padding:18px 0}
.entry-text>span{font-size:12px;letter-spacing:.12em;color:var(--brand-deep-green)}
.entry-text h4{font:normal 22px var(--serif);margin:12px 0}
.entry-text p{font-size:12px;line-height:1.9;color:#6b7c70;margin:0}
.item-detail{z-index:20}
.detail-layout{display:grid;grid-template-columns:42% 1fr;gap:7%;padding:50px 8% 90px}
.detail-layout article h2{font:normal 42px/1.4 var(--serif);margin:20px 0}
.detail-layout article p{font-size:14px;line-height:2.1;color:#536555}
.detail-layout article .detail-lead{font:21px/1.8 var(--serif);color:#284633;padding-bottom:22px;border-bottom:1px solid #21483125}
.detail-layout h3{font:normal 20px var(--serif);margin-top:35px}
.detail-layout li{font-size:13px;line-height:2.4;color:#536555}
.sources a{display:block;color:#536555;font-size:12px;margin:13px 0;line-height:1.7}
.sources small{display:block;font-size:12px;line-height:1.8;color:var(--ink-muted)}
.sources .item-photo-credit a{display:inline;margin:0;font-size:inherit;text-decoration:underline}
.related button{width:100%;padding:15px 0;border:0;border-top:1px solid #21483125;background:none;text-align:left;color:#31513c;font-size:13px}
.related span{float:right}
@media(max-width:1100px){.collection-grid{grid-template-columns:repeat(2,1fr)}
.theme-row{gap:2px}
.theme-row button{padding:8px 10px}
.theme-label{display:none}
.city-preview{bottom:22%}
.atlas-heading h2{font-size:44px}
}
@media(max-width:720px){.atlas-heading{top:100px;left:7%}
.atlas-heading h2{font-size:30px;margin:12px 0}
.atlas-heading h2 br{display:none}
.atlas-heading p{font-size:12px;margin:8px 0}
.atlas-heading .eyebrow{font-size:12px}
.heading-rule,.map-instruction,.city-preview,.atlas-compass{display:none}
.atlas-bottom{left:6%;right:9%;padding-bottom:19px}
.theme-row{flex-wrap:wrap;gap:3px;padding-bottom:10px}
.theme-row button{font-size:12px;padding:6px 10px}
.atlas-footer{font-size:12px;gap:8px 12px;padding-top:12px;flex-wrap:wrap}.water-credit{flex-basis:100%}
.atlas-note{display:none}
.city-index-panel{left:6%;right:9%;bottom:150px;padding:12px;grid-template-columns:repeat(3,1fr)}
.city-index-panel button{padding:9px 8px}
.city-exhibition,.item-detail{inset:64px 0 0}
.exhibition-top{padding:0 7%;font-size:12px}
.exhibition-top>span:last-child{display:none}
.city-hero{height:340px}
.city-hero-copy{top:22%}
.city-hero-copy h2{font-size:65px}
.city-hero-copy p{font-size:17px}
.city-editorial{padding:30px 7% 60px}
.city-intro{font-size:17px;margin-bottom:36px}
.collection-title{display:block}
.collection-title h3{font-size:25px;margin-bottom:16px}
.collection-grid{grid-template-columns:1fr;gap:16px}
.entry-art{height:210px}
.detail-layout{display:block;padding:25px 7% 60px}
.detail-art{position:static;height:260px;margin-bottom:30px}
.detail-layout article h2{font-size:32px}
.theme-notice{line-height:1.9}
}
@media(prefers-reduced-motion:reduce){*{transition-duration:.08s!important;animation-duration:.08s!important}
}


.cultural-atlas:before{content:"";position:absolute;left:0;top:0;bottom:0;width:35%;background:var(--brand-jade);border-right:1px solid var(--brand-line);pointer-events:none}

.theme-stories{position:absolute;left:6%;bottom:20%;width:25%;max-height:27%;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}

.theme-stories>div{display:grid;gap:1px;margin-top:12px}
.theme-stories button{display:flex;align-items:center;gap:10px;width:100%;border:0;border-bottom:1px solid #92784b20;background:transparent;padding:10px 0;text-align:left;font-size:12px;color:#554e42}
.theme-stories button>span{font-size:12px;color:var(--brand-red);min-width:3em}
.theme-stories i{margin-left:auto;font-style:normal;color:#92784b}

.city-hero{border-bottom:1px solid #92784b25}
.city-hero-copy{transition:opacity .45s,transform .6s;transform:translateY(14px);opacity:0}
.revealed .city-hero-copy{transform:translateY(0);opacity:1;transition-delay:.2s}
.city-hero-copy .eyebrow{color:var(--city-accent)}

.city-hero.has-photo:after{background:linear-gradient(90deg,#161c21c9,transparent 85%)}
.city-hero.has-photo .city-hero-copy,.city-hero.has-photo .city-hero-copy>div,.city-hero.has-photo .eyebrow{color:#fff5df}

.featured-entry{display:grid;grid-template-columns:58% 1fr;gap:5%;width:100%;align-items:center;text-align:left;margin:0 0 45px;padding:0 0 40px;border-bottom:1px solid #92784b30}

.featured-art{height:350px;overflow:hidden}
.featured-art>div{transition:opacity var(--duration-fast) var(--ease-ui)}
.featured-entry:hover .featured-art>div{opacity:.92}
.featured-copy h3{font:normal 38px/1.4 var(--serif);margin:20px 0}
.featured-copy p{font-size:14px;line-height:2;color:#686b5b}
.featured-copy ul{list-style:none;padding:0;margin:20px 0;font-size:12px;line-height:2.2;color:#6c705f}
.featured-copy li:before{content:'—';margin-right:10px;color:var(--city-accent)}
.featured-link{display:block;margin-top:24px;font-size:12px;color:var(--brand-red)}
.featured-link b{margin-left:30px;font-size:20px;font-weight:400}

@media(max-width:1100px){.featured-art{height:300px}
.featured-copy h3{font-size:30px}
}

@media(max-width:720px){.theme-stories{left:6%;right:9%;width:auto;bottom:142px;max-height:65px}
.theme-stories>.eyebrow{display:none}
.theme-stories>div{display:flex;overflow-x:auto;gap:14px;margin:0}
.theme-stories button{width:auto;flex:none;font-size:12px;gap:6px;white-space:nowrap;padding:8px 0}
.theme-stories i{display:none}
.featured-entry{display:block;margin-bottom:30px;padding-bottom:28px}
.featured-art{height:240px}
.featured-copy{padding-top:24px}
.featured-copy h3{font-size:30px;margin:13px 0}
.featured-copy ul{display:none}
.featured-link{margin-top:16px}
}


.exhibition-actions{display:flex;gap:22px;align-items:center}.city-switch{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--ink-muted)}.city-switch select{background:var(--brand-surface);border:1px solid #a796743d;border-radius:2px;padding:6px 24px 6px 9px;color:#383c30;font:inherit}.city-switch select:focus-visible{outline:2px solid var(--brand-red);outline-offset:3px}
.collection-filters{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:26px}.collection-filters>span{font:20px var(--serif);margin-right:auto}.collection-filters button{border:1px solid #8a7d6025;background:transparent;color:#655f50;padding:8px 12px;font-size:12px}.collection-filters button[aria-pressed=true]{background:var(--brand-red);color:#fff5df;border-color:var(--brand-red)}.collection-filters small{margin-left:5px;opacity:.75}.category-empty{font-size:13px;color:var(--ink-muted);padding:20px 0}
.atlas-notice{position:absolute;z-index:40;bottom:25px;left:50%;transform:translateX(-50%);background:#383b30;color:#fff7e5;padding:12px 22px;font-size:12px;box-shadow:0 4px 20px #302f2920;max-width:85%;text-align:center}.share-fallback{position:absolute;z-index:45;left:10%;right:10%;bottom:25px;padding:20px;background:#fffaf0;box-shadow:0 5px 40px #302f2940;display:flex;gap:15px;align-items:center;font-size:12px}.share-fallback label{flex:1;min-width:0}.share-fallback input{display:block;width:100%;margin-top:8px;padding:8px;box-sizing:border-box}.share-fallback button{background:transparent;border:0;color:var(--brand-red)}
@media(max-width:720px){.exhibition-actions{gap:12px}.city-switch{font-size:0;gap:0}.city-switch select{font-size:12px;padding:6px 18px 6px 8px}.collection-filters{gap:7px}.collection-filters>span{flex-basis:100%;margin-bottom:5px}.collection-filters button{padding:7px 9px}.exhibition-top>span{display:none}.share-fallback{left:5%;right:5%}}

.discovery-card{
  --discovery-thumb:clamp(64px,7.1vw,96px);
  --discovery-gap:14px;
  position:absolute;left:6%;bottom:19%;width:26%;max-width:336px;
  box-sizing:border-box;padding:12px 14px 10px;
  background:rgb(250 246 237 / 88%);
  backdrop-filter:blur(10px);
  border:1px solid color-mix(in srgb, var(--border-subtle) 85%, transparent);
  border-top:2px solid var(--brand-deep-green);
  border-radius:var(--radius-sm);
  box-shadow:0 10px 28px rgb(40 43 37 / 10%);
}
.discovery-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;color:var(--brand-deep-green)}
.discovery-heading>span{font:13px var(--serif);letter-spacing:.12em}
.discovery-card button{background:none;border:0;padding:0;color:inherit;cursor:pointer}
.discovery-card button:focus-visible{outline:1px solid var(--brand-deep-green);outline-offset:3px}
.discovery-heading button,.discovery-actions button{min-height:26px;color:var(--brand-deep-green);font-size:12px;white-space:nowrap}
.discovery-heading button span{margin-inline-start:3px;font-size:13px}
.discovery-story{
  position:relative;display:grid;grid-template-columns:var(--discovery-thumb) minmax(0,1fr);
  gap:var(--discovery-gap);align-items:center;animation:discovery-in .3s ease both;
}
.discovery-art{height:clamp(86px,7.5vw,101px);overflow:hidden;background:#e8dfce}
.discovery-art :deep(.atlas-art){min-height:0}
.discovery-art :deep(:is(.art-caption,.art-word)){display:none}
.discovery-art :deep(.art-motif){width:150%;right:-40%}
.discovery-copy>span{font-size:12px;color:var(--brand-deep-green);letter-spacing:.06em}
.discovery-copy h3{margin:4px 0;font:400 clamp(18px,1.7vw,23px)/1.25 var(--serif);color:var(--brand-ink)}
.discovery-open{text-align:left;font:inherit}
.discovery-open::after{content:'';position:absolute;inset:0}
.discovery-open:focus-visible::after{outline:1px solid var(--brand-deep-green);outline-offset:2px}
.discovery-open span{display:inline-block;margin-left:3px;color:var(--brand-red);font:12px var(--brand-sans);vertical-align:middle}
.discovery-copy p{margin:0;font-size:12px;line-height:1.65;color:#5a6155;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.discovery-actions{margin-inline-start:calc(var(--discovery-thumb) + var(--discovery-gap));margin-top:3px}
.discovery-actions span{margin-inline-end:3px;color:var(--brand-deep-green)}
.discovery-card button:hover,.discovery-actions button.discovery-located{color:var(--brand-red)}
.discovery-actions button.discovery-located span{color:inherit}
.discovery-status{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.roam-entry{position:absolute;right:7.5%;top:20%;display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding-left:16px;border-left:1px solid #a1906d55}.roam-entry>span{font-size:12px;color:var(--ink-muted)}.roam-entry b{font-size:17px;font-weight:normal;margin-left:14px}.roam-entry small{font-size:12px;color:var(--ink-muted);letter-spacing:.04em}.atlas-compass{top:36%;right:7.5%}
@keyframes discovery-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@media(max-height:780px) and (min-width:721px){.discovery-card{bottom:18%}.atlas-heading{top:15%}.atlas-heading h2{font-size:44px;margin:15px 0}.heading-rule{margin:20px 0 12px}}
@media(max-width:1100px) and (min-width:721px){.discovery-card{width:29%;left:5%;--discovery-gap:10px}.roam-entry{right:5%;top:19%}.roam-entry small{display:none}}
@media(max-width:720px){
  .discovery-card{left:6%;right:9%;bottom:139px;width:auto;max-width:none;padding:4px 10px 3px;--discovery-thumb:60px;--discovery-gap:10px}
  .discovery-heading{margin-bottom:3px}.discovery-heading>span{font-size:12px}
  .discovery-art{height:57px}.discovery-copy p{-webkit-line-clamp:1}.discovery-actions{margin-top:0}
  .roam-entry{top:210px;right:9%;border:0;padding:0}.roam-entry>span,.roam-entry small{display:none}.roam-entry b{font-size:12px;margin-left:8px}
}
@media(prefers-reduced-motion:reduce){.discovery-story{animation:none}}
/* Shared Jiangsu brand: editorial side panel and restrained theme controls. */
.atlas-heading h2 em{font-style:normal;color:var(--brand-red)}
.atlas-heading .eyebrow{color:var(--brand-deep-green)}
.atlas-heading p,.map-instruction{color:var(--brand-deep-green)}
.roam-entry{border:0;padding:0}
.roam-button{height:44px;padding:0 16px}
.theme-row{background:var(--brand-paper);border-color:var(--brand-line)}
.theme-row button.active{background:var(--brand-surface);color:var(--brand-red);border-color:var(--brand-red)}
.atlas-footer{color:var(--brand-muted)}
.city-hero-copy h2{font-family:var(--brand-display)}
.exhibition-top{background:var(--brand-surface)}
.city-intro{border-left:3px solid var(--brand-red);padding-left:22px}
.collection-title{background:var(--brand-jade);padding:22px}
.featured-copy{background:var(--brand-surface);padding:24px}
.collection-filters button[aria-pressed=true]{background:var(--brand-jade);color:var(--brand-red);border-color:var(--brand-red)}
@media(max-width:1100px) and (min-width:721px){.roam-button{height:40px;padding:0 12px}}
@media(max-width:720px){.cultural-atlas:before{width:100%;height:205px;bottom:auto;border-right:0;border-bottom:1px solid var(--brand-line)}.atlas-heading h2{font-size:34px;letter-spacing:.03em}.roam-entry{top:210px}.roam-button{height:36px;padding:0 10px;gap:8px}.roam-button :deep(.brand-button__label){font-size:19px;letter-spacing:1px}.collection-title{padding:16px}.collection-title h3{font-size:23px}.featured-copy{padding:20px}.city-intro{font-size:17px}}
</style>

<style scoped>
.water-entries{position:absolute;top:96px;right:7%;display:flex;align-items:center;gap:16px;z-index:5;color:var(--brand-muted);font:12px var(--brand-serif);background:var(--brand-paper);padding:4px 12px;border-bottom:1px solid var(--brand-line)}
.water-entries button{border:0;border-bottom:1px solid transparent;background:transparent;color:var(--brand-deep-green);padding:8px 2px;cursor:pointer;font:16px var(--brand-serif)}
.water-entries button:hover,.water-entries button[aria-pressed=true]{color:var(--brand-red);border-bottom-color:var(--brand-red)}
.water-entries button:focus-visible{outline:1px solid var(--brand-red);outline-offset:4px}
.water-entries .water-return{font:12px var(--brand-sans);margin-left:10px}
.water-story{position:absolute;left:6%;top:96px;width:27%;max-width:340px;max-height:calc(100% - 120px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;color:var(--brand-ink);border:1px solid var(--brand-line);padding:20px 22px;box-sizing:border-box;background:var(--brand-surface)}
.water-story h2{font:400 34px/1.2 var(--brand-display);margin:12px 0 8px;color:var(--brand-deep-green)}
.water-story h3{font:16px var(--brand-serif);margin:0 0 14px;color:var(--brand-red)}
.water-story p{font:13.5px/1.75 var(--brand-sans);color:var(--brand-muted);margin:10px 0}
.water-story a{display:inline-block;color:var(--brand-red);font-size:12px;text-underline-offset:4px;margin-top:8px}
.water-story .water-story-credit{display:block;color:var(--brand-muted)}
.water-closeup .atlas-heading,.water-closeup .discovery-card,.water-closeup .roam-entry,.water-closeup .theme-stories,.water-closeup .atlas-compass,.water-closeup .atlas-bottom{display:none}
@media(max-width:720px){
 .water-entries{top:211px;left:6%;right:auto;gap:13px}.water-entries>span{display:none}.water-entries button{font-size:14px}
 .water-closeup .water-entries{top:84px;left:6%;right:6%}.water-entries .water-return{margin-left:auto}
 .water-closeup:before{display:none}
 .water-closeup :deep(.atlas-map){inset:125px 0 310px}
 .water-story{left:6%;right:6%;top:auto;bottom:22px;width:auto;max-width:none;max-height:278px;padding:12px 0 0;border:0;border-top:1px solid var(--brand-line);background:var(--brand-paper)}
 .water-story h2{font-size:25px;margin:10px 0 7px}.water-story h3{font-size:14px;margin-bottom:10px}.water-story p{font-size:12px;line-height:1.65;margin:8px 0}
 .water-story .eyebrow{font-size:12px}.water-story a{margin-top:5px}.water-story .water-story-credit{display:inline-block;margin-left:16px;font-size:12px}
}
</style>
<style scoped>
.cultural-atlas:before{display:none}
.water-closeup :deep(.distant-shore){opacity:.25}
.theme-row{background:transparent}
.atlas-sea-label{position:absolute;right:10%;top:57%;font:400 17px var(--brand-serif);letter-spacing:.5em;color:#f6f8ed;text-shadow:0 1px 4px #143943a6;pointer-events:none}
.atlas-compass{top:36%;right:10%;color:#edf2e9;text-shadow:0 1px 3px #14394399;pointer-events:none}
.atlas-compass i{background:linear-gradient(#e0eeea,transparent)}
@media(min-width:1150px){
 .cultural-atlas:not(.water-closeup) .water-entries{top:auto;bottom:74px;right:calc(7% + 186px);background:transparent}
 .roam-entry{top:auto;bottom:70px;right:7%}
 .roam-entry>span,.roam-entry small{display:none}
}
@media(max-width:880px){.atlas-sea-label{display:none}}

/* City exhibition & detail editorial refinement */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.atlas-sheet-width {
  width: 100%;
  max-width: var(--container-std);
  margin-inline: auto;
  padding-inline: var(--brand-gutter);
  box-sizing: border-box;
}
.city-exhibition,
.item-detail {
  background: var(--surface-paper-warm);
  color: var(--ink-primary);
}
.city-hero {
  position: relative;
  height: clamp(300px, 38vh, 400px);
  min-height: 300px;
  border-bottom: 1px solid var(--border-subtle);
  overflow: hidden;
}
.pavilion-preview {
  display: grid;
  grid-template-columns: 55% 1fr;
  gap: 6%;
  align-items: center;
  padding-bottom: var(--sp-8);
  margin-bottom: var(--sp-8);
  border-bottom: 1px solid var(--border-subtle);
}
.preview-copy > span {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--brand-red);
  font: 15px/1.5 var(--brand-serif);
  letter-spacing: .14em;
}
.preview-copy > span::before { content: ''; width: 32px; height: 1px; background: currentColor; }
.preview-copy h3 {
  font: 400 clamp(34px, 3.5vw, 48px)/1.2 var(--brand-display);
  letter-spacing: .08em;
  margin: 12px 0;
}
.preview-copy p {
  font: 400 clamp(16px, 1.32vw, 18px)/1.85 var(--brand-serif);
  max-width: 24em;
  color: var(--ink-secondary);
  margin-bottom: 24px;
}
@media (min-width: 768px) and (max-height: 760px) {
  .city-hero { height: 260px; min-height: 0; }
  .city-hero + .city-editorial { padding-top: var(--sp-8); }
}
@media (max-width: 767px) {
  .pavilion-preview { grid-template-columns: 100%; gap: 22px; margin-bottom: 28px; padding-bottom: 28px; }
  .preview-copy h3 { margin: 6px 0 8px; font-size: 32px; }
  .preview-copy p { max-width: none; margin-bottom: 16px; line-height: 1.7; }
}
.city-hero::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(24 26 22 / 72%) 0%, rgb(24 26 22 / 26%) 55%, transparent 88%);
}
.city-hero-inner {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  pointer-events: none;
}
.city-hero-copy {
  position: static;
  max-width: 560px;
  color: #fff8e9;
  pointer-events: auto;
}
.city-hero-copy .eyebrow {
  font-size: 12px;
  letter-spacing: .16em;
  color: rgb(255 245 223 / 82%);
}
.city-hero-copy h2 {
  font: 400 clamp(48px, 6.2vw, 84px)/1.08 var(--brand-display);
  letter-spacing: .12em;
  margin: var(--sp-3) 0 var(--sp-3);
}
.city-hero-copy p {
  font: 400 clamp(17px, 1.8vw, 22px)/1.5 var(--brand-serif);
  letter-spacing: .08em;
  margin: 0;
}
.city-hero-copy > div {
  font-size: 13px;
  color: rgb(255 245 223 / 84%);
  margin-top: var(--sp-3);
  letter-spacing: .08em;
}

.city-editorial {
  padding-top: var(--sp-12);
  padding-bottom: var(--sp-16);
}
.city-intro {
  font: 400 clamp(17px, 1.7vw, 20px)/1.9 var(--brand-serif);
  color: var(--ink-primary);
  max-width: 780px;
  margin: 0 0 var(--sp-12);
  padding-left: var(--sp-6);
  border-left: 3px solid var(--brand-red);
}
.collection-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--sp-4);
  padding-bottom: var(--sp-4);
  margin-bottom: var(--sp-8);
  border-bottom: 1px solid var(--border-subtle);
  background: transparent;
}
.collection-heading .eyebrow {
  font-size: 12px;
  letter-spacing: .12em;
  color: var(--brand-deep-green);
}
.collection-heading h3 {
  font: 500 clamp(24px, 2.4vw, 30px)/1.3 var(--brand-serif);
  margin: var(--sp-2) 0 0;
  color: var(--ink-primary);
}


.featured-entry {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: var(--sp-8);
  width: 100%;
  align-items: stretch;
  text-align: left;
  margin: 0 0 var(--sp-12);
  padding: 0 0 var(--sp-8);
  border: 0;
  border-bottom: 1px solid var(--border-subtle);
  background: transparent;
}
.featured-art {
  height: auto;
  aspect-ratio: 16 / 10;
  min-height: 280px;
  background: var(--surface-inset);
  overflow: hidden;
}
.featured-copy {
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  padding: var(--sp-8);
}
.featured-copy .eyebrow {
  font-size: 12px;
  letter-spacing: .1em;
  color: var(--brand-red);
}
.featured-copy h3 {
  font: 500 clamp(26px, 2.6vw, 34px)/1.3 var(--brand-serif);
  margin: var(--sp-3) 0;
  color: var(--ink-primary);
}
.featured-copy p {
  font-size: 14px;
  line-height: 1.8;
  color: var(--ink-secondary);
  margin: 0;
}
.featured-copy ul {
  list-style: none;
  padding: 0;
  margin: var(--sp-4) 0 0;
  font-size: 13px;
  line-height: 1.9;
  color: var(--ink-muted);
}
.featured-link {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  margin-top: var(--sp-6);
  font-size: 13px;
  color: var(--brand-red);
}
.featured-link b {
  margin-left: 0;
  font-size: 15px;
  font-weight: 400;
}

.collection-filters {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--sp-3) var(--sp-4);
  margin-bottom: var(--sp-6);
}
.collection-filters > span {
  font: 600 20px/1.3 var(--brand-serif);
  color: var(--ink-primary);
  margin-right: 0;
}
.filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
.collection-filters button {
  min-height: 36px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-overlay);
  color: var(--ink-secondary);
  padding: 0 var(--sp-3);
  font-size: 13px;
  transition: color var(--duration-fast) var(--ease-ui), border-color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.collection-filters button:hover {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.collection-filters button[aria-pressed="true"] {
  background: var(--brand-jade);
  color: var(--brand-red);
  border-color: var(--brand-red);
}
.collection-filters small {
  margin-left: 4px;
  font-variant-numeric: tabular-nums;
  opacity: .85;
}

.collection-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-8) var(--sp-6);
}
.culture-entry {
  min-width: 0;
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: var(--sp-4);
  transition: border-color var(--duration-fast) var(--ease-ui);
}
.culture-entry:hover {
  border-bottom-color: var(--brand-gold);
}
.culture-entry:hover h4,
.culture-entry:hover .entry-arrow {
  color: var(--brand-red);
}
.entry-art {
  height: auto;
  aspect-ratio: 3 / 2;
  background: var(--surface-inset);
}
.entry-text {
  padding: var(--sp-4) 0 0;
}
.entry-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  margin-bottom: var(--sp-2);
}
.entry-meta {
  font-size: 12px;
  letter-spacing: .04em;
  color: var(--brand-deep-green);
}
.entry-head .entry-arrow {
  position: static;
  font-size: 14px;
  color: var(--ink-muted);
  transition: color var(--duration-fast) var(--ease-ui);
}
.entry-text h4 {
  font: 500 20px/1.35 var(--brand-serif);
  color: var(--ink-primary);
  margin: 0 0 var(--sp-2);
  transition: color var(--duration-fast) var(--ease-ui);
}
.entry-text p {
  font-size: 13px;
  line-height: 1.75;
  color: var(--ink-muted);
  margin: 0;
}

/* Clean text index for entries without photographs */
.text-extensions {
  margin-top: var(--sp-8);
}
.text-extensions-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: var(--sp-3);
  margin-bottom: var(--sp-4);
  border-bottom: 1px solid var(--border-subtle);
}
.text-extensions-head span {
  font: 600 18px/1.4 var(--brand-serif);
  color: var(--ink-primary);
}
.text-extensions-head small {
  font-size: 12px;
  color: var(--ink-muted);
}
.text-extensions-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-4) var(--sp-8);
}
.text-entry {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--sp-3);
  width: 100%;
  padding: var(--sp-4) 0;
  border: 0;
  border-bottom: 1px solid var(--border-subtle);
  background: transparent;
  text-align: left;
  color: var(--ink-primary);
}
.text-entry:hover h4,
.text-entry:hover .entry-arrow {
  color: var(--brand-red);
}
.text-entry-num {
  font: 500 14px/1.4 Georgia, serif;
  color: var(--brand-red);
  padding-top: 2px;
}
.text-entry-body h4 {
  font: 500 18px/1.4 var(--brand-serif);
  margin: 4px 0 var(--sp-2);
  transition: color var(--duration-fast) var(--ease-ui);
}
.text-entry-body p {
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-muted);
  margin: 0;
}
.text-entry .entry-arrow {
  position: static;
  font-size: 15px;
  color: var(--ink-muted);
  padding-top: 2px;
}

.city-museum-section {
  margin-top: var(--sp-12);
}

.city-journey {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: var(--sp-6);
  margin-top: var(--sp-12);
  padding-top: var(--sp-8);
  border-top: 1px solid var(--border-subtle);
}
.journey-step {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: var(--sp-3) var(--sp-4);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-overlay);
  color: var(--ink-primary);
  text-align: left;
  transition: border-color var(--duration-fast) var(--ease-ui), color var(--duration-fast) var(--ease-ui);
}
.journey-step--next {
  align-items: flex-end;
  text-align: right;
}
.journey-step small {
  font-size: 12px;
  color: var(--ink-muted);
}
.journey-step strong {
  font: 500 20px/1.3 var(--brand-serif);
}
.journey-step:hover {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.journey-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--sp-3);
}
.journey-links a {
  text-decoration: none;
}
.journey-create {
  border-color: var(--brand-red);
  color: var(--brand-red);
}

/* Detail panel refinement */
.detail-shell {
  padding-top: var(--sp-6);
  padding-bottom: var(--sp-16);
}
.detail-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
  padding-bottom: var(--sp-4);
  margin-bottom: var(--sp-8);
  border-bottom: 1px solid var(--border-subtle);
}
.detail-crumb {
  font-size: 13px;
  color: var(--ink-muted);
}
.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  gap: var(--sp-12);
  padding: 0;
}
.detail-media-col {
  position: sticky;
  top: var(--sp-6);
  align-self: start;
  display: grid;
  gap: var(--sp-3);
}
.detail-art {
  position: static;
  width: 100%;
  aspect-ratio: 4 / 3;
  max-height: min(56vh, 440px);
  height: auto;
  border: 1px solid var(--border-subtle);
  overflow: hidden;
}
.detail-gallery {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-2);
}
.detail-thumb {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 1px solid var(--border-subtle);
  background: var(--surface-overlay);
  cursor: pointer;
  overflow: hidden;
  text-align: left;
  transition: border-color var(--duration-fast) var(--ease-ui);
}
.detail-thumb.active,
.detail-thumb:hover {
  border-color: var(--brand-red);
}
.detail-thumb img {
  display: block;
  width: 100%;
  height: 76px;
  object-fit: cover;
}
.detail-thumb span {
  display: block;
  width: 100%;
  padding: 5px 8px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--ink-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.detail-thumb.active span {
  color: var(--brand-red);
  font-weight: 500;
}
.detail-observations {
  margin: var(--sp-6) 0;
  padding: var(--sp-4) var(--sp-6);
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  border-left: 3px solid var(--brand-deep-green);
}
.detail-layout .detail-observations h3 {
  margin: 0 0 var(--sp-2);
  font: 600 15px/1.4 var(--brand-serif);
  color: var(--brand-deep-green);
}
.detail-observations ul {
  margin: 0;
  padding-inline-start: 1.2em;
  display: grid;
  gap: 6px;
}
.detail-layout .detail-observations li {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--ink-primary);
}
.detail-inline-figures {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--sp-4);
  margin: var(--sp-6) 0;
}
.detail-inline-figure {
  margin: 0;
  background: var(--surface-overlay);
  border: 1px solid var(--border-subtle);
  overflow: hidden;
}
.detail-inline-figure img {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 2;
  object-fit: cover;
}
.detail-inline-figure figcaption {
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--ink-muted);
}
.water-story-media {
  margin: 10px 0 12px;
  overflow: hidden;
  border: 1px solid rgb(255 255 255 / 16%);
}
.water-story-media img {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
.water-story-tip {
  padding-top: 8px;
  border-top: 1px solid rgb(255 255 255 / 14%);
  font-size: 12.5px;
  opacity: .92;
}
.detail-layout article .eyebrow {
  font-size: 12px;
  letter-spacing: .1em;
  color: var(--brand-deep-green);
}
.detail-layout article h2 {
  font: 500 clamp(28px, 3vw, 38px)/1.3 var(--brand-serif);
  margin: var(--sp-3) 0 var(--sp-4);
  color: var(--ink-primary);
}
.detail-layout article .detail-lead {
  font: 400 18px/1.75 var(--brand-serif);
  color: var(--ink-primary);
  padding-bottom: var(--sp-4);
  margin-bottom: var(--sp-4);
  border-bottom: 1px solid var(--border-subtle);
}
.detail-layout article p {
  font-size: 14px;
  line-height: 1.85;
  color: var(--ink-secondary);
  margin-bottom: var(--sp-4);
}
.detail-layout h3 {
  font: 600 18px/1.4 var(--brand-serif);
  color: var(--ink-primary);
  margin: var(--sp-8) 0 var(--sp-3);
}
.detail-layout ol {
  padding-left: 20px;
  margin: 0;
}
.detail-layout li {
  font-size: 14px;
  line-height: 1.85;
  color: var(--ink-secondary);
  margin-bottom: var(--sp-2);
}
.detail-create-bar {
  display:flex; flex-wrap:wrap; align-items:center; gap:16px;
  margin-top: var(--sp-6);
}
.detail-create-bar a {
  text-decoration: none;
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.sources a {
  display: block;
  color: var(--brand-red);
  font-size: 13px;
  margin: var(--sp-2) 0;
  line-height: 1.6;
}
.sources small {
  display: block;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ink-muted);
}
.related {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-3);
}
.related button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  width: 100%;
  min-height: 44px;
  padding: var(--sp-2) var(--sp-3);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-overlay);
  text-align: left;
  color: var(--ink-primary);
  font-size: 13px;
}
.related button:hover {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.related span {
  float: none;
}

@media (max-width: 1023px) {
  .featured-entry { grid-template-columns: 1fr; gap: var(--sp-4); }
  .collection-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .text-extensions-grid { grid-template-columns: 1fr; }
  .city-journey { grid-template-columns: 1fr 1fr; }
  .journey-links { grid-column: 1 / -1; order: -1; }
  .detail-layout { grid-template-columns: 1fr; gap: var(--sp-8); }
  .detail-media-col { position: static; }
  .detail-art { position: static; height: 320px; }
  .related { grid-template-columns: 1fr; }
}
@media (max-width: 767px) {
  .city-hero { height: 232px; min-height: 0; }
  .city-hero-copy h2 { font-size: 46px; }
  .city-editorial { padding-top: var(--sp-8); padding-bottom: var(--sp-12); }
  .city-intro { font-size: 16px; padding-left: var(--sp-4); margin-bottom: var(--sp-8); }
  .featured-copy { padding: var(--sp-4); }
  .collection-grid { grid-template-columns: 1fr; gap: var(--sp-6); }
  .detail-crumb { display: none; }
}

/* Time-of-day atmosphere bar & solar-term popover */
.atmosphere-bar {
  position: absolute;
  top: 84px;
  right: 4%;
  z-index: 6;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  background: rgb(255 252 245 / 88%);
  backdrop-filter: blur(8px);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  box-shadow: 0 6px 20px rgb(40 43 37 / 8%);
  transition: background-color .45s ease, border-color .45s ease, color .45s ease;
}
.mood-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.mood-btn,
.shichen-btn,
.solar-trigger-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-secondary);
  font: 500 13px/1 var(--brand-serif);
  letter-spacing: .06em;
  white-space: nowrap;
  transition: background-color var(--duration-fast) var(--ease-ui), border-color var(--duration-fast) var(--ease-ui), color var(--duration-fast) var(--ease-ui);
}
.mood-btn:hover,
.shichen-btn:hover,
.solar-trigger-btn:hover {
  color: var(--brand-red);
}
.mood-btn.active {
  background: var(--brand-red);
  border-color: var(--brand-red-dark);
  color: #fff8e9;
}
.shichen-btn {
  font-size: 12px;
  padding: 0 6px;
  color: var(--brand-deep-green);
}
.shichen-btn.synced {
  color: var(--brand-red);
}
.atmosphere-sep {
  width: 1px;
  height: 15px;
  background: var(--border-subtle);
}
.solar-trigger-btn {
  padding: 0 8px 0 5px;
  color: var(--ink-primary);
}
.solar-trigger-btn.active {
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.solar-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 3px 5px;
  background: var(--brand-red);
  color: #fff8e9;
  font: 600 11px/1 var(--brand-serif);
  border-radius: var(--radius-sm);
}
.season-bar {
  position: absolute;
  top: 126px;
  right: 4%;
  z-index: 6;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: rgb(255 252 245 / 84%);
  backdrop-filter: blur(8px);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  box-shadow: 0 4px 14px rgb(40 43 37 / 6%);
  transition: background-color .45s ease, border-color .45s ease, color .45s ease;
}
.season-label {
  font: 500 11px/1 var(--brand-serif);
  color: var(--ink-muted);
  letter-spacing: .1em;
  margin-right: 4px;
}
.season-btn {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  height: 24px;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-secondary);
  font: 500 12px/1 var(--brand-serif);
  white-space: nowrap;
  transition: background-color var(--duration-fast) var(--ease-ui), border-color var(--duration-fast) var(--ease-ui), color var(--duration-fast) var(--ease-ui);
}
.season-btn small {
  font: 400 10.5px/1 var(--brand-sans);
  opacity: .75;
}
.season-btn:hover {
  color: var(--brand-red);
}
.season-btn.active {
  background: var(--brand-jade);
  border-color: var(--brand-red);
  color: var(--brand-red);
}
.season-btn--quiet {
  padding: 0 6px;
  color: var(--ink-muted);
}
.atlas-solar-popover {
  position: absolute;
  top: 164px;
  right: 4%;
  z-index: 8;
}
.mood-caption {
  position: absolute;
  top: 164px;
  right: 4%;
  z-index: 6;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  background: rgb(255 252 245 / 84%);
  backdrop-filter: blur(8px);
  border: 1px solid var(--border-subtle);
  border-left: 2px solid var(--brand-red);
  border-radius: var(--radius-sm);
  font: 12px/1.4 var(--brand-serif);
  color: var(--ink-secondary);
  animation: mood-caption-fade 2.6s cubic-bezier(.22, 1, .36, 1) forwards;
}
.mood-caption strong {
  color: var(--brand-red);
  font-weight: 600;
  letter-spacing: .08em;
}
@keyframes mood-caption-fade {
  0% { opacity: 0; transform: translateY(-6px); }
  12% { opacity: 1; transform: translateY(0); }
  80% { opacity: 1; transform: translateY(0); }
  100% { opacity: 0; transform: translateY(-4px); }
}

/* Smooth editorial color transitions across all 4 moods */
.cultural-atlas {
  transition: background-color .85s cubic-bezier(.22, 1, .36, 1), color .6s ease;
}
.atlas-heading h2,
.atlas-heading h2 em,
.atlas-heading p,
.map-instruction,
.heading-rule,
.discovery-card,
.water-entries,
.theme-row,
.atlas-footer {
  transition: background-color .7s ease, border-color .7s ease, color .55s ease;
}

/* Dawn (晨雾 · 晓岚天青) */
.atlas-mood-dawn {
  background: #dde9ec;
  color: #1f3338;
}
.atlas-mood-dawn .atlas-heading h2 { color: #1c3138; }
.atlas-mood-dawn .atlas-heading h2 em { color: #9c2d44; }
.atlas-mood-dawn .atlas-heading p,
.atlas-mood-dawn .map-instruction { color: #43626b; }
.atlas-mood-dawn .heading-rule { background: #5a828c; }
.atlas-mood-dawn .atmosphere-bar,
.atlas-mood-dawn .season-bar,
.atlas-mood-dawn .mood-caption {
  background: rgb(241 249 250 / 88%);
  border-color: #b7cfd3;
}
.atlas-mood-dawn .season-btn.active {
  background: rgb(210 232 235 / 85%);
  border-color: #4f7f88;
  color: #1f444c;
}
.atlas-mood-dawn .discovery-card {
  background: rgb(243 249 250 / 88%);
  border-color: rgb(179 203 207 / 85%);
  border-top-color: #4a7882;
}
.atlas-mood-dawn .theme-row { border-bottom-color: rgb(90 130 140 / 22%); }
.atlas-mood-dawn .water-entries { background: rgb(225 237 240 / 84%); border-bottom-color: #b7cfd3; }
@media (min-width: 1150px) {
  .atlas-mood-dawn:not(.water-closeup) .water-entries { background: transparent; }
}

/* Dusk (暮霭 · 晚霞熔金) */
.atlas-mood-dusk {
  background: #e9d6c2;
  color: #34241a;
}
.atlas-mood-dusk .atlas-heading h2 { color: #362217; }
.atlas-mood-dusk .atlas-heading h2 em { color: #a82e24; }
.atlas-mood-dusk .atlas-heading p,
.atlas-mood-dusk .map-instruction { color: #6e513e; }
.atlas-mood-dusk .heading-rule { background: #b56c35; }
.atlas-mood-dusk .atmosphere-bar,
.atlas-mood-dusk .season-bar,
.atlas-mood-dusk .mood-caption {
  background: rgb(252 241 226 / 90%);
  border-color: #d6b184;
}
.atlas-mood-dusk .season-btn.active {
  background: rgb(244 218 188 / 90%);
  border-color: #b54d2c;
  color: #962b1c;
}
.atlas-mood-dusk .mood-btn.active {
  background: #a83324;
  border-color: #872419;
  color: #fff5e4;
}
.atlas-mood-dusk .discovery-card {
  background: rgb(252 242 228 / 90%);
  border-color: rgb(212 175 132 / 85%);
  border-top-color: #b5612c;
}
.atlas-mood-dusk .discovery-heading,
.atlas-mood-dusk .discovery-heading button,
.atlas-mood-dusk .discovery-actions button,
.atlas-mood-dusk .discovery-copy > span { color: #8c532c; }
.atlas-mood-dusk .theme-row { border-bottom-color: rgb(168 112 64 / 25%); }
.atlas-mood-dusk .theme-row button { color: #5c4333; }
.atlas-mood-dusk .theme-row button.active {
  background: rgb(255 247 236 / 92%);
  color: #a82e24;
  border-color: #b84a32;
}
.atlas-mood-dusk .water-entries {
  background: rgb(241 224 203 / 86%);
  border-bottom-color: #d6b184;
  color: #7d5b44;
}
.atlas-mood-dusk .water-entries button { color: #543726; }
.atlas-mood-dusk .water-entries button:hover,
.atlas-mood-dusk .water-entries button[aria-pressed=true] { color: #a82e24; border-bottom-color: #a82e24; }
@media (min-width: 1150px) {
  .atlas-mood-dusk:not(.water-closeup) .water-entries { background: transparent; }
}

/* Night atmosphere editorial contrast adaptation (深青夜色 · 暖纸墨韵) */
.atlas-night {
  background: #101e27;
  color: #f0e7d4;
}
.atlas-night .mood-caption {
  background: rgb(17 33 42 / 88%);
  border-color: rgb(205 168 100 / 42%);
  border-left-color: #f0bc62;
  color: #d4e0de;
}
.atlas-night .mood-caption strong {
  color: #f3c168;
}
.atlas-night .atlas-heading h2 {
  color: #f5ebd6;
}
.atlas-night .atlas-heading h2 em {
  color: #f2b458;
}
.atlas-night .atlas-heading p,
.atlas-night .map-instruction {
  color: #b7ccc9;
}
.atlas-night .heading-rule {
  background: #d4b568;
}
.atlas-night .atmosphere-bar,
.atlas-night .season-bar {
  background: rgb(20 36 44 / 86%);
  border-color: rgb(180 152 98 / 42%);
  box-shadow: 0 8px 26px rgb(4 10 15 / 45%);
}
.atlas-night .season-label {
  color: #9cb4b8;
}
.atlas-night .season-btn {
  color: #cddbd8;
}
.atlas-night .season-btn:hover {
  color: #f5c36c;
}
.atlas-night .season-btn.active {
  background: rgb(212 150 63 / 22%);
  border-color: #e5ad54;
  color: #f5c36c;
}
.atlas-night .mood-btn,
.atlas-night .shichen-btn,
.atlas-night .solar-trigger-btn {
  color: #d6dfd8;
}
.atlas-night .mood-btn:hover,
.atlas-night .shichen-btn:hover,
.atlas-night .solar-trigger-btn:hover {
  color: #f5c36c;
}
.atlas-night .mood-btn.active {
  background: #d4963f;
  border-color: #f0be6a;
  color: #162127;
}
.atlas-night .shichen-btn.synced {
  color: #f5c36c;
}
.atlas-night .atmosphere-sep {
  background: rgb(180 152 98 / 34%);
}
.atlas-night .solar-trigger-btn.active {
  border-color: #f0be6a;
  color: #f5c36c;
}
.atlas-night .water-entries {
  background: rgb(20 36 44 / 86%);
  color: #9fb8bc;
  border-bottom-color: rgb(180 152 98 / 36%);
}
@media (min-width: 1150px) {
  .atlas-night:not(.water-closeup) .water-entries {
    background: transparent;
  }
}
.atlas-night .water-entries button {
  color: #dde6df;
}
.atlas-night .water-entries button:hover,
.atlas-night .water-entries button[aria-pressed=true] {
  color: #f5c36c;
  border-bottom-color: #f5c36c;
}
.atlas-night .discovery-card {
  background: rgb(21 37 45 / 88%);
  border-color: rgb(180 152 98 / 40%);
  border-top-color: #e5ad54;
  box-shadow: 0 12px 30px rgb(4 10 15 / 42%);
}
.atlas-night .discovery-heading,
.atlas-night .discovery-heading button,
.atlas-night .discovery-actions button,
.atlas-night .discovery-copy > span {
  color: #d9c496;
}
.atlas-night .discovery-copy h3 {
  color: #f5ecd8;
}
.atlas-night .discovery-copy p {
  color: #b5c6c4;
}
.atlas-night .discovery-open span,
.atlas-night .discovery-card button:hover,
.atlas-night .discovery-actions button.discovery-located {
  color: #f5c36c;
}
.atlas-night .theme-row {
  border-bottom-color: rgb(180 152 98 / 28%);
}
.atlas-night .theme-label,
.atlas-night .atlas-footer,
.atlas-night .atlas-footer .water-credit,
.atlas-night .roam-entry > span,
.atlas-night .roam-entry small {
  color: #a8bec0;
}
.atlas-night .theme-row button {
  color: #d3dfd9;
}
.atlas-night .theme-row button:hover {
  border-color: rgb(212 181 104 / 52%);
}
.atlas-night .theme-row button.active {
  background: rgb(24 44 54 / 92%);
  color: #f5c36c;
  border-color: #e5ad54;
}
.atlas-night .atlas-footer button {
  color: #f5c36c;
}
.atlas-night .city-index-panel {
  background: rgb(20 36 44 / 95%);
  border-color: rgb(180 152 98 / 48%);
}
.atlas-night .city-index-panel button {
  color: #ede4d0;
}
.atlas-night .city-index-panel small {
  color: #b7c4ba;
}
.atlas-night .theme-stories button {
  color: #dde5dc;
  border-bottom-color: rgb(180 152 98 / 24%);
}
.atlas-night .theme-stories button > span,
.atlas-night .theme-stories .eyebrow {
  color: #f5c36c;
}
.atlas-night .atlas-sea-label {
  color: #b4d2db;
  text-shadow: 0 1px 6px rgb(5 14 20 / 85%);
}
.atlas-night .water-story {
  background: rgb(21 37 45 / 94%);
  border-color: rgb(180 152 98 / 42%);
  color: #f0e7d4;
}
.atlas-night .water-story h2 { color: #f5ebd6; }
.atlas-night .water-story h3,
.atlas-night .water-story a { color: #f5c36c; }
.atlas-night .water-story p,
.atlas-night .water-story .water-story-credit { color: #bdd0cf; }

@media (max-width: 1149px) and (min-width: 721px) {
  .cultural-atlas:not(.water-closeup) .water-entries {
    top: 168px;
    right: 4%;
  }
  .roam-entry {
    top: 222px;
  }
}
@media (max-width: 720px) {
  .atlas-heading {
    top: 74px;
  }
  .atlas-heading h2 {
    margin: 2px 0 4px;
  }
  .atlas-heading p {
    margin: 0;
  }
  .atmosphere-bar {
    top: 146px;
    left: 6%;
    right: 6%;
    display: flex;
    justify-content: space-between;
    max-width: calc(100% - 12%);
    overflow-x: auto;
    padding: 4px 6px;
    gap: 4px;
    scrollbar-width: none;
  }
  .atmosphere-bar::-webkit-scrollbar,
  .season-bar::-webkit-scrollbar { display: none; }
  .season-bar {
    top: 184px;
    left: 6%;
    right: 6%;
    display: flex;
    justify-content: space-between;
    max-width: calc(100% - 12%);
    overflow-x: auto;
    padding: 3px 6px;
    gap: 3px;
    scrollbar-width: none;
  }
  .season-btn small {
    display: none;
  }
  .mood-btn,
  .shichen-btn,
  .solar-trigger-btn {
    height: 26px;
    padding: 0 6px;
    font-size: 12px;
  }
  .water-entries {
    top: 222px;
  }
  .roam-entry {
    top: 220px;
  }
  .atlas-solar-popover {
    top: 220px;
    left: 6%;
    right: 6%;
  }
  .atlas-solar-popover :deep(.slip-sheet) {
    width: 100%;
  }
}
@media (max-width: 440px) {
  .shichen-btn,
  .mood-group + .atmosphere-sep {
    display: none;
  }
}
@media (max-width: 720px) {
  .mood-caption {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .cultural-atlas,
  .atlas-heading h2,
  .atlas-heading h2 em,
  .atlas-heading p,
  .map-instruction,
  .heading-rule,
  .discovery-card,
  .water-entries,
  .theme-row,
  .atlas-footer,
  .atmosphere-bar {
    transition: none;
  }
  .mood-caption { animation: none; }
}
</style>
