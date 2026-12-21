<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import SiteFooter from '@/components/SiteFooter.vue'
import SiteNavigation from '@/components/SiteNavigation.vue'

const route = useRoute()
const isHome = computed(() => route.path === '/')
const isWorkspace = computed(() => route.matched[0]?.path === '/design')
</script>

<template>
  <SiteNavigation />
  <div class="site-layout" :class="{ 'site-layout--home': isHome, 'site-layout--workspace': isWorkspace }">
    <div class="site-content">
      <RouterView v-slot="{ Component }">
        <Transition name="page-transition" mode="out-in">
          <component :is="Component" :key="route.meta.pavilion ? route.path : undefined" />
        </Transition>
      </RouterView>
    </div>
    <SiteFooter v-if="!isHome" :compact="isWorkspace" />
  </div>
</template>

<style scoped>
.site-layout {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
}

.site-layout--home,
.site-layout--home > .site-content {
  display: contents;
}

.site-content { flex: 1; }

.site-layout--workspace {
  box-sizing: border-box;
  height: 100dvh;
  min-height: 380px;
  padding-top: var(--brand-nav-height);
}

.site-layout--workspace > .site-content {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
</style>
