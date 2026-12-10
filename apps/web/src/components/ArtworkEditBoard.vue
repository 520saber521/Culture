<script setup>
import { computed, ref } from 'vue'
import { ElDialog } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import BrandButton from './BrandButton.vue'

const props = defineProps({
  draft: { type: Object, required: true },
})
const emit = defineEmits(['close', 'apply'])

const operations = [
  { id: 'custom', label: '自定义', hint: '例如，把右下角的云纹改成淡青色。' },
  { id: 'replace', label: '替换', hint: '例如，把白瓷茶杯换成宜兴紫砂壶。' },
  { id: 'remove', label: '移除', hint: '例如，去掉多余印章，用周围纹理填补。' },
  { id: 'recolor', label: '调色', hint: '例如，改成暖茶色，保留纹样和光影。' },
]
const operation = ref(props.draft.operation || 'custom')
const instruction = ref(props.draft.instruction || '')
const dimensions = ref(null)
const imageError = ref(false)
const region = ref(props.draft.region || null)
const pastRegions = ref([])
const drag = ref(null)
const operationLabel = computed(() => operations.find(item => item.id === operation.value))
const currentBox = computed(() => {
  if (!drag.value) return region.value
  const { start, end } = drag.value
  return [Math.min(start.x, end.x), Math.min(start.y, end.y), Math.max(start.x, end.x), Math.max(start.y, end.y)]
})
const selectionStyle = computed(() => {
  if (!currentBox.value) return null
  const [left, top, right, bottom] = currentBox.value.map(point => point / 9.99)
  return {
    left: `${left}%`,
    top: `${top}%`,
    width: `${right - left}%`,
    height: `${bottom - top}%`,
  }
})
const canApply = computed(() => !drag.value && dimensions.value && !imageError.value &&
  (instruction.value.trim() || (operation.value === 'remove' && region.value)))

function imageLoaded(event) {
  const { naturalWidth, naturalHeight } = event.currentTarget
  dimensions.value = { width: naturalWidth, height: naturalHeight }
}

function pointInImage(event) {
  const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
  return {
    x: Math.max(0, Math.min(999, Math.round((event.clientX - left) * 1000 / width))),
    y: Math.max(0, Math.min(999, Math.round((event.clientY - top) * 1000 / height))),
  }
}

function changeRegion(box) {
  pastRegions.value.push(region.value)
  region.value = box
}

function startRegion(event) {
  if (!dimensions.value || drag.value || event.button !== 0 || !event.isPrimary) return
  const start = pointInImage(event)
  event.currentTarget.setPointerCapture(event.pointerId)
  drag.value = { id: event.pointerId, start, end: start }
}

function moveRegion(event) {
  if (drag.value?.id === event.pointerId) drag.value.end = pointInImage(event)
}

function finishRegion(event) {
  if (drag.value?.id !== event.pointerId) return
  moveRegion(event)
  const [left, top, right, bottom] = currentBox.value
  if (right - left >= 12 && bottom - top >= 12) changeRegion([left, top, right, bottom])
  drag.value = null
}

function cancelRegion(event) {
  if (drag.value?.id === event.pointerId) drag.value = null
}

function keyboardRegion(event) {
  if (!dimensions.value || drag.value) return
  if (event.key === 'Enter' && !region.value) {
    event.preventDefault()
    changeRegion([250, 250, 749, 749])
    return
  }
  const direction = { ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1] }[event.key]
  if (!direction || !region.value) return
  event.preventDefault()
  const [left, top, right, bottom] = region.value
  const [x, y] = direction.map(value => value * 16)
  if (event.shiftKey) {
    const endX = Math.max(left + 12, Math.min(999, right + x))
    const endY = Math.max(top + 12, Math.min(999, bottom + y))
    if (endX !== right || endY !== bottom) changeRegion([left, top, endX, endY])
    return
  }
  const dx = Math.max(-left, Math.min(999 - right, x))
  const dy = Math.max(-top, Math.min(999 - bottom, y))
  if (dx || dy) changeRegion([left + dx, top + dy, right + dx, bottom + dy])
}

