/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_AI_API_BASE_URL?: string
  readonly VITE_TURNSTILE_SITE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare global {
  interface Window {
    turnstile?: import('./utils/turnstile').TurnstileApi
    grecaptcha?: {
      render: (
        container: string | HTMLElement,
        options: {
          sitekey: string
          callback?: (token: string) => void
          'expired-callback'?: () => void
          'error-callback'?: () => void
        },
      ) => number
      getResponse?(widgetId?: number): string
      reset?(widgetId?: number): void
    }
    onRecaptchaLoaded?: () => void
  }
}

export {}
