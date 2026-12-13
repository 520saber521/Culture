<script setup>
import { computed, ref, watch } from 'vue'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'

const props = defineProps({
  modelValue: Boolean,
  src: { type: String, default: '' },
  title: { type: String, default: '江苏文创作品' },
})
const emit = defineEmits(['update:modelValue'])

const open = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const carriers = [
  { id: 'fan', name: '江南折扇', note: '竹骨宣纸扇面 · 适合花鸟山水与纹样' },
  { id: 'tote', name: '棉麻托特包', note: '本白帆布印制 · 适合方正构图与印染' },
  { id: 'bookmark', name: '宣纸书签', note: '竖版流苏题签 · 适合局部细景与题字' },
  { id: 'frame', name: '实木装裱画框', note: '暖白卡纸装裱 · 保留原作完整比例' },
]

const activeCarrier = ref('fan')
const scale = ref(108)
const offsetX = ref(0)
const offsetY = ref(0)

const currentCarrier = computed(() => carriers.find(c => c.id === activeCarrier.value) || carriers[0])
const artStyle = computed(() => ({
  transform: `translate(${offsetX.value}%, ${offsetY.value}%) scale(${scale.value / 100})`,
}))

function resetTransform() {
  scale.value = 108
  offsetX.value = 0
  offsetY.value = 0
}

watch(() => props.src, resetTransform)
</script>

