<script setup>
import { ref } from 'vue'
import BrandButton from '@/components/BrandButton.vue'
import { post, removeToken } from '@/utils/api/request'

const props = defineProps({ setup: Boolean })
const username = ref('')
const password = ref('')
const code = ref('')
const generated = ref('')
const message = ref('')
const busy = ref(false)
const resetDone = ref(false)

async function submit() {
  if (busy.value) return
  busy.value = true
  message.value = ''
  try {
    const result = props.setup
      ? await post('/auth/recovery/code', { password: password.value })
      : await post('/auth/recovery/reset', { username: username.value, code: code.value, password: password.value })
    if (result.code !== 200) {
      message.value = result.message || '操作失败'
      return
    }
    if (props.setup) {
      generated.value = result.data.code
    } else {
      removeToken()
      resetDone.value = true
      code.value = ''
    }
    password.value = ''
    message.value = result.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="recovery-page">
    <section class="recovery-panel">
      <h1>{{ setup ? '设置恢复码' : '找回密码' }}</h1>
      <template v-if="generated">
        <p>请将恢复码存到安全的地方。它只在这里显示一次，生成新码会让旧码失效。</p>
        <label>恢复码<input :value="generated" readonly @focus="$event.target.select()" spellcheck="false"></label>
      </template>
      <form v-else-if="!resetDone" @submit.prevent="submit">
        <p v-if="setup">忘记密码时，可用恢复码重置密码。每个恢复码只能使用一次。</p>
        <template v-else>
          <label>用户名<input v-model.trim="username" required minlength="3" maxlength="50" autocomplete="username"></label>
          <label>恢复码<input v-model.trim="code" required minlength="64" maxlength="64" autocomplete="off" spellcheck="false"></label>
        </template>
        <label>{{ setup ? '当前密码' : '新密码' }}
          <input v-model="password" type="password" required :minlength="setup ? 1 : 8" maxlength="72"
            :autocomplete="setup ? 'current-password' : 'new-password'">
        </label>
        <BrandButton type="submit" :loading="busy" :disabled="busy">{{ setup ? '生成恢复码' : '重置密码' }}</BrandButton>
      </form>
      <p v-if="message" role="status">{{ message }}</p>
      <p v-if="!setup && !resetDone">没有预先保存的恢复码时，请联系管理员。</p>
      <router-link :to="setup ? '/profile' : '/login'">{{ setup ? '返回个人空间' : '返回登录' }}</router-link>
    </section>
  </main>
</template>

<style scoped>
.recovery-page { min-height: 100svh; padding: calc(var(--brand-nav-height) + var(--sp-8)) var(--brand-gutter) var(--sp-12); background: var(--brand-jade); }
.recovery-panel { margin: auto; max-width: 500px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--surface-card); padding: clamp(24px, 5vw, 40px); }
h1 { margin: 0 0 var(--sp-6); font: 600 28px/1.3 var(--brand-serif); color: var(--ink-primary); }
p { line-height: 1.75; font-size: 14px; color: var(--ink-secondary); margin: 0 0 var(--sp-4); }
label { display: grid; gap: var(--sp-2); margin-bottom: var(--sp-4); font-size: 13px; color: var(--ink-secondary); }
input {
  box-sizing: border-box; width: 100%; min-width: 0; height: 48px; padding: 0 12px;
  border: 1px solid var(--border-control); border-radius: var(--radius-md); background: var(--surface-card);
  color: var(--ink-primary); font: 14px var(--brand-sans);
}
input:hover { border-color: var(--ink-secondary); }
input:focus-visible { outline: none; border-color: var(--brand-red); box-shadow: 0 0 0 2px rgb(173 36 64 / 16%); }
.recovery-panel .brand-button { width: 100%; min-height: 48px; }
.recovery-panel :deep(.brand-button__label) { font: 500 17px/1 var(--brand-serif); letter-spacing: 2px; }
a { display: inline-block; margin-top: var(--sp-4); color: var(--brand-red); font-size: 14px; }
</style>
