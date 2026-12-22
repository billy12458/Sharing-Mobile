<template>
  <div class="turnstile-captcha" :class="{ 'is-compact': compact }">
    <div ref="container" class="turnstile-widget"></div>
    <p v-if="failed" role="status">{{ t('auth.captchaVerifyFailed') }}</p>
    <button v-if="failed" type="button" @click="renderWidget">{{ t('auth.captchaReload') }}</button>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { loadTurnstile } from '@/utils/turnstile'

const emit = defineEmits<{ 'update:token': [token: string] }>()
const { t } = useI18n()
const container = ref<HTMLElement | null>(null)
const failed = ref(false)
const compact = ref(false)
let widgetId: string | undefined
let disposed = false
let loading = false
let renderedSize: 'compact' | 'flexible' | undefined
let resizeObserver: ResizeObserver | undefined

function widgetSize() {
  return (container.value?.clientWidth ?? 0) >= 300 ? 'flexible' : 'compact'
}

function invalidate() {
  if (!disposed) emit('update:token', '')
}

async function renderWidget() {
  if (loading || disposed) return
  loading = true
  failed.value = false
  invalidate()
  try {
    const api = await loadTurnstile()
    if (disposed || !container.value) return
    if (widgetId !== undefined) api.remove(widgetId)
    renderedSize = widgetSize()
    compact.value = renderedSize === 'compact'
    widgetId = api.render(container.value, {
      sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAG7x3Axpq0h9bel-',
      size: renderedSize,
      theme: 'light',
      action: 'register',
      'response-field': false,
      callback: (token: string) => { if (!disposed) { failed.value = false; emit('update:token', token) } },
      'expired-callback': invalidate,
      'timeout-callback': invalidate,
      'error-callback': () => { if (!disposed) { invalidate(); failed.value = true } },
    })
  } catch {
    if (!disposed) failed.value = true
  } finally {
    loading = false
  }
}

onMounted(() => {
  void renderWidget()
  if (container.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (renderedSize && renderedSize !== widgetSize()) void renderWidget()
    })
    resizeObserver.observe(container.value)
  }
})
onBeforeUnmount(() => {
  disposed = true
  resizeObserver?.disconnect()
  if (widgetId !== undefined) window.turnstile?.remove(widgetId)
})
</script>

<style scoped>
.turnstile-captcha { display: grid; gap: 8px; min-width: 0; width: 100%; text-align: center; }
.turnstile-widget { min-height: 65px; width: 100%; }
.turnstile-captcha:not(.is-compact) .turnstile-widget :deep(> div) { width: 100%; }
.is-compact .turnstile-widget { min-height: 140px; }
.is-compact .turnstile-widget :deep(> div) { margin-inline: auto; }
p { margin: 0; font-size: 12px; color: #666; }
button { justify-self: center; background: none; border: 0; padding: 8px; color: #1989fa; cursor: pointer; }
</style>