<template>
  <el-dialog v-model="open" title="文创样机实时预览" width="min(860px, calc(100vw - 32px))" destroy-on-close>
    <div class="mockup-layout">
      <div class="mockup-stage" :class="`carrier-${activeCarrier}`">
        <!-- 1. 江南折扇 -->
        <div v-if="activeCarrier === 'fan'" class="fan-stage">
          <svg viewBox="0 0 460 320" class="fan-svg" role="img" :aria-label="`${title}折扇样机预览`">
            <defs>
              <clipPath id="js-fan-leaf">
                <path d="M 42 152 A 210 210 0 0 1 418 152 L 326 238 A 104 104 0 0 0 134 238 Z" />
              </clipPath>
              <linearGradient id="js-fan-pleat" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#282B25" stop-opacity="0.16" />
                <stop offset="8%" stop-color="#FFFFFF" stop-opacity="0.12" />
                <stop offset="16%" stop-color="#282B25" stop-opacity="0.12" />
                <stop offset="25%" stop-color="#FFFFFF" stop-opacity="0.10" />
                <stop offset="33%" stop-color="#282B25" stop-opacity="0.12" />
                <stop offset="42%" stop-color="#FFFFFF" stop-opacity="0.08" />
                <stop offset="50%" stop-color="#282B25" stop-opacity="0.12" />
                <stop offset="58%" stop-color="#FFFFFF" stop-opacity="0.08" />
                <stop offset="67%" stop-color="#282B25" stop-opacity="0.12" />
                <stop offset="75%" stop-color="#FFFFFF" stop-opacity="0.10" />
                <stop offset="84%" stop-color="#282B25" stop-opacity="0.12" />
                <stop offset="92%" stop-color="#FFFFFF" stop-opacity="0.10" />
                <stop offset="100%" stop-color="#282B25" stop-opacity="0.16" />
              </linearGradient>
            </defs>
            <!-- Bamboo ribs -->
            <g stroke="#B38F5A" stroke-width="4" stroke-linecap="round" opacity="0.9">
              <line x1="230" y1="292" x2="136" y2="236" />
              <line x1="230" y1="292" x2="162" y2="226" />
              <line x1="230" y1="292" x2="195" y2="220" />
              <line x1="230" y1="292" x2="230" y2="218" />
              <line x1="230" y1="292" x2="265" y2="220" />
              <line x1="230" y1="292" x2="298" y2="226" />
              <line x1="230" y1="292" x2="324" y2="236" />
            </g>
            <!-- Outer guards -->
            <path d="M 230 294 L 40 152" stroke="#8F6A3B" stroke-width="7" stroke-linecap="round" />
            <path d="M 230 294 L 420 152" stroke="#8F6A3B" stroke-width="7" stroke-linecap="round" />
            <!-- Fan paper leaf -->
            <g clip-path="url(#js-fan-leaf)">
              <rect x="30" y="20" width="400" height="230" fill="#FAF6EB" />
              <foreignObject x="30" y="20" width="400" height="230">
                <div xmlns="http://www.w3.org/1999/xhtml" class="fan-art-wrap">
                  <img :src="src" :alt="title" :style="artStyle" />
                </div>
              </foreignObject>
              <rect x="30" y="20" width="400" height="230" fill="url(#js-fan-pleat)" />
            </g>
            <path d="M 42 152 A 210 210 0 0 1 418 152 L 326 238 A 104 104 0 0 0 134 238 Z" fill="none" stroke="#C8B698" stroke-width="1.5" />
            <!-- Rivet & tassel -->
            <circle cx="230" cy="292" r="7" fill="#6F4E29" stroke="#E0BCA1" stroke-width="2" />
            <line x1="230" y1="299" x2="230" y2="316" stroke="#AD2440" stroke-width="3" stroke-linecap="round" />
          </svg>
        </div>

        <!-- 2. 棉麻托特包 -->
        <div v-else-if="activeCarrier === 'tote'" class="tote-stage">
          <div class="tote-handles" aria-hidden="true"><span></span><span></span></div>
          <div class="tote-body">
            <div class="tote-print-area">
              <img :src="src" :alt="title" :style="artStyle" />
            </div>
            <div class="tote-footer">
              <span>江苏文创</span>
              <small>{{ title.slice(0, 14) }}</small>
            </div>
          </div>
        </div>

        <!-- 3. 宣纸题签书签 -->
        <div v-else-if="activeCarrier === 'bookmark'" class="bookmark-stage">
          <div class="bookmark-tassel" aria-hidden="true"><i></i><span></span></div>
          <div class="bookmark-card">
            <div class="bookmark-hole" aria-hidden="true"></div>
            <div class="bookmark-art">
              <img :src="src" :alt="title" :style="artStyle" />
            </div>
            <div class="bookmark-label">
              <strong>{{ title.slice(0, 10) }}</strong>
              <span class="bookmark-seal">江<br>苏</span>
            </div>
          </div>
        </div>

        <!-- 4. 实木装裱画框 -->
        <div v-else class="frame-stage">
          <div class="frame-outer">
            <div class="frame-mat">
              <div class="frame-window">
                <img :src="src" :alt="title" :style="artStyle" />
              </div>
              <div class="frame-caption">
                <span>{{ title }}</span>
                <small>江苏文创 · 造物手帖</small>
              </div>
            </div>
          </div>
        </div>

        <p class="stage-caption">{{ currentCarrier.name }} · {{ currentCarrier.note }}</p>
      </div>

      <aside class="mockup-controls">
        <div class="control-block">
          <h3>选择文创载体</h3>
          <div class="carrier-list">
            <button
              v-for="item in carriers"
              :key="item.id"
              type="button"
              class="carrier-btn"
              :class="{ active: activeCarrier === item.id }"
              :aria-pressed="activeCarrier === item.id"
              @click="activeCarrier = item.id"
            >
              <strong>{{ item.name }}</strong>
              <small>{{ item.note }}</small>
            </button>
          </div>
        </div>

        <div class="control-block">
          <div class="control-head">
            <h3>构图微调</h3>
            <button type="button" class="ui-btn-text" @click="resetTransform">重置</button>
          </div>
          <label class="range-field">
            <span>画面缩放 <b>{{ scale }}%</b></span>
            <input v-model.number="scale" type="range" min="80" max="160" step="2" />
          </label>
          <label class="range-field">
            <span>水平移动 <b>{{ offsetX }}%</b></span>
            <input v-model.number="offsetX" type="range" min="-30" max="30" step="1" />
          </label>
          <label class="range-field">
            <span>垂直移动 <b>{{ offsetY }}%</b></span>
            <input v-model.number="offsetY" type="range" min="-30" max="30" step="1" />
          </label>
        </div>

        <p class="mockup-tip">预览用于辅助评估纹样与构图在不同器物上的呈现效果，不改变原始作品文件。</p>
      </aside>
    </div>
  </el-dialog>
</template>

<style scoped>
.mockup-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) 260px;
  gap: var(--sp-6);
  align-items: start;
}
.mockup-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  padding: var(--sp-6);
  background: var(--surface-paper-warm) url('/paper-grain.svg');
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
}
.stage-caption {
  margin: var(--sp-4) 0 0;
  font-size: 12px;
  color: var(--ink-muted);
}

/* 1. Fan */
.fan-stage { width: 100%; max-width: 460px; }
.fan-svg { display: block; width: 100%; height: auto; filter: drop-shadow(0 10px 18px rgb(40 43 37 / 14%)); }
.fan-art-wrap { width: 100%; height: 100%; overflow: hidden; display: grid; place-items: center; }
.fan-art-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }

