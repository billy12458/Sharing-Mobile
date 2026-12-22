export interface TurnstileApi {
  render(container: HTMLElement, options: {
    sitekey: string
    size: 'compact' | 'flexible'
    theme: 'light'
    action: string
    'response-field': boolean
    callback: (token: string) => void
    'expired-callback': () => void
    'timeout-callback': () => void
    'error-callback': () => void
  }): string
  remove(widgetId: string): void
}

let pending: Promise<TurnstileApi> | undefined

export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (pending) return pending
  pending = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script')
    const timer = window.setTimeout(fail, 20000)
    function fail() {
      window.clearTimeout(timer)
      script.remove()
      reject(new Error('Unable to load Turnstile'))
    }
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.onload = () => {
      if (!window.turnstile) { fail(); return }
      window.clearTimeout(timer)
      resolve(window.turnstile)
    }
    script.onerror = fail
    document.head.appendChild(script)
  }).catch(error => { pending = undefined; throw error })
  return pending
}
