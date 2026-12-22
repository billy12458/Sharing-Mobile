<template>
  <MobileLayout>
    <div class="page">
      <div class="page-content">
        <div class="auth-card card">
          <div class="logo-mark">
            <img src="../assets/images/quicky-sharing-logo.png" />
          </div>
          <h1>{{ t('auth.registerTitle') }}</h1>

          <van-form @submit="openActivation">
            <van-cell-group inset>
              <van-field v-model="form.userName" name="userName" :label="t('auth.nickname')"
                :placeholder="t('auth.nicknamePlaceholder')" clearable maxlength="20" :rules="[
                  { required: true, message: t('auth.nicknameRequired') },
                  { pattern: /^.{4,20}$/, message: t('auth.nicknameLength') },
                ]" />

              <van-field v-model="form.password" name="password" type="password" :label="t('auth.password')"
                :placeholder="t('auth.passwordPlaceholder')" autocomplete="new-password" clearable maxlength="32"
                :rules="[
                  { required: true, message: t('auth.passwordRequired') },
                  { validator: validatePassword, message: t('auth.passwordInvalid') },
                ]" />

              <van-field v-model="repeatPassword" name="repeatPassword" type="password"
                :label="t('auth.repeatPassword')" :placeholder="t('auth.passwordPlaceholder')"
                autocomplete="new-password" clearable maxlength="32" :rules="[
                  { required: true, message: t('auth.passwordRequired') },
                  { validator: validateRepeatPassword, message: t('auth.passwordMismatch') },
                ]" />

              <van-field v-model="form.email" name="email" type="email" :label="t('auth.email')"
                :placeholder="t('auth.emailPlaceholder')" clearable maxlength="64" :rules="[
                  { required: true, message: t('auth.emailRequired') },
                  { validator: validateEmail, message: t('auth.emailInvalid') },
                ]" />
            </van-cell-group>

            <div v-if="!activateVisible" class="captcha-panel">
              <TurnstileCaptcha :key="captchaVersion" @update:token="captchaToken = $event" />
            </div>

            <van-checkbox v-model="agreed" shape="square" class="agreement">
              {{ t('auth.agreement') }}
            </van-checkbox>

            <van-button type="primary" block round native-type="submit" class="auth-button" :disabled="!agreed || !captchaToken || submitting || sendingCode || activateVisible" :loading="sendingCode">
              {{ t('auth.submit') }}
            </van-button>
          </van-form>

          <div class="to-login">
            <span>{{ t('auth.hasAccount') }}</span>
            <router-link :to="{ name: 'login' }">{{ t('auth.goLogin') }}</router-link>
          </div>
        </div>
      </div>
    </div>

    <van-dialog v-model:show="activateVisible" :title="t('auth.activateTitle')" :show-cancel-button="true"
      width="min(480px, calc(100vw - 24px))"
      :before-close="handleActivateClose" @closed="resetCaptcha">
      <div class="activate-body">
        <van-field :model-value="activationEmail" readonly :label="t('auth.email')" />
        <van-field v-model="activateCode" name="code" :label="t('auth.activationCode')"
          :placeholder="t('auth.activationCodePlaceholder')" clearable maxlength="20"
          :rules="[{ required: true, message: t('auth.activationCodeRequired') }]" />
        <div class="activate-actions">
          <van-button type="primary" block round native-type="button" :loading="submitting" @click="activateAccount">
            {{ t('auth.activate') }}
          </van-button>
          <TurnstileCaptcha v-if="activateVisible" :key="captchaVersion" @update:token="captchaToken = $event" />
          <van-button type="primary" plain block round native-type="button" :loading="sendingCode"
            :disabled="!captchaToken || sendingCode" @click="resendCode">
            {{ t('auth.resend') }}
          </van-button>
        </div>
      </div>
    </van-dialog>

    <van-dialog v-model:show="resultVisible" :title="resultTitle" :show-cancel-button="false"
      :before-close="resultClose">
      <div class="result-body">
        <div class="result-row">
          <span class="result-label">{{ t('auth.resultName') }}</span>
          <span class="result-value">{{ resultData.userName || '-' }}</span>
        </div>
        <div class="result-row">
          <span class="result-label">{{ t('auth.resultId') }}</span>
          <span class="result-value">{{ resultData.userId || '-' }}</span>
        </div>
        <div class="result-row">
          <span class="result-label">{{ t('auth.resultTime') }}</span>
          <span class="result-value">{{ resultData.startTime || '-' }}</span>
        </div>
      </div>
    </van-dialog>
  </MobileLayout>
</template>

<script setup lang="ts">
import {
  reactive,
  ref,
} from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import {
  showSuccessToast,
  showFailToast,
} from 'vant'

import MobileLayout from '@/layouts/MobileLayout.vue'
import TurnstileCaptcha from '@/components/TurnstileCaptcha.vue'
import {
  register,
  sendRegisterEmailCode,
  type RegisterResult,
} from '@/api/auth'