function apply() {
  if (!canApply.value) return
  const target = region.value ? '选区' : '原图'
  const details = instruction.value.trim()
  const prefix = {
    custom: '',
    replace: `替换${target}中的指定内容。`,
    remove: `移除${target}内的指定元素，用周边背景自然填补。`,
    recolor: `调整${target}色彩，保持原有纹样和光影。`,
  }[operation.value]
  const { width, height } = dimensions.value
  emit('apply', {
    prompt: prefix + details,
    instruction: details,
    operation: operation.value,
    region: region.value,
    referenceSize: `${width}x${height}`,
  })
}
</script>

<template>
  <el-dialog
    :model-value="true"
    class="artwork-edit-dialog"
    title="编辑画板"
    width="min(1040px, calc(100vw - 24px))"
    align-center
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="value => { if (!value) emit('close') }"
  >
    <form class="editor-layout" @submit.prevent="apply">
      <div class="editor-preview">
        <div class="editor-surface">
          <div
            class="editor-image"
            :style="{ '--image-ratio': dimensions ? dimensions.width / dimensions.height : 1 }"
            role="group"
            tabindex="0"
            aria-label="原图编辑区域"
            aria-describedby="editor-selection-hint"
            @pointerdown="startRegion"
            @pointermove="moveRegion"
            @pointerup="finishRegion"
            @pointercancel="cancelRegion"
            @lostpointercapture="cancelRegion"
            @keydown="keyboardRegion"
          >
            <img v-media-guard loading="lazy"
              v-show="!imageError"
              :src="draft.image"
              alt="待编辑原图"
              draggable="false"
              @load="imageLoaded"
              @error="imageError = true"
            >
            <div v-if="selectionStyle" class="editor-selection" :style="selectionStyle" aria-hidden="true">
              <span></span><span></span><span></span><span></span>
            </div>
          </div>
          <p v-if="imageError" class="editor-image-error" role="alert">原图加载失败，请关闭画板后重新打开。</p>
          <p v-else-if="!dimensions" class="editor-image-error" role="status">正在加载原图…</p>
        </div>
        <div class="editor-selection-bar">
          <p id="editor-selection-hint" aria-live="polite">
            {{ region ? '已框选局部' : '拖动框选局部，留空编辑整图' }}
            <span class="editor-keyboard-hint">。键盘按 Enter 创建选框，方向键移动，Shift 加方向键调整大小。</span>
          </p>
          <div class="editor-selection-actions">
            <button type="button" :disabled="!pastRegions.length" @click="region = pastRegions.pop()">撤销</button>
            <button type="button" :disabled="!region" @click="changeRegion(null)">清除选框</button>
          </div>
        </div>
      </div>

      <div class="editor-controls">
        <fieldset>
          <legend>编辑方式</legend>
          <div class="editor-operations">
            <label v-for="option in operations" :key="option.id" :class="{ selected: operation === option.id }">
              <input v-model="operation" type="radio" name="artwork-edit-operation" :value="option.id">
              {{ option.label }}
            </label>
          </div>
        </fieldset>
        <label for="artwork-edit-instruction" class="editor-field-label">修改要求</label>
        <textarea
          id="artwork-edit-instruction"
          v-model="instruction"
          rows="4"
          maxlength="1950"
          :placeholder="operationLabel.hint"
        ></textarea>
        <p v-if="draft.question" class="editor-question" role="status">{{ draft.question }}</p>
        <div class="editor-submit-row">
          <BrandButton type="submit" :disabled="!canApply">开始创作</BrandButton>
          <p>修改结果保存为新画稿版本。</p>
        </div>
      </div>
    </form>
  </el-dialog>
</template>

