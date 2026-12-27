<template>
  <main class="login-page">
    <div class="login-container">
      <div class="brand-section">
        <div class="brand-content">
          <div class="brand-heading"><h1 class="brand-title">把江苏，<br><em>写进新意。</em></h1></div>
          <p class="brand-subtitle">拾起千年的文化灵感，写下属于你的新篇。</p>
          <figure class="garden-art">
            <img v-media-guard loading="lazy" :src="baseUrl + 'jiangsu-login-tea-watercolor.webp'" alt="水彩茶点雅集：折扇、茶饮、糕点与园林窗景相映" />
          </figure>
          <div class="brand-features">
            <div class="feature-item">
              <div class="feature-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M2 17L12 22L22 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M2 12L12 17L22 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </div>
              <div class="feature-text">
                <h4>海量文化素材</h4>
                <p>汇聚江苏非遗文化精髓</p>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 19L19 12L22 15L15 22L12 19Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M18 13L16.5 5.5L2 2L5.5 16.5L13 18L18 13Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M2 2L9.586 9.586" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <circle cx="11" cy="11" r="2" stroke="currentColor" stroke-width="2"/>
                </svg>
              </div>
              <div class="feature-text">
                <h4>AI智能设计</h4>
                <p>一键生成创意文化作品</p>
              </div>
            </div>
            <div class="feature-item">
              <div class="feature-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M17 21V19C17 17.9391 16.5786 16.9217 15.8284 16.1716C15.0783 15.4214 14.0609 15 13 15H5C3.93913 15 2.92172 15.4214 2.17157 16.1716C1.42143 16.9217 1 17.9391 1 19V21" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <circle cx="9" cy="7" r="4" stroke="currentColor" stroke-width="2"/>
                  <path d="M23 21V19C22.9993 18.1137 22.7044 17.2528 22.1614 16.5523C21.6184 15.8519 20.8581 15.3516 20 15.13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M16 3.13C16.8604 3.35031 17.623 3.85071 18.1676 4.55232C18.7122 5.25392 19.0078 6.11683 19.0078 7.005C19.0078 7.89318 18.7122 8.75608 18.1676 9.45769C17.623 10.1593 16.8604 10.6597 16 10.88" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </div>
              <div class="feature-text">
                <h4>社区分享</h4>
                <p>与创意爱好者共同成长</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section class="form-section" aria-label="账号登录与注册">
        <div class="form-card">
          <div class="form-header">
            <h2 class="form-title">{{ activeTab === 'login' ? '欢迎归来' : '开启新篇' }}</h2>
            <p class="form-subtitle">{{ activeTab === 'login' ? '登录您的账号继续探索' : '注册新账号开启创意之旅' }}</p>
          </div>

          <div class="tab-switcher" aria-label="选择登录或注册">
            <button
              class="tab-btn"
              :class="{ active: activeTab === 'login' }"
              :aria-pressed="activeTab === 'login'" :disabled="isLoading || isRegistering" @click="switchTab('login')"
            >
              登录
            </button>
            <button
              class="tab-btn"
              :class="{ active: activeTab === 'register' }"
              :aria-pressed="activeTab === 'register'" :disabled="isLoading || isRegistering" @click="switchTab('register')"
            >
              注册
            </button>
            <div class="tab-indicator" :class="{ 'move-right': activeTab === 'register' }"></div>
          </div>

          <transition name="fade-slide" mode="out-in">
            <el-form
              v-if="activeTab === 'login'"
              key="login"
              ref="loginRef"
              :model="loginForm"
              :rules="loginRules"
              class="auth-form"
              @submit.prevent="login"
            >
              <el-form-item prop="username">
                <div class="input-wrapper">
                  <div class="input-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                      <circle cx="12" cy="7" r="4" stroke="currentColor" stroke-width="2"/>
                    </svg>
                  </div>
                  <el-input
                    v-model="loginForm.username" aria-label="用户名"
                    placeholder="请输入用户名"
                    clearable
                    autocomplete="username"
                  />
                </div>
              </el-form-item>

              <el-form-item prop="password">
                <div class="input-wrapper">
                  <div class="input-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" stroke-width="2"/>
                      <path d="M7 11V7C7 5.67392 7.52678 4.40215 8.46447 3.46447C9.40215 2.52678 10.6739 2 12 2C13.3261 2 14.5979 2.52678 15.5355 3.46447C16.4732 4.40215 17 5.67392 17 7V11" stroke="currentColor" stroke-width="2"/>
                    </svg>
                  </div>
                  <el-input
                    v-model="loginForm.password" aria-label="密码" autocomplete="current-password"
                    placeholder="请输入密码"
                    type="password"
                    show-password
                  />
                </div>
              </el-form-item>

              <div class="form-options">
                <label class="remember-checkbox">
                  <input type="checkbox" v-model="loginForm.rememberMe">
                  <span class="checkmark"></span>
                  <span class="label-text">记住我</span>
                </label>
                <button type="button" class="forgot-link" @click="forgotPassword">忘记密码？</button>
              </div>

              <el-form-item class="form-actions">
                <BrandButton type="submit" class="submit-btn" :loading="isLoading" @click.prevent="login">
                  {{ isLoading ? '登录中…' : '登录' }}
                </BrandButton>
              </el-form-item>
            </el-form>

            <el-form
              v-else
              key="register"
              ref="registerRef"
              :model="registerForm"
              :rules="registerRules"
              class="auth-form"
              @submit.prevent="register"
            >
              <el-form-item prop="username">
                <div class="input-wrapper">
                  <div class="input-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                      <circle cx="12" cy="7" r="4" stroke="currentColor" stroke-width="2"/>
                    </svg>
                  </div>
                  <el-input
                    v-model="registerForm.username" aria-label="用户名"
                    placeholder="请输入用户名"
                    clearable
                    autocomplete="username"
                  />
                </div>
              </el-form-item>

              <el-form-item prop="password">
                <div class="input-wrapper">
                  <div class="input-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" stroke-width="2"/>
                      <path d="M7 11V7C7 5.67392 7.52678 4.40215 8.46447 3.46447C9.40215 2.52678 10.6739 2 12 2C13.3261 2 14.5979 2.52678 15.5355 3.46447C16.4732 4.40215 17 5.67392 17 7V11" stroke="currentColor" stroke-width="2"/>
                    </svg>
                  </div>
                  <el-input
                    v-model="registerForm.password" aria-label="密码" autocomplete="new-password"
                    placeholder="请输入密码"
                    type="password"
                    show-password
                  />
                </div>
              </el-form-item>

              <el-form-item prop="confirmPassword">
                <div class="input-wrapper">
                  <div class="input-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M12 22C12 22 20 18 20 12V5L12 2L4 5V12C4 18 12 22 12 22Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                      <path d="M9 12L11 14L15 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </div>
                  <el-input
                    v-model="registerForm.confirmPassword" aria-label="确认密码" autocomplete="new-password"
                    placeholder="请确认密码"
                    type="password"
                    show-password
                  />
                </div>
              </el-form-item>

              <el-form-item class="form-actions">
                <BrandButton type="submit" class="submit-btn" :loading="isRegistering" @click.prevent="register">
                  {{ isRegistering ? '注册中…' : '注册' }}
                </BrandButton>
              </el-form-item>
            </el-form>
          </transition>

        </div>

        <div class="form-footer-links">
          <span>登录即表示您同意我们的</span>
          <button type="button" @click="openLegalNotice('terms')">服务条款</button>
          <span>和</span>
          <button type="button" @click="openLegalNotice('privacy')">隐私政策</button>
        </div>
      </section>
    </div>

    <el-dialog
      v-model="legalDialog.open"
      :title="legalDialog.title"
      width="min(640px, calc(100vw - 32px))"
      class="legal-dialog"
    >
      <div class="legal-body">
        <section v-for="section in legalDialog.sections" :key="section.heading">
          <h3>{{ section.heading }}</h3>
          <p>{{ section.body }}</p>
        </section>
      </div>
      <template #footer>
        <BrandButton serif @click="legalDialog.open = false">我已了解</BrandButton>
      </template>
    </el-dialog>
  </main>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElDialog, ElForm, ElFormItem, ElInput, ElMessage } from 'element-plus'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/form/style/css'
