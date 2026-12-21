<script setup>
defineProps({ media: { type: Object, required: true } })
</script>

<template>
  <figure>
    <img v-media-guard :src="media.src" :alt="media.alt" loading="lazy">
    <figcaption v-if="media.credit">
      {{ media.alt }} · {{ media.credit }}
      <a v-if="media.sourceUrl" :href="media.sourceUrl" target="_blank" rel="noopener noreferrer">图片来源</a>
      <a v-if="media.licenseUrl" :href="media.licenseUrl" target="_blank" rel="noopener noreferrer">{{ media.license }}</a>
      <span v-else>{{ media.license }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
figure { margin: 0; min-width: 0; }
img { display: block; width: 100%; max-height: 300px; object-fit: contain; }
figcaption { margin-top: 6px; font: 12px/1.7 var(--brand-sans); color: #6d6556; overflow-wrap: anywhere; }
a { color: var(--brand-deep-green); margin-inline-start: 6px; }
</style>
