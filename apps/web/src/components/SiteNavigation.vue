<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElAvatar, ElDropdown, ElDropdownItem, ElDropdownMenu, ElMessage } from 'element-plus'
import 'element-plus/es/components/avatar/style/css'
import 'element-plus/es/components/dropdown/style/css'
import 'element-plus/es/components/message/style/css'
import { removeToken } from '@/utils/api'
import BrandButton from './BrandButton.vue'
import GlobalSearchModal from './GlobalSearchModal.vue'
const router = useRouter()
const route = useRoute()
const homeSection = ref(0)
const atlasMood = ref(null)
const scrolled = ref(false)
const searchOpen = ref(false)
const transparent = computed(() => route.matched.length > 0 && route.path === '/' && homeSection.value === 0 && !scrolled.value)
const activeAtlasMood = computed(() => (route.path === '/' && !transparent.value ? atlasMood.value : null))
function handleScroll() { scrolled.value = window.scrollY > 10 }
function handleHomeSection(event) {
  homeSection.value = Number(event.detail?.index || 0)
  if (homeSection.value === 0 || event.detail?.id === 'leave') atlasMood.value = null
}
function handleAtlasMood(event) {
  atlasMood.value = event.detail?.active ? event.detail.mood : null
}
watch(() => route.path, (path) => {
  homeSection.value = 0
  if (path !== '/') atlasMood.value = null
  handleScroll()
})
onMounted(() => {
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('home-section-change', handleHomeSection)
  window.addEventListener('atlas-mood-change', handleAtlasMood)
})
onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('home-section-change', handleHomeSection)
  window.removeEventListener('atlas-mood-change', handleAtlasMood)
})
const menu = [
  { title: '首页', to: '/', paths: ['/'] },
  { title: '走进江苏', to: '/culture', paths: ['/pavilion', '/passport', '/culture', '/feiyi', '/intangible-heritage', '/celebrities', '/traditional-arts', '/gallery'] },
  { title: '文化动态', to: '/news', paths: ['/news'] },
  { title: '参与创作', to: '/design', paths: ['/design'] }
]

function isMenuActive(item) {
  return item.paths.includes(route.meta.pavilion ? '/culture' : route.path)
}

const isLogin = ref(false)
const username = ref('')
const avatar = ref('')
const accountName = computed(() => username.value.trim())

function updateUserInfo() {
  isLogin.value = localStorage.getItem('isLogin') === 'true'
  username.value = localStorage.getItem('username') || ''
  const storedAvatar = localStorage.getItem('avatar') || ''
  const defaultAvatar = 'https://api.dicebear.com/9.x/avataaars/svg?seed='
  avatar.value = [defaultAvatar + 'default', defaultAvatar + username.value].includes(storedAvatar)
    ? ''
    : storedAvatar
}

function goLogin() {
  router.push('/login')
}

function logout() {
  removeToken()
  localStorage.removeItem('isLogin')
  localStorage.removeItem('username')
  localStorage.removeItem('nickname')
  localStorage.removeItem('avatar')
  isLogin.value = false
  ElMessage.success('已退出登录')
  router.push('/login')
}

function goProfile() {
  router.push('/profile')
}

function goWorks() {
  router.push('/works')
}