import 'element-plus/es/components/input/style/css'
import 'element-plus/es/components/message/style/css'
import { authApi, setToken } from '@/utils/api'
import BrandButton from '@/components/BrandButton.vue'

const baseUrl = import.meta.env.BASE_URL
const router = useRouter()
const activeTab = ref('login')
const isLoading = ref(false)

const loginForm = ref({
    username: '',
    password: '',
    rememberMe: false
})
const loginRef = ref()
const loginRules = {
    username: [
        { required: true, message: '请输入用户名', trigger: 'blur' },
        { min: 3, message: '用户名至少3位', trigger: 'blur' }
    ],
    password: [
        { required: true, message: '请输入密码', trigger: 'blur' },
        { min: 6, message: '密码至少6位', trigger: 'blur' }
    ]
}

onMounted(() => {

    const savedUser = localStorage.getItem('savedUser')
    if (savedUser) {
        try {
            const user = JSON.parse(savedUser)
            loginForm.value.username = user.username
            loginForm.value.rememberMe = true
        } catch (error) {
            console.error('解析保存的用户信息失败:', error)
        }
    }
})


async function login() {
    if (isLoading.value) return
    if (!await loginRef.value.validate().catch(() => false)) return
    try {

        isLoading.value = true

        const response = await authApi.login({
            username: loginForm.value.username,
            password: loginForm.value.password,
            rememberMe: loginForm.value.rememberMe
        })

        if (response.code === 200 && response.data) {
            setToken(response.data.token, response.data.refreshToken)

            const userInfo = response.data.userInfo || {}
            localStorage.setItem('isLogin', 'true')
            localStorage.setItem('username', userInfo.username || loginForm.value.username)
            localStorage.setItem('nickname', userInfo.nickname || loginForm.value.username)
            localStorage.setItem('avatar', userInfo.avatar || 'https://api.dicebear.com/9.x/avataaars/svg?seed=' + loginForm.value.username)

            if (loginForm.value.rememberMe) {
                localStorage.setItem('savedUser', JSON.stringify({
                    username: loginForm.value.username
                }))
            } else {
                localStorage.removeItem('savedUser')
            }

            ElMessage.success(response.message || '登录成功')
            router.push(router.currentRoute.value.query.redirect || '/profile')
        } else {
            ElMessage.error(response.message || '用户名或密码错误')
        }
    } catch (error) {
        console.error('登录失败:', error)
        ElMessage.error('登录过程中发生错误，请重试')
    } finally {
        isLoading.value = false
    }
}

