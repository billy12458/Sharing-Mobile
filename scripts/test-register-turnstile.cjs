// Exercise the actual registration script with simulated API responses.
const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const ts = require('typescript')

function compileScript(file) {
  const source = fs.readFileSync(file, 'utf8').match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1]
    .replace(/import\s+[\s\S]*?\s+from\s+['"][^'"]+['"]\s*/g, '')
    .replace(/import\.meta\.env/g, '{}')
  return ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText
}

async function testRegistration() {
  const requests = []
  let response = { status: 200 }
  let fail = false
  const context = vm.createContext({
    ref: value => ({ value }), reactive: value => value,
    useI18n: () => ({ t: key => key }), useRouter: () => ({ push: async () => {} }),
    showFailToast: () => {}, showSuccessToast: () => {},
    sendRegisterEmailCode: async (email, token) => {
      requests.push({ email, token })
      if (fail) throw new Error('network')
      return response
    },
  })
  vm.runInContext(compileScript('src/views/Register.vue'), context)
  const run = code => vm.runInContext(code, context)
  for (const email of ['user@example.com', 'user+test@example.com', 'user@mail.example.info', "o'connor@example.museum"]) {
    assert.equal(run(`validateEmail(${JSON.stringify(email)})`), true, `Valid email rejected: ${email}`)
  }
  for (const email of ['not-an-email', 'user@@example.com', 'user@example', 'user @example.com', '.user@example.com', 'user..name@example.com', 'user@-example.com', 'user@example..com']) {
    assert.equal(run(`validateEmail(${JSON.stringify(email)})`), false, `Invalid email accepted: ${email}`)
  }
  run("form.email = 'user@example.com'; agreed.value = true")
  await run('openActivation()')
  assert.equal(requests.length, 0, 'No token must block registration')
  run("captchaToken.value = 'valid'; agreed.value = false")
  await run('openActivation()')
  assert.equal(requests.length, 0, 'Agreement is still required')
  run('agreed.value = true')
  response = { status: 403 }
  await run('openActivation()')
  assert.equal(run('activateVisible.value'), false, 'Server rejection must not open activation')
  assert.equal(run('captchaToken.value'), '', 'Rejected tokens must be discarded')
  response = { status: 200 }
  run("captchaToken.value = 'fresh'")
  await run('openActivation()')
  assert.equal(run('activateVisible.value'), true)
  assert.deepEqual(requests.at(-1), { email: 'user@example.com', token: 'fresh' })
  assert.equal(run('captchaToken.value'), '', 'Tokens must not be reused after sending')
  const count = requests.length
  await run('resendCode()')
  assert.equal(requests.length, count, 'Resending requires a fresh token')
  run("form.email = 'changed@example.com'; captchaToken.value = 'resend'")
  await run('resendCode()')
  assert.equal(requests.at(-1).email, 'user@example.com', 'Resend stays bound to the activation email')
  fail = true
  run("captchaToken.value = 'retry'")
  await run('resendCode()')
  assert.equal(run('captchaToken.value'), '')
  assert.equal(run('sendingCode.value'), false, 'Network failures must release loading state')
}

async function testWidget() {
  let options, unmount, removed = 0
  const tokens = []
  const api = {
    render: (_container, value) => { options = value; return 'widget-id' },
    remove: () => { removed++ },
  }
  const context = vm.createContext({
    ref: value => ({ value }), defineEmits: () => (_event, token) => tokens.push(token),
    useI18n: () => ({ t: key => key }), onMounted: () => {},
    onBeforeUnmount: fn => { unmount = fn }, loadTurnstile: async () => api,
    window: { turnstile: api },
  })
  vm.runInContext(compileScript('src/components/TurnstileCaptcha.vue'), context)
  vm.runInContext('container.value = { clientWidth: 340 }', context)
  await vm.runInContext('renderWidget()', context)
  assert.equal(options.size, 'flexible', 'Use the full field width when at least 300px is available')
  vm.runInContext('container.value.clientWidth = 280', context)
  await vm.runInContext('renderWidget()', context)
  assert.equal(options.size, 'compact')
  assert.equal(options.action, 'register')
  options.callback('success-token')
  assert.equal(tokens.at(-1), 'success-token')
  for (const event of ['expired-callback', 'timeout-callback', 'error-callback']) {
    options.callback('success-token')
    options[event]()
    assert.equal(tokens.at(-1), '', `${event} must invalidate the token`)
  }
  unmount()
  const count = tokens.length
  options.callback('late-token')
  assert.equal(tokens.length, count, 'Removed widgets must ignore late success callbacks')
  assert.equal(removed, 2)
}

Promise.resolve().then(testRegistration).then(testWidget).then(() => {
  console.log('PASS: registration gating, rejection, activation, fresh-token resend, expiry/error and widget cleanup')
}).catch(error => { console.error(error); process.exitCode = 1 })