watch(() => route.fullPath, updateUserInfo)
onMounted(() => { updateUserInfo(); window.addEventListener('storage', updateUserInfo) })
onUnmounted(() => window.removeEventListener('storage', updateUserInfo))
</script>
<template>
  <nav class="navbar" :class="[{ 'navbar-transparent': transparent }, activeAtlasMood ? `navbar-atlas-${activeAtlasMood}` : '']" aria-label="全站导航">
    <router-link to="/" class="brand-link" aria-label="江苏文创 · 首页"><span class="brand-wordmark">江苏文创</span></router-link>
    <div class="nav-menu">
      <div v-for="item in menu" :key="item.title" class="nav-item-container">
        <router-link :to="item.to" class="nav-item" :class="{ active: isMenuActive(item) }" :aria-current="isMenuActive(item) ? 'page' : undefined">
          {{ item.title }}
        </router-link>
      </div>
    </div>

    <div class="nav-actions">
      <button
        type="button"
        class="nav-search-btn"
        aria-label="全站文化检索 (Ctrl+K)"
        @click="searchOpen = true"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="7.5" stroke="currentColor" stroke-width="2" />
          <path d="M20 20L16.65 16.65" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        <span class="nav-search-label">检索</span>
        <kbd class="nav-search-kbd">Ctrl K</kbd>
      </button>

      <div v-if="!isLogin" class="login-area">
        <BrandButton class="nav-entry-button" @click="goLogin">登录</BrandButton>
      </div>

      <div v-else class="user-area">
        <el-dropdown trigger="click" placement="bottom-end" popper-class="site-account-popper" :show-arrow="false">
          <BrandButton class="nav-entry-button" dropdown>账户</BrandButton>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item aria-label="个人主页" @click="goProfile">
                <el-avatar v-if="avatar" :src="avatar" shape="square" :size="24" aria-hidden="true" @error="avatar = ''" />
                <span class="account-profile">
                  <span>个人主页</span>
                  <span v-if="accountName" class="account-name">{{ accountName }}</span>
                </span>
              </el-dropdown-item>
              <el-dropdown-item @click="router.push('/passport')">文化护照</el-dropdown-item>
              <el-dropdown-item @click="goWorks">我的作品</el-dropdown-item>
              <el-dropdown-item class="account-logout" divided @click="logout">退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </div>
    <GlobalSearchModal v-model="searchOpen" />
  </nav>