const isRegistering = ref(false)
const registerForm = ref({
    username: '',
    password: '',
    confirmPassword: ''
})
const registerRef = ref()
const registerRules = {
    username: [
        { required: true, message: '请输入用户名', trigger: 'blur' },
        { min: 3, message: '用户名至少3位', trigger: 'blur' },
        { max: 20, message: '用户名最多20位', trigger: 'blur' }
    ],
    password: [
        { required: true, message: '请输入密码', trigger: 'blur' },
        { min: 6, message: '密码至少6位', trigger: 'blur' },
        { max: 20, message: '密码最多20位', trigger: 'blur' }
    ],
    confirmPassword: [
        { required: true, message: '请确认密码', trigger: 'blur' },
        {
            validator: (rule, value, callback) => {
                if (value !== registerForm.value.password) {
                    callback(new Error('两次输入的密码不一致'))
                } else {
                    callback()
                }
            },
            trigger: 'blur'
        }
    ]
}

async function register() {
    if (isRegistering.value) return
    if (!await registerRef.value.validate().catch(() => false)) return
    try {

        isRegistering.value = true

        const response = await authApi.register({
            username: registerForm.value.username,
            password: registerForm.value.password,
            confirmPassword: registerForm.value.confirmPassword
        })

        if (response.code === 200) {
            ElMessage.success(response.message || '注册成功，请登录')

            registerForm.value.username = ''
            registerForm.value.password = ''
            registerForm.value.confirmPassword = ''

            activeTab.value = 'login'
        } else {
            ElMessage.error(response.message || '注册失败')
        }
    } catch (error) {
        console.error('注册失败:', error)
        if (error.message) {
            ElMessage.error(error.message)
        } else {
            ElMessage.error('注册过程中发生错误，请重试')
        }
    } finally {
        isRegistering.value = false
    }
}

function switchTab(tab) {
    activeTab.value = tab
}