<style scoped>
:global(.artwork-edit-dialog) {
  --el-dialog-bg-color: var(--brand-overlay);
  --el-dialog-padding-primary: clamp(14px, 2.4vw, 28px);
  --el-dialog-border-radius: 4px;
  max-height: calc(100dvh - 24px);
  overflow-y: auto;
  border: 1px solid var(--brand-line);
}
:global(.artwork-edit-dialog .el-dialog__header) {
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--brand-line);
}
:global(.artwork-edit-dialog .el-dialog__title) {
  color: var(--brand-ink);
  font: 600 22px var(--brand-serif);
}
.editor-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(230px, 0.43fr);
  gap: clamp(16px, 3vw, 30px);
  color: var(--brand-ink);
  font-family: var(--brand-sans);
}
.editor-preview, .editor-controls { min-width: 0; }
.editor-surface {
  --image-max-height: min(54dvh, 540px);
  min-height: 160px;
  display: grid;
  place-items: center;
  position: relative;
  padding: 10px;
  background: #e6e8e0;
  border: 1px solid var(--brand-line);
}
.editor-image {
  position: relative;
  width: min(100%, calc(var(--image-ratio) * var(--image-max-height)));
  overflow: hidden;
  line-height: 0;
  cursor: crosshair;
  user-select: none;
  touch-action: none;
}
.editor-image img { display: block; width: 100%; height: auto; pointer-events: none; }
.editor-image:focus-visible { outline: 2px solid var(--brand-red); outline-offset: -2px; }
.editor-selection {
  position: absolute;
  border: 1px solid #fffafb;
  outline: 1px solid var(--brand-red);
  box-shadow: 0 0 0 150vmax rgb(31 36 28 / 44%);
  pointer-events: none;
}
.editor-selection span {
  position: absolute;
  width: 8px;
  height: 8px;
  background: #fffafb;
  border: 1px solid var(--brand-red);
  transform: translate(-50%, -50%);
}
.editor-selection span:nth-child(2) { left: 100%; }
.editor-selection span:nth-child(3) { top: 100%; }
.editor-selection span:nth-child(4) { left: 100%; top: 100%; }
.editor-image-error { position: absolute; margin: 0; padding: 10px; }
.editor-selection-bar, .editor-selection-actions { display: flex; align-items: center; gap: 8px; }
.editor-selection-bar { justify-content: space-between; flex-wrap: wrap; padding-top: 6px; }
.editor-selection-bar p, .editor-submit-row p { margin: 0; color: var(--brand-muted); font-size: 12px; }
.editor-keyboard-hint { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.editor-selection-actions button {
  padding: 0 10px;
  min-height: 36px;
  border: 1px solid var(--brand-line);
  background: transparent;
  color: var(--brand-ink);
  cursor: pointer;
}
.editor-selection-actions button:disabled { cursor: default; color: var(--brand-muted); opacity: 0.58; }
.editor-controls { display: flex; flex-direction: column; }
.editor-controls fieldset { margin: 0 0 22px; padding: 0; border: 0; }
.editor-controls legend, .editor-field-label { font: 600 15px var(--brand-serif); margin-bottom: 8px; }
.editor-operations { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.editor-operations label {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  min-height: 42px;
  border: 1px solid var(--brand-line);
  background: var(--brand-surface);
  cursor: pointer;
}
.editor-operations label.selected { border-color: var(--brand-red); color: var(--brand-red); }
.editor-operations input { margin: 0; accent-color: var(--brand-red); }
.editor-controls textarea {
  width: 100%;
  min-height: 104px;
  box-sizing: border-box;
  padding: 10px;
  resize: vertical;
  font: inherit;
  line-height: 1.6;
  background: var(--brand-surface);
  color: var(--brand-ink);
  border: 1px solid var(--brand-line);
}
.editor-question { border-left: 2px solid var(--brand-red); padding-left: 10px; color: var(--brand-red-dark); }
.editor-submit-row { margin-top: auto; display: grid; gap: 8px; padding-top: 20px; }
.editor-submit-row :deep(.brand-button) { min-height: 44px; }
@media (max-width: 680px) {
  .editor-layout { grid-template-columns: 1fr; gap: 12px; }
  .editor-surface { --image-max-height: min(42dvh, 360px); }
  .editor-controls fieldset { margin-bottom: 12px; }
  .editor-operations { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .editor-operations label { padding: 0 4px; gap: 4px; justify-content: center; }
  .editor-controls textarea { min-height: 76px; }
  .editor-submit-row { padding-top: 12px; }
}
</style>