</template>
<style scoped>
.navbar{box-sizing:border-box;position:fixed;inset:0 0 auto;z-index:1000;height:var(--brand-nav-height);padding:0 var(--brand-gutter);display:flex;align-items:center;gap:var(--sp-12);background:var(--surface-overlay);border-bottom:1px solid var(--border-subtle);font-family:var(--brand-sans);color:var(--ink-primary);transition:background-color .75s cubic-bezier(.22,1,.36,1),border-color .75s ease,color .55s ease}
.navbar-transparent{background:linear-gradient(to bottom,rgb(24 26 22 / 54%),rgb(24 26 22 / 18%) 72%,transparent);border-bottom-color:transparent}.navbar-transparent .nav-item,.navbar-transparent .brand-link{color:var(--surface-card);text-shadow:0 1px 4px rgb(24 26 22 / 65%)}.navbar-transparent .brand-wordmark small{color:rgb(255 255 255 / 88%)}.navbar-transparent .nav-item.active,.navbar-transparent .nav-item:hover{color:var(--surface-card)}.navbar-transparent .nav-item.active:after{background:var(--surface-card)}
.navbar-atlas-dawn{background:rgb(225 237 240 / 88%);backdrop-filter:blur(10px);border-bottom-color:#b8cfd2;color:#1e3338}
.navbar-atlas-dawn .brand-link,.navbar-atlas-dawn .nav-item{color:#1e3338}
.navbar-atlas-dawn .nav-item:hover,.navbar-atlas-dawn .nav-item.active{color:#9c2d44}
.navbar-atlas-dawn .nav-item.active:after{background:#9c2d44}
.navbar-atlas-dawn .nav-search-btn{background:rgb(247 252 253 / 74%);border-color:#b6ced1;color:#2c464c}
.navbar-atlas-dawn .nav-search-btn:hover{border-color:#9c2d44;color:#9c2d44}
.navbar-atlas-dawn .nav-search-kbd{background:rgb(214 230 234 / 70%);border-color:#b6ced1;color:#456066}
.navbar-atlas-dusk{background:rgb(241 224 203 / 90%);backdrop-filter:blur(10px);border-bottom-color:#d6b184;color:#35251b}
.navbar-atlas-dusk .brand-link,.navbar-atlas-dusk .nav-item{color:#35251b}
.navbar-atlas-dusk .nav-item:hover,.navbar-atlas-dusk .nav-item.active{color:#a32b24}
.navbar-atlas-dusk .nav-item.active:after{background:#a32b24}
.navbar-atlas-dusk .nav-search-btn{background:rgb(255 247 235 / 68%);border-color:#d4ae80;color:#4f3a2c}
.navbar-atlas-dusk .nav-search-btn:hover{border-color:#a32b24;color:#a32b24}
.navbar-atlas-dusk .nav-search-kbd{background:rgb(235 214 188 / 72%);border-color:#cfa97c;color:#664c3a}
.navbar-atlas-night{background:rgb(15 29 38 / 88%);backdrop-filter:blur(12px);border-bottom-color:rgb(205 168 100 / 34%);color:#f3ead6}
.navbar-atlas-night .brand-link,.navbar-atlas-night .nav-item{color:#efe5d0;transition:color .45s ease}
.navbar-atlas-night .nav-item:hover,.navbar-atlas-night .nav-item.active{color:#f3c168}
.navbar-atlas-night .nav-item.active:after{background:#f3c168}
.navbar-atlas-night .nav-search-btn{background:rgb(25 46 58 / 72%);border-color:rgb(205 168 100 / 36%);color:#e8dec9}
.navbar-atlas-night .nav-search-btn:hover{background:rgb(32 58 72 / 86%);border-color:#f3c168;color:#f3c168}
.navbar-atlas-night .nav-search-kbd{background:rgb(16 32 42 / 84%);border-color:rgb(205 168 100 / 32%);color:#cbb78f}
.navbar-atlas-night .nav-item:focus-visible,.navbar-atlas-night .brand-link:focus-visible,.navbar-atlas-night .nav-search-btn:focus-visible{outline-color:#f3c168}
@media(prefers-reduced-motion:reduce){.navbar,.navbar-atlas-night .brand-link,.navbar-atlas-night .nav-item{transition:none}}
.brand-link{display:flex;align-items:center;gap:var(--sp-3);color:var(--ink-primary);text-decoration:none;flex-shrink:0}.brand-seal{display:grid;place-items:center;width:36px;height:40px;background:var(--brand-red);color:#fff8e9;font:500 15px/1.05 var(--brand-serif);text-align:center;border-radius:var(--radius-sm)}.brand-wordmark{font:400 26px/1.1 var(--brand-display);letter-spacing:2px}.brand-wordmark small{display:block;font:400 12px/1.2 var(--brand-sans);letter-spacing:1px;margin-top:2px;color:var(--ink-muted)}
.nav-menu{display:flex;align-items:center;gap:var(--sp-8);flex:1}.nav-item{position:relative;display:block;padding:24px var(--sp-2);color:var(--ink-primary);font-size:14px;text-decoration:none;white-space:nowrap;transition:color var(--duration-fast) var(--ease-ui)}.nav-item:hover,.nav-item.active{color:var(--brand-red)}.nav-item.active:after{content:'';position:absolute;bottom:14px;left:50%;width:18px;height:2px;background:var(--brand-red);transform:translateX(-50%)}
.login-area,.user-area{flex-shrink:0}
.nav-actions{margin-left:auto;display:flex;align-items:center;gap:var(--sp-3);flex-shrink:0}
.nav-search-btn{display:inline-flex;align-items:center;gap:var(--sp-2);height:38px;padding:0 var(--sp-3);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);background:var(--surface-card);color:var(--ink-secondary);font:400 13px/1 var(--brand-sans);cursor:pointer;white-space:nowrap;transition:border-color var(--duration-fast) var(--ease-ui),color var(--duration-fast) var(--ease-ui),background-color var(--duration-fast) var(--ease-ui)}
.nav-search-btn:hover{border-color:var(--brand-red);color:var(--brand-red)}
.nav-search-btn:focus-visible{outline:2px solid var(--brand-red);outline-offset:2px}
.nav-search-kbd{font:400 12px/1 var(--brand-sans);color:var(--ink-muted);padding:2px 5px;border:1px solid var(--border-subtle);border-radius:var(--radius-sm);background:var(--surface-inset)}
.navbar-transparent .nav-search-btn{background:rgb(24 26 22 / 36%);border-color:rgb(255 255 255 / 42%);color:#fff}
.navbar-transparent .nav-search-btn:hover{background:rgb(24 26 22 / 56%);border-color:#fff;color:#fff}
.navbar-transparent .nav-search-kbd{background:rgb(255 255 255 / 14%);border-color:rgb(255 255 255 / 32%);color:rgb(255 255 255 / 92%)}
.nav-entry-button{height:40px;min-height:40px;min-width:104px;padding:0 14px 0 18px}
.nav-item:focus-visible,.brand-link:focus-visible{outline:2px solid var(--brand-red);outline-offset:2px}
@media(max-width:1023px){.navbar{gap:var(--sp-4)}.nav-menu{gap:var(--sp-4)}.brand-wordmark{font-size:24px}.nav-search-kbd{display:none}}
@media(max-width:767px){.navbar{gap:var(--sp-2)}.brand-wordmark{font-size:20px;letter-spacing:1px}.nav-menu{gap:var(--sp-2);justify-content:center}.nav-item{font-size:13px;padding:20px 2px}.nav-actions{gap:var(--sp-2)}.nav-search-btn{width:36px;height:36px;padding:0;justify-content:center}.nav-search-label{display:none}.nav-entry-button{height:36px;min-height:36px;min-width:74px;padding:0 10px 0 12px;gap:var(--sp-2)}}
@media(max-width:430px){
  /* The seal remains a labelled link to the homepage. */
  .nav-item-container:first-child{display:none}
  .navbar{padding-inline:8px;gap:4px}
  .brand-wordmark{font-size:18px;letter-spacing:0}
  .nav-menu{gap:6px}
  .nav-item{font-size:12px;padding:18px 1px}
  .nav-actions{gap:4px}
  .nav-search-btn{width:32px;height:32px}
  .nav-entry-button{min-width:60px;height:34px;min-height:34px;padding-inline:6px;gap:4px}
  .nav-entry-button :deep(.brand-button__label){font-size:18px;letter-spacing:1px}
}
@media(max-width:360px){
  .navbar{padding-inline:6px;gap:4px}
  .nav-menu{gap:4px}
  .nav-item{font-size:12px;padding-inline:0}
  .nav-entry-button{min-width:60px;padding-inline:6px;gap:3px}
  .nav-entry-button :deep(.brand-button__label){font-size:17px}
}
</style>

<style>
.site-account-popper.el-dropdown__popper {
  --el-bg-color-overlay: var(--surface-overlay);
  --el-border-color-light: var(--border-subtle);
  --el-border-color-lighter: var(--border-subtle);
  --el-dropdown-menu-box-shadow: var(--shadow-popper);
  --el-dropdown-menuItem-hover-fill: color-mix(in srgb, var(--brand-red) 6%, var(--el-bg-color-overlay));
  --el-dropdown-menuItem-hover-color: var(--brand-red);
  min-width: 160px;
  font-family: var(--brand-sans);
}
.site-account-popper .el-dropdown-menu {
  padding: 4px;
}
.site-account-popper .el-dropdown-menu__item {
  gap: 8px;
  padding: 8px 12px;
  font: 500 16px/1.4 var(--brand-serif);
  letter-spacing: 1px;
  --el-text-color-regular: var(--brand-ink);
}
.site-account-popper .account-profile {
  display: grid;
  min-width: 0;
}
.site-account-popper .account-name {
  max-width: 144px;
  overflow: hidden;
  text-overflow: ellipsis;
  font: 400 12px/18px var(--brand-sans);
  letter-spacing: normal;
  color: var(--brand-muted);
}
.site-account-popper .el-dropdown-menu__item--divided {
  margin: 4px 0 0;
}
.site-account-popper .account-logout {
  --el-text-color-regular: var(--brand-red);
}
</style>