const { t } = useI18n()
const router = useRouter()

const form = reactive({
  userName: '',
  password: '',
  email: '',
  phone: '',
})

const repeatPassword = ref('')
const agreed = ref(false)

const captchaToken = ref('')
const captchaVersion = ref(0)
const sendingCode = ref(false)
const activationEmail = ref('')

const submitting = ref(false)
const activateVisible = ref(false)
const activateCode = ref('')

const resultVisible = ref(false)
const resultTitle = ref('')
const resultData = ref<RegisterResult>({})

function validatePassword(value: string) {
  const regex = new RegExp('(?=.*[0-9])(?=.*[a-zA-Z])(?=.*[^a-zA-Z0-9]).{8,24}')
  return value.length >= 8 && value.length <= 24 && regex.test(value)
}

function validateRepeatPassword(value: string) {
  return value === form.password
}

function validateEmail(value: string) {
  const parts = value.split('@')
  if (parts.length !== 2) return false
  const [local, domain] = parts
  if (!local || local.length > 64 || value.length > 254) return false
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false
  const labels = domain.split('.')
  return labels.length >= 2 && labels.every(label =>
    /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(label),
  )
}

function resetCaptcha() {
  captchaToken.value = ''
  captchaVersion.value += 1
}

async function openActivation() {
  if (submitting.value || sendingCode.value || activateVisible.value) return
  if (!agreed.value || !captchaToken.value) {
    showFailToast(t('auth.captchaRequired'))
    return
  }
  const email = form.email
  if (await sendCode(email)) {
    activationEmail.value = email
    activateCode.value = ''
    activateVisible.value = true
  }
}

async function handleActivateClose(action: string) {
  if (action === 'confirm') {
    return await activateAccount()
  }
  return true
}

async function sendCode(email: string): Promise<boolean> {
  if (sendingCode.value || !captchaToken.value) return false
  sendingCode.value = true
  const token = captchaToken.value
  captchaToken.value = ''
  try {
    const result = await sendRegisterEmailCode(email, token)
    if (result.status === 200) {
      showSuccessToast(t('auth.emailCodeSent'))
      return true
    } else {
      const msg =
        typeof result.msg === 'string' ? result.msg : t('auth.emailCodeFailed')
      showFailToast(msg)
      return false
    }
  } catch (error: any) {
    const msg =
      typeof error?.response?.data?.msg === 'string'
        ? error.response.data.msg
        : t('auth.emailCodeFailed')
    showFailToast(msg)
    return false
  } finally {
    resetCaptcha()
    sendingCode.value = false
  }
}

async function resendCode() {
  await sendCode(activationEmail.value)
}

async function activateAccount(): Promise<boolean> {
  if (submitting.value) return false

  if (!activateCode.value.trim()) {
    showFailToast(t('auth.activationCodeRequired'))
    return false
  }

  submitting.value = true

  try {
    const result = await register(
      {
        userName: form.userName,
        password: form.password,
        email: activationEmail.value,
        phone: form.phone,
      },
      activateCode.value.trim(),
    )

    if (result.status === 200) {
      activateVisible.value = false
      resultData.value = result.data || {}
      resultTitle.value =
        typeof result.msg === 'string' ? result.msg : t('auth.registerSuccess')
      resultVisible.value = true
      return true
    }

    const msg =
      typeof result.msg === 'string' ? result.msg : t('auth.registerFailed')
    showFailToast(msg)
    return false
  } catch (error: any) {
    const msg =
      typeof error?.response?.data?.msg === 'string'
        ? error.response.data.msg
        : t('auth.registerFailed')
    showFailToast(msg)
    return false
  } finally {
    submitting.value = false
  }
}

async function resultClose(): Promise<boolean> {
  resultVisible.value = false
  await router.push({ name: 'login' })
  return true
}

</script>

<style scoped>
.auth-card {
  margin-top: 24px;
  padding: 24px 0 18px;
  text-align: center;
}

.auth-card h1 {
  margin: 12px 0 20px;
  font-size: 23px;
}

.logo-mark {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin: 0 auto;
  border-radius: 16px;
  background: #ffffff;
  color: #151515;
  font-size: 24px;
  font-weight: 800;
}

.captcha-panel {
  margin: 16px;
  text-align: left;
  min-width: 0;
}

.agreement {
  padding: 16px 20px 4px;
  color: #666;
  font-size: 13px;
  line-height: 20px;
}

.auth-button {
  margin: 16px;
  width: calc(100% - 32px);
}

.to-login {
  margin: 8px 0 4px;
  color: #666;
  font-size: 13px;
}

.to-login a {
  color: #1989fa;
}

.activate-body {
  padding: 8px 12px 4px;
}

.activate-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 0;
}

.result-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 16px 20px;
}

.result-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.result-label {
  color: #969799;
}

.result-value {
  color: #323233;
  word-break: break-all;
  text-align: right;
}
</style>