function forgotPassword() {
    router.push('/recover')
}
function thirdPartyLogin(provider) {
    ElMessage.info(`${provider}登录尚未接入，请使用账号密码登录。`)
}
const legalDocuments = {
    terms: {
        title: '平台服务条款',
        sections: [
            {
                heading: '1. 服务范围与账号使用',
                body: '江苏文化传承与创新平台面向公众与创作者提供江苏十三市文化图鉴、非遗与传统艺术检索、文化动态浏览、个人作品发布及 AI 文创画室服务。请妥善保管账号密码及一次性恢复码，不得冒用他人身份或滥用自动化脚本调用接口。'
            },
            {
                heading: '2. 用户上传与权利承诺',
                body: '您在图库或作品管理页上传并公开展示的作品与评论，应确认已取得合法授权或系本人原创，不得上传侵权、违法违规或包含他人隐私的图片与文字。平台支持举报与审编下架机制，对核实违规的内容有权隐藏或处置。'
            },
            {
                heading: '3. AI 文创画室规范',
                body: 'AI 创作功能受每日额度与频率限制，生成图片自动携带模型水印并在站内标注「AI 生成」标识。请合理合规使用 AI 生成内容，不得将其冒充为真实历史文物照片或权威史料对外发布。'
            },
            {
                heading: '4. 内容来源与免责说明',
                body: '平台公开展示的静态编研目录与后端已审发布内容均注明来源或出处，供文化普及与创意参考；涉及学术研究、商业出版或线下演出安排，请以对应文博机构及官方公告为准。'
            }
        ]
    },
    privacy: {
        title: '平台隐私政策',
        sections: [
            {
                heading: '1. 信息收集的最小必要原则',
                body: '注册与登录仅收集您主动提供的用户名、密码摘要及可选昵称、邮箱、手机号与个人简介；为兼容用户名登录，服务端仅使用不可逆哈希生成内部认证标识，不会向其他公开用户展示您的邮箱或手机号。'
            },
            {
                heading: '2. 作品图片与私密内容隔离',
                body: '作品图片存放于私有存储桶并通过短期签名链接访问。设为私密的作品仅本人与管理员在管理核验场景下可见；设为公开的作品将在公共图库与创作者主页展示，请勿上传包含个人私密信息、证件或敏感位置的照片。'
            },
            {
                heading: '3. 文化护照与本地存储',
                body: '游客浏览产生的阅读记忆与文化护照集章仅保存在当前浏览器本地；登录后您可自行选择是否将游客足迹合并同步至账号，导出的纪念卡与足迹长图不包含您的账号资料。'
            },
            {
                heading: '4. 账号安全、删除与联系渠道',
                body: '您可在「个人中心 → 账户设置」随时修改资料、更新密码、管理一次性恢复码或删除个人作品与搜索历史。如需账号注销、数据更正或隐私咨询，请联系平台管理员处理。'
            }
        ]
    }
}
const legalDialog = ref({ open: false, title: '', sections: [] })

function openLegalNotice(kind) {
    const doc = legalDocuments[kind] || legalDocuments.terms
    legalDialog.value = { open: true, title: doc.title, sections: doc.sections }
}
</script>

