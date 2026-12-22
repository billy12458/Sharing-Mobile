<template>
  <MobileLayout>
    <div class="login-page">
      <van-tabs v-model:active="activeTab">
        <van-tab :title="$t('login.tabs.normal')" />
        <van-tab :title="$t('login.tabs.mfa')" />
        <van-tab :title="$t('login.tabs.thirdParty')" />
      </van-tabs>

      <NormalLogin v-if="activeTab === 0" @success="handleLoginSuccess" @forgot-password="handleForgotPassword"
        @register="handleRegister" />

      <MfaLogin v-else-if="activeTab === 1" @success="handleLoginSuccess" @forgot-password="handleForgotPassword"
        @register="handleRegister" />

      <ThirdPartyLogin v-else @success="handleLoginSuccess" />
    </div>
  </MobileLayout>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import MobileLayout from '@/layouts/MobileLayout.vue'
import NormalLogin from '@/components/login/NormalLogin.vue'
import MfaLogin from '@/components/login/MfaLogin.vue'
import ThirdPartyLogin from '@/components/login/ThirdPartyLogin.vue'

const router = useRouter()

const activeTab = ref(0)

async function handleLoginSuccess() {
  const redirect =
    typeof router.currentRoute.value.query.redirect === 'string'
      ? router.currentRoute.value.query.redirect
      : '/'

  await router.push(redirect)
}

function handleForgotPassword() {
}

async function handleRegister() {
  await router.push({ name: 'register' })
}
</script>

<style scoped>
.login-page {
  min-height: 100%;
  padding-bottom: 24px;
  background: #f7f8fa;
}
</style>
