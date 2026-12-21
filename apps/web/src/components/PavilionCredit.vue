<script setup>
defineProps({ media: { type: Object, required: true } })
</script>

<template>
  <a v-if="media.sourceUrl" :href="media.sourceUrl" target="_blank" rel="noopener">{{ media.credit }}</a>
  <span v-else>{{ media.credit }}</span>
  <template v-if="media.license">
    · <a v-if="media.licenseUrl" :href="media.licenseUrl" target="_blank" rel="noopener">{{ media.license }}</a>
    <span v-else>{{ media.license }}</span>
  </template>
</template>