<style scoped>
.login-page {
  box-sizing: border-box; min-height: 100svh;
  padding: calc(var(--brand-nav-height) + var(--sp-6)) var(--brand-gutter) var(--sp-8);
  background: var(--surface-paper-warm); color: var(--ink-primary); font-family: var(--brand-sans);
  --el-color-primary: var(--brand-red); --el-color-danger: var(--state-danger);
  --el-text-color-regular: var(--ink-primary);
}
.login-container { max-width: var(--container-std); margin: auto; display: grid; grid-template-columns: 1.15fr 1fr; background: var(--surface-card); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); overflow: hidden; }
.brand-section { padding: var(--sp-6) var(--sp-8); background: var(--brand-jade); border-right: 1px solid #bbc9b7; position: relative; }
.brand-section::before { content: ''; position: absolute; inset: 0; background: url('/paper-grain.svg'); opacity: .23; pointer-events: none; }
.brand-content { position: relative; }
.brand-eyebrow { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); padding-bottom: var(--sp-2); border-bottom: 1px solid #9cac98; font-size: 12px; letter-spacing: 1px; color: var(--brand-deep-green); margin: 0 0 var(--sp-4); }
.brand-eyebrow span:last-child { font: 400 12px Georgia, serif; letter-spacing: 1px; }
.brand-heading { display: flex; align-items: center; justify-content: space-between; }
.brand-title { font: 400 clamp(40px, 4.2vw, 56px)/1.08 var(--brand-display); letter-spacing: 1px; margin: 0 0 var(--sp-3); }
.brand-title em { font-style: normal; color: var(--brand-red); }
.vertical-note { writing-mode: vertical-rl; font: 14px/1.8 var(--brand-serif); letter-spacing: 3px; border: 3px double #81917b; padding: var(--sp-2) var(--sp-2); color: var(--brand-deep-green); margin-right: var(--sp-2); }
.brand-subtitle { font-size: 13px; color: var(--ink-secondary); margin: 0; letter-spacing: 1px; }
.garden-art { margin: var(--sp-4) 0; position: relative; }
.garden-art img { display: block; width: 100%; max-height: 290px; object-fit: cover; border: 1px solid #a8b29e; }
.garden-art figcaption { display: flex; justify-content: space-between; align-items: center; background: var(--surface-overlay); padding: var(--sp-2) var(--sp-3); border: 1px solid #c3c7b8; border-top: 0; font: 12px var(--brand-serif); color: var(--ink-secondary); letter-spacing: 1px; }
.art-seal { font: 12px/1.2 var(--brand-serif); border: 1px solid var(--brand-red); padding: 2px 4px; color: var(--brand-red); transform: rotate(-5deg); }
.brand-features { display: grid; grid-template-columns: repeat(3, 1fr); border-top: 1px solid #9cac98; border-bottom: 1px solid #9cac98; padding: var(--sp-3) 0; }
.feature-item { padding: 0 var(--sp-3); border-right: 1px solid #a9b6a2; }
.feature-item:first-child { padding-left: 0; }.feature-item:last-child { border: 0; padding-right: 0; }
.feature-icon { display: none; }.feature-text h4 { font: 600 15px var(--brand-serif); margin: 0 0 var(--sp-2); color: var(--ink-primary); }.feature-text p { font-size: 12px; line-height: 1.65; color: var(--ink-secondary); margin: 0; }
.form-section { padding: var(--sp-8) var(--sp-12) var(--sp-6); display: flex; flex-direction: column; justify-content: center; min-width: 0; }
.form-card { width: 100%; max-width: 372px; margin: auto; }.form-header { margin-bottom: var(--sp-6); }
.form-eyebrow { display: flex; justify-content: space-between; align-items: center; color: var(--brand-red); font: 12px var(--brand-serif); letter-spacing: 1px; margin: 0 0 var(--sp-6); }
.form-number { color: var(--ink-secondary); border: 1px solid var(--border-subtle); padding: 4px 6px; font-size: 12px; }
.form-title { font: 400 40px/1.15 var(--brand-display); letter-spacing: 2px; margin: 0 0 var(--sp-3); }.form-subtitle { font-size: 13px; color: var(--ink-muted); margin: 0; }
.tab-switcher { display: flex; border-bottom: 1px solid var(--border-subtle); margin-bottom: var(--sp-6); position: relative; }.tab-btn { flex: 1; padding: var(--sp-3); border: 0; background: none; color: var(--ink-muted); font: 15px var(--brand-sans); cursor: pointer; }.tab-btn.active { color: var(--brand-red); font-weight: 600; }.tab-indicator { position: absolute; bottom: -1px; left: 0; width: 50%; height: 2px; background: var(--brand-red); transition: transform var(--duration-fast) var(--ease-ui); }.tab-indicator.move-right { transform: translateX(100%); }
.input-wrapper { width: 100%; position: relative; display: flex; align-items: center; }.input-icon { position: absolute; left: 14px; z-index: 1; display: flex; color: var(--ink-muted); pointer-events: none; }.input-icon svg { width: 18px; height: 18px; }
.auth-form :deep(.el-form-item) { margin-bottom: var(--sp-6); }.auth-form :deep(.el-input__wrapper) { height: 48px; box-sizing: border-box; padding: 0 12px 0 42px; background: var(--surface-card); border: 1px solid var(--border-control); border-radius: var(--radius-md); box-shadow: none; }.auth-form :deep(.el-input__wrapper:hover) { border-color: var(--ink-secondary); }.auth-form :deep(.el-input__wrapper.is-focus), .auth-form :deep(.is-error .el-input__wrapper) { border-color: var(--brand-red); box-shadow: 0 0 0 2px rgb(173 36 64 / 16%); }.auth-form :deep(.el-input__inner) { font-family: var(--brand-sans); font-size: 14px; color: var(--ink-primary); }.auth-form :deep(.el-input__inner::placeholder) { color: var(--ink-muted); }
.form-options { display: flex; justify-content: space-between; align-items: center; margin: 0 0 var(--sp-6); font-size: 13px; }.remember-checkbox { display: flex; gap: var(--sp-2); align-items: center; color: var(--ink-secondary); cursor: pointer; }.remember-checkbox input { accent-color: var(--brand-red); width: 16px; height: 16px; margin: 0; }.checkmark { display: none; }.forgot-link { border: 0; padding: 4px 0; background: none; color: var(--brand-red); font: inherit; cursor: pointer; }.submit-btn { width: 100%; height: 48px; padding: 0 20px; }
.submit-btn :deep(.brand-button__label) { padding-left: 32px; }
.form-footer { margin-top: var(--sp-6); }.divider { display: flex; gap: var(--sp-4); align-items: center; margin-bottom: var(--sp-4); color: var(--ink-muted); font-size: 12px; }.divider:before, .divider:after { content: ''; height: 1px; flex: 1; background: var(--border-subtle); }.social-login { display: flex; gap: var(--sp-3); }.social-btn { flex: 1; display: flex; justify-content: center; align-items: center; gap: var(--sp-2); height: 40px; border: 1px solid var(--border-control); border-radius: var(--radius-sm); background: var(--surface-card); color: var(--ink-secondary); font-size: 13px; cursor: pointer; }.social-btn svg { width: 16px; height: 16px; }.social-btn:hover { border-color: var(--brand-red); color: var(--brand-red); }.form-footer-links { font-size: 12px; color: var(--ink-muted); text-align: center; margin-top: var(--sp-6); line-height: 1.8; }.form-footer-links button { border: 0; padding: 0 2px; background: none; color: var(--brand-red); font: inherit; cursor: pointer; }
.legal-body { display: grid; gap: var(--sp-4); color: var(--ink-secondary); font-size: 14px; line-height: 1.75; }
.legal-body h3 { margin: 0 0 var(--sp-1); font: 600 15px/1.4 var(--brand-serif); color: var(--ink-primary); }
.legal-body p { margin: 0; }
.tab-btn:focus-visible, .social-btn:focus-visible, .forgot-link:focus-visible, .form-footer-links button:focus-visible { outline: 2px solid var(--brand-red); outline-offset: 2px; }
@media(max-width:1023px) { .brand-section { padding: var(--sp-6); }.form-section { padding: var(--sp-8) var(--sp-6); }.brand-title { font-size: 46px; }.vertical-note { font-size: 13px; padding: var(--sp-2) var(--sp-1); margin-right: 0; }.brand-eyebrow span:last-child { display: none; }.feature-text h4 { font-size: 14px; }.feature-item { padding: 0 var(--sp-2); }.garden-art img { height: auto; } }
@media(max-width:767px) { .login-page { padding: calc(var(--brand-nav-height) + var(--sp-4)) var(--sp-4) var(--sp-8); }.login-container { max-width: 480px; grid-template-columns: 1fr; }.brand-section { padding: var(--sp-6); border-right: 0; border-bottom: 1px solid #bbc9b7; }.brand-eyebrow { margin-bottom: var(--sp-3); padding-bottom: var(--sp-2); }.brand-title { font-size: 38px; margin-bottom: var(--sp-3); line-height: 1.08; }.brand-title br { display: block; }.vertical-note { display: none; }.brand-subtitle { font-size: 12px; letter-spacing: 0; }.garden-art, .brand-features { display: none; }.form-section { padding: var(--sp-6); }.form-title { font-size: 34px; }.form-header { margin-bottom: var(--sp-4); }.form-eyebrow { margin-bottom: var(--sp-4); }.form-footer-links { margin-top: var(--sp-6); } }
@media(max-width:360px) { .brand-title { font-size: 34px; }.brand-section, .form-section { padding-left: var(--sp-4); padding-right: var(--sp-4); } }
@media(prefers-reduced-motion:reduce) { .tab-indicator { transition: none; } }
</style>