/* 2. Tote Bag */
.tote-stage { display: flex; flex-direction: column; align-items: center; padding: var(--sp-2) 0; }
.tote-handles {
  width: 112px;
  height: 54px;
  display: flex;
  justify-content: space-between;
  margin-bottom: -4px;
}
.tote-handles span {
  width: 100%;
  height: 100%;
  border: 8px solid #d9cfb8;
  border-bottom: 0;
  border-radius: 56px 56px 0 0;
}
.tote-handles span:last-child { display: none; }
.tote-body {
  width: 248px;
  padding: 24px 20px 18px;
  background: linear-gradient(180deg, #f6f1e4 0%, #ede4d1 100%);
  border: 1px solid #d3c6ae;
  border-radius: 2px 2px 10px 10px;
  box-shadow: 0 12px 24px rgb(40 43 37 / 12%);
}
.tote-print-area {
  width: 100%;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border: 1px solid rgb(40 43 37 / 12%);
  background: #faf6ec;
}
.tote-print-area img { width: 100%; height: 100%; object-fit: cover; display: block; mix-blend-mode: multiply; }
.tote-footer {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 12px;
  padding-top: 8px;
  border-top: 1px solid #d3c6ae;
  font: 500 12px/1.3 var(--brand-serif);
  color: var(--ink-secondary);
}
.tote-footer small { font-family: var(--brand-sans); font-size: 12px; color: var(--ink-muted); }

/* 3. Bookmark */
.bookmark-stage { display: flex; flex-direction: column; align-items: center; }
.bookmark-tassel { display: flex; flex-direction: column; align-items: center; margin-bottom: -8px; z-index: 2; }
.bookmark-tassel i { display: block; width: 2px; height: 22px; background: var(--brand-red); }
.bookmark-tassel span { display: block; width: 10px; height: 10px; border-radius: 50%; background: var(--brand-red); border: 2px solid #e0bca1; }
.bookmark-card {
  width: 152px;
  padding: 16px 10px 12px;
  background: #fdf9ef;
  border: 1px solid #c9ba9e;
  border-radius: 3px;
  box-shadow: 0 12px 24px rgb(40 43 37 / 14%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.bookmark-hole { width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid #b8a686; background: var(--surface-paper-warm); }
.bookmark-art { width: 100%; height: 224px; overflow: hidden; border: 1px solid #dcd0ba; background: #eee7d9; }
.bookmark-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.bookmark-label {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid #dcd0ba;
}
.bookmark-label strong { font: 500 13px/1.3 var(--brand-serif); color: var(--ink-primary); }
.bookmark-seal {
  width: 22px;
  height: 24px;
  display: grid;
  place-items: center;
  background: var(--brand-red);
  color: #fff8e9;
  font: 500 9px/1 var(--brand-serif);
  border-radius: 1px;
  flex-shrink: 0;
}

/* 4. Framed Print */
.frame-stage { width: 100%; max-width: 380px; }
.frame-outer {
  padding: 14px;
  background: linear-gradient(135deg, #5a432d 0%, #3d2c1c 100%);
  border-radius: 2px;
  box-shadow: 0 14px 28px rgb(40 43 37 / 18%);
}
.frame-mat {
  padding: 20px 20px 14px;
  background: #fbf8ef;
  border: 1px solid #d5cab5;
}
.frame-window {
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border: 1px solid #cec2ab;
  background: #eee7d9;
}
.frame-window img { width: 100%; height: 100%; object-fit: cover; display: block; }
.frame-caption {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 10px;
  font: 500 13px/1.3 var(--brand-serif);
  color: var(--ink-primary);
}
.frame-caption small { font-family: var(--brand-sans); font-size: 12px; color: var(--ink-muted); }

/* Controls */
.mockup-controls { display: grid; gap: var(--sp-6); }
.control-block h3 { margin: 0 0 var(--sp-3); font: 600 15px/1.4 var(--brand-serif); color: var(--ink-primary); }
.control-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: var(--sp-3); }
.control-head h3 { margin: 0; }
.carrier-list { display: grid; gap: var(--sp-2); }
.carrier-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  width: 100%;
  padding: var(--sp-3);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  text-align: left;
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-ui), background-color var(--duration-fast) var(--ease-ui);
}
.carrier-btn strong { font: 500 14px/1.3 var(--brand-serif); color: var(--ink-primary); }
.carrier-btn small { font-size: 12px; color: var(--ink-muted); }
.carrier-btn:hover { border-color: var(--brand-red); }
.carrier-btn.active { background: var(--brand-jade); border-color: var(--brand-red); }
.carrier-btn.active strong { color: var(--brand-red); }

.range-field { display: grid; gap: 6px; margin-bottom: var(--sp-3); font-size: 12px; color: var(--ink-secondary); }
.range-field span { display: flex; justify-content: space-between; }
.range-field b { font-weight: 500; font-variant-numeric: tabular-nums; color: var(--ink-primary); }
.range-field input { width: 100%; accent-color: var(--brand-red); }
.mockup-tip { margin: 0; font-size: 12px; line-height: 1.65; color: var(--ink-muted); }

@media (max-width: 767px) {
  .mockup-layout { grid-template-columns: 1fr; }
  .mockup-stage { min-height: 320px; padding: var(--sp-4); }
}
</style>
