<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElAvatar, ElDropdown, ElDropdownItem, ElDropdownMenu, ElMessage } from 'element-plus'
import 'element-plus/es/components/avatar/style/css'
import 'element-plus/es/components/dropdown/style/css'
import 'element-plus/es/components/message/style/css'
import { removeToken } from '@/utils/api'
import BrandButton from './BrandButton.vue'
const router = useRouter()
const route = useRoute()
const homeSection = ref(0)
const scrolled = ref(false)
const transparent = computed(() => route.path === '/' && homeSection.value === 0 && !scrolled.value)
function handleScroll() { scrolled.value = window.scrollY > 10 }
function handleHomeSection(event) { homeSection.value = Number(event.detail?.index || 0) }
watch(() => route.path, () => { homeSection.value = 0; handleScroll() })
onMounted(() => { handleScroll(); window.addEventListener('scroll', handleScroll, { passive: true }); window.addEventListener('home-section-change', handleHomeSection) })
onUnmounted(() => { window.removeEventListener('scroll', handleScroll); window.removeEventListener('home-section-change', handleHomeSection) })
const menu = [
  { title: '首页', to: '/', paths: ['/'] },
  { title: '走进江苏', to: '/culture', paths: ['/culture', '/feiyi', '/intangible-heritage', '/celebrities', '/traditional-arts', '/gallery'] },
  { title: '参与创作', to: '/design', paths: ['/design'] }
]

function isMenuActive(item) {
  return item.paths.includes(route.path)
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
  <nav class="navbar" :class="{ 'navbar-transparent': transparent }" aria-label="全站导航">
    <router-link to="/" class="brand-link" aria-label="江苏文创 · 首页"><span class="brand-seal">江<br>苏</span><span class="brand-wordmark">江苏文创<small>AI 文化设计平台</small></span></router-link>
    <div class="nav-menu">
      <div v-for="item in menu" :key="item.title" class="nav-item-container">
        <router-link :to="item.to" class="nav-item" :class="{ active: isMenuActive(item) }" :aria-current="isMenuActive(item) ? 'page' : undefined">
          {{ item.title }}
        </router-link>
      </div>
    </div>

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
            <el-dropdown-item @click="goWorks">我的作品</el-dropdown-item>
            <el-dropdown-item class="account-logout" divided @click="logout">退出登录</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </nav>
</template>
<style scoped>
.navbar{box-sizing:border-box;position:fixed;inset:0 0 auto;z-index:1000;height:var(--brand-nav-height);padding:0 var(--brand-gutter);display:flex;align-items:center;gap:48px;background:var(--brand-nav-paper, #fffcf5);border-bottom:1px solid var(--brand-line);font-family:var(--brand-sans);color:var(--brand-ink)}
.navbar-transparent{background:transparent;border-bottom-color:transparent}.navbar-transparent .nav-item,.navbar-transparent .brand-link{color:var(--brand-surface);text-shadow:0 1px 3px #302a2566}.navbar-transparent .brand-wordmark small{color:var(--brand-surface)}.navbar-transparent .nav-item.active,.navbar-transparent .nav-item:hover{color:var(--brand-surface)}.navbar-transparent .nav-item.active:after{background:var(--brand-surface)}
.brand-link{display:flex;align-items:center;gap:12px;color:var(--brand-ink);text-decoration:none;flex-shrink:0}.brand-seal{display:grid;place-items:center;width:34px;height:38px;background:var(--brand-red);color:var(--brand-surface);font:18px var(--brand-serif);line-height:1;letter-spacing:0;font-size:15px;text-align:center;border-radius:3px}.brand-wordmark{font:27px var(--brand-display);letter-spacing:2px}.brand-wordmark small{display:block;font:10px var(--brand-sans);letter-spacing:2px;margin-top:4px;color:var(--brand-muted)}
.nav-menu{display:flex;align-items:center;gap:32px;flex:1}.nav-item{position:relative;display:block;padding:24px 4px;color:var(--brand-ink);font-size:14px;text-decoration:none;white-space:nowrap;transition:color .2s}.nav-item:hover,.nav-item.active{color:var(--brand-red)}.nav-item.active:after{content:'';position:absolute;bottom:15px;left:50%;width:18px;height:1px;background:var(--brand-red);transform:translateX(-50%)}
.login-area,.user-area{margin-left:auto;flex-shrink:0}
.nav-entry-button {
  height: 40px;
  min-width: 104px;
  padding: 0 14px 0 18px;
}
.nav-item:focus-visible,.brand-link:focus-visible{outline:2px solid var(--brand-red);outline-offset:3px}
@media(max-width:900px){.navbar{gap:28px}.nav-menu{gap:20px}.brand-wordmark{font-size:24px}}
@media(max-width:600px){.navbar{gap:12px}.brand-wordmark{display:none}.brand-seal{width:28px;height:34px;font-size:15px}.nav-menu{gap:12px;justify-content:center}.nav-item{font-size:12px;padding:22px 0}}
@media (max-width: 600px) {
  .nav-entry-button {
    height: 36px;
    min-width: 72px;
    padding: 0 9px 0 12px;
    gap: 8px;
  }
}
</style>

<style>
.site-account-popper.el-dropdown__popper {
  --el-bg-color-overlay: var(--brand-nav-paper, #fffcf5);
  --el-border-color-light: var(--brand-line);
  --el-border-color-lighter: var(--brand-line);
  --el-dropdown-menu-box-shadow: none;
  --el-dropdown-menuItem-hover-fill: color-mix(in srgb, var(--brand-red) 6%, var(--el-bg-color-overlay));
  --el-dropdown-menuItem-hover-color: var(--brand-red);
  min-width: 152px;
  font-family: var(--brand-sans);
}
.site-account-popper .el-dropdown-menu {
  padding: 4px;
}
.site-account-popper .el-dropdown-menu__item {
  gap: 8px;
  padding: 8px 12px;
  font: 400 20px/1.35 var(--brand-display);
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
