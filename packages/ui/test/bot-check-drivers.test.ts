import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it, vi } from 'vitest'
import {
  BotCheckError,
  HCaptchaWidget,
  RecaptchaWidget,
  TurnstileWidget,
  useBotCheck,
} from '../src/primitives/bot-check.js'
import {
  AbstractBotCheckWidgetDriver,
  botCheckWidgetDriverFactory,
  BotCheckWidgetDriverFactory,
  ExternalScriptRegistry,
  HCaptchaWidgetDriver,
  RecaptchaWidgetDriver,
  TurnstileWidgetDriver,
  type BotCheckContainerLike,
  type BotCheckWindowLike,
  type ScriptDomAdapter,
  type ScriptElementHandle,
} from '../src/primitives/bot-check-drivers.js'

interface MockScriptElement extends ScriptElementHandle {
  id: string
  src: string
  removed: boolean
  trigger(type: 'load' | 'error'): void
}

function createMockScriptDom(): {
  adapter: ScriptDomAdapter
  scripts: Map<string, MockScriptElement>
  createdCount: () => number
} {
  const scripts = new Map<string, MockScriptElement>()
  let count = 0
  return {
    scripts,
    createdCount: () => count,
    adapter: {
      findById: id => scripts.get(id) ?? null,
      mountScript({ id, src, onLoad, onError }) {
        count += 1
        const listeners: Record<'load' | 'error', Set<() => void>> = {
          load: new Set([onLoad]),
          error: new Set([onError]),
        }
        const element: MockScriptElement = {
          id,
          src,
          removed: false,
          dataset: {},
          addEventListener(type, listener) {
            listeners[type].add(listener)
          },
          removeEventListener(type, listener) {
            listeners[type].delete(listener)
          },
          remove() {
            element.removed = true
            scripts.delete(id)
          },
          trigger(type) {
            for (const listener of [...listeners[type]]) {
              listener()
            }
          },
        }
        scripts.set(id, element)
        return element
      },
    },
  }
}

describe('@misebako/ui ExternalScriptRegistry', () => {
  it('injects once, emits lifecycle events, shares pending/cached scripts, and replaces errored scripts on retry', () => {
    const dom = createMockScriptDom()
    const registry = new ExternalScriptRegistry(dom.adapter)
    const events: string[] = []

    registry.on('script:loading', e => events.push(`loading:${e.id}:${e.attempt}`))
    registry.on('script:loaded', e => events.push(`loaded:${e.id}:${e.cached}`))
    registry.on('script:error', e => events.push(`error:${e.id}:${e.attempt}`))

    const onLoad1 = vi.fn()
    const onLoad2 = vi.fn()
    const onError1 = vi.fn()

    const cleanup1 = registry.load({
      id: 'script-a',
      src: 'https://example.com/a.js',
      onLoad: onLoad1,
      onError: onError1,
    })
    const cleanup2 = registry.load({
      id: 'script-a',
      src: 'https://example.com/a.js',
      onLoad: onLoad2,
      onError: onError1,
    })

    expect(dom.createdCount()).toBe(1)
    // Simulate StrictMode unmount of first subscriber before script resolves
    cleanup1()
    dom.scripts.get('script-a')!.trigger('load')

    expect(onLoad1).not.toHaveBeenCalled()
    expect(onLoad2).toHaveBeenCalledTimes(1)
    expect(dom.scripts.get('script-a')!.dataset.loaded).toBe('1')
    cleanup2()

    // Cached script triggers immediate load without reinjection
    const onLoad3 = vi.fn()
    registry.load({
      id: 'script-a',
      src: 'https://example.com/a.js',
      onLoad: onLoad3,
      onError: onError1,
    })
    expect(dom.createdCount()).toBe(1)
    expect(onLoad3).toHaveBeenCalledTimes(1)

    // Errored script behavior: attempt 0 reports error without removing; attempt > 0 removes & replaces
    const onErrorFail = vi.fn()
    registry.load({
      id: 'script-b',
      src: 'https://example.com/b.js',
      attempt: 0,
      onLoad: vi.fn(),
      onError: onErrorFail,
    })
    const firstB = dom.scripts.get('script-b')!
    firstB.trigger('error')
    expect(firstB.dataset.errored).toBe('1')
    expect(onErrorFail).toHaveBeenCalledTimes(1)

    const onErrorSecond = vi.fn()
    registry.load({
      id: 'script-b',
      src: 'https://example.com/b.js',
      attempt: 0,
      onLoad: vi.fn(),
      onError: onErrorSecond,
    })
    expect(onErrorSecond).toHaveBeenCalledTimes(1)
    expect(firstB.removed).toBe(false)

    const onLoadRetry = vi.fn()
    registry.load({
      id: 'script-b',
      src: 'https://example.com/b.js',
      attempt: 1,
      onLoad: onLoadRetry,
      onError: vi.fn(),
    })
    expect(firstB.removed).toBe(true)
    expect(dom.createdCount()).toBe(3)
    dom.scripts.get('script-b')!.trigger('load')
    expect(onLoadRetry).toHaveBeenCalledTimes(1)

    expect(events).toEqual([
      'loading:script-a:0',
      'loaded:script-a:false',
      'loaded:script-a:true',
      'loading:script-b:0',
      'error:script-b:0',
      'error:script-b:0',
      'loading:script-b:1',
      'loaded:script-b:false',
    ])
  })

  it('safely no-ops when src is null or no DOM is available (SSR)', () => {
    const registry = new ExternalScriptRegistry()
    const onLoad = vi.fn()
    const onError = vi.fn()
    const unsub1 = registry.load({ id: 'x', src: null, onLoad, onError })
    const unsub2 = registry.load({ id: 'x', src: 'https://example.com/x.js', onLoad, onError })
    unsub1()
    unsub2()
    expect(onLoad).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
  })
})

describe('@misebako/ui BotCheckWidgetDriver & factory', () => {
  it('exposes all active providers through BotCheckWidgetDriverFactory', () => {
    expect(botCheckWidgetDriverFactory).toBeInstanceOf(BotCheckWidgetDriverFactory)
    expect(botCheckWidgetDriverFactory.listProviders()).toEqual(['turnstile', 'hcaptcha', 'recaptcha'])
    expect(botCheckWidgetDriverFactory.get('turnstile')).toBeInstanceOf(TurnstileWidgetDriver)
    expect(botCheckWidgetDriverFactory.get('hcaptcha')).toBeInstanceOf(HCaptchaWidgetDriver)
    expect(botCheckWidgetDriverFactory.get('recaptcha')).toBeInstanceOf(RecaptchaWidgetDriver)
    expect(botCheckWidgetDriverFactory.get('turnstile')).toBeInstanceOf(AbstractBotCheckWidgetDriver)
  })

  it('computes script specs, visibility, and skeleton heights identically per provider', () => {
    const turnstile = botCheckWidgetDriverFactory.get('turnstile')
    const hcaptcha = botCheckWidgetDriverFactory.get('hcaptcha')
    const recaptcha = botCheckWidgetDriverFactory.get('recaptcha')

    expect(turnstile.isVisible({})).toBe(true)
    expect(turnstile.skeletonHeight(false)).toBe(65)
    expect(turnstile.skeletonHeight(true)).toBe(140)
    expect(turnstile.getScriptSpec({ siteKey: 'k', locale: 'en-US' })).toEqual({
      id: 'store-bot-check-turnstile',
      src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
    })

    expect(hcaptcha.isVisible({})).toBe(true)
    expect(hcaptcha.skeletonHeight(false)).toBe(78)
    expect(hcaptcha.skeletonHeight(true)).toBe(144)
    expect(hcaptcha.getScriptSpec({ siteKey: 'k', locale: 'zh-HK' })).toEqual({
      id: 'store-bot-check-hcaptcha-zh-TW',
      src: 'https://js.hcaptcha.com/1/api.js?render=explicit&hl=zh-TW',
    })

    expect(recaptcha.isVisible({ mode: 'v2' })).toBe(true)
    expect(recaptcha.isVisible({ mode: 'v3' })).toBe(false)
    expect(recaptcha.skeletonHeight(false)).toBe(78)
    expect(recaptcha.skeletonHeight(true)).toBe(144)
    expect(recaptcha.getScriptSpec({ siteKey: 'key+1', locale: 'zh-HK', mode: 'v3' })).toEqual({
      id: 'store-bot-check-recaptcha-v3-zh-HK',
      src: 'https://www.google.com/recaptcha/api.js?render=key%2B1&hl=zh-HK',
    })
    expect(recaptcha.getScriptSpec({ siteKey: 'key+1', locale: 'fr-FR', mode: 'v2' })).toEqual({
      id: 'store-bot-check-recaptcha-v2-en',
      src: 'https://www.google.com/recaptcha/api.js?render=explicit&hl=en',
    })
  })

  it('mounts, resets, handles tokens/failures, and unmounts Turnstile and hCaptcha widgets', () => {
    const container: BotCheckContainerLike = { replaceChildren: vi.fn() }

    // Turnstile
    let turnstileOpts: Parameters<NonNullable<BotCheckWindowLike['turnstile']>['render']>[1] | null = null
    const turnstileWindow: BotCheckWindowLike = {
      turnstile: {
        render(_el, opts) {
          turnstileOpts = opts
          return 'ts-1'
        },
        reset: vi.fn(),
        remove: vi.fn(),
      },
    }
    const tsTokens: string[] = []
    const tsFailures: string[] = []
    const tsDriver = botCheckWidgetDriverFactory.get('turnstile')
    expect(tsDriver.isApiReady(turnstileWindow)).toBe(true)
    const tsMounted = tsDriver.mount(
      container,
      { siteKey: 'site-ts', scene: 'login', locale: 'fr-FR', theme: 'dark', compact: false },
      { onToken: t => tsTokens.push(t), onFailure: k => tsFailures.push(k) },
      turnstileWindow,
    )
    expect(turnstileOpts!.language).toBe('auto')
    expect(turnstileOpts!.size).toBe('flexible')
    turnstileOpts!.callback('tok-ts')
    expect(turnstileOpts!['error-callback']()).toBe(true)
    tsMounted!.reset()
    tsMounted!.unmount()
    turnstileOpts!.callback('stale-after-unmount')

    expect(tsTokens).toEqual(['tok-ts'])
    expect(tsFailures).toEqual(['widget'])
    expect(turnstileWindow.turnstile!.reset).toHaveBeenCalledWith('ts-1')
    expect(turnstileWindow.turnstile!.remove).toHaveBeenCalledWith('ts-1')

    // hCaptcha
    let hcaptchaOpts: Parameters<NonNullable<BotCheckWindowLike['hcaptcha']>['render']>[1] | null = null
    const hcaptchaWindow: BotCheckWindowLike = {
      hcaptcha: {
        render(_el, opts) {
          hcaptchaOpts = opts
          return 'hc-1'
        },
        reset: vi.fn(),
        remove: vi.fn(),
      },
    }
    const hcTokens: string[] = []
    const hcFailures: string[] = []
    const hcDriver = botCheckWidgetDriverFactory.get('hcaptcha')
    const hcMounted = hcDriver.mount(
      container,
      { siteKey: 'site-hc', scene: 'login', locale: 'zh-CN', theme: 'light', compact: true },
      { onToken: t => hcTokens.push(t), onFailure: k => hcFailures.push(k) },
      hcaptchaWindow,
    )
    expect(hcaptchaOpts!.size).toBe('compact')
    expect(hcaptchaOpts!.hl).toBe('zh-CN')
    hcaptchaOpts!.callback('tok-hc')
    hcaptchaOpts!['chalexpired-callback']()
    hcMounted!.reset()
    hcMounted!.unmount()

    expect(hcTokens).toEqual(['tok-hc'])
    expect(hcFailures).toEqual(['widget'])
    expect(hcaptchaWindow.hcaptcha!.reset).toHaveBeenCalledWith('hc-1')
    expect(hcaptchaWindow.hcaptcha!.remove).toHaveBeenCalledWith('hc-1')
  })

  it('supports reCAPTCHA v2 mount lifecycle and v3 executor error semantics', async () => {
    const recaptcha = botCheckWidgetDriverFactory.get('recaptcha')
    const container: BotCheckContainerLike = { replaceChildren: vi.fn() }
    const readyQueue: Array<() => void> = []
    let v2Opts: Parameters<NonNullable<BotCheckWindowLike['grecaptcha']>['render']>[1] | null = null

    const grecaptchaWindow: BotCheckWindowLike = {
      grecaptcha: {
        ready(cb) {
          readyQueue.push(cb)
        },
        render(_el, opts) {
          v2Opts = opts
          return 7
        },
        reset: vi.fn(),
        execute: vi.fn(async () => 'v3-token'),
      },
    }

    const v2Tokens: string[] = []
    const v2Failures: string[] = []
    const mounted = recaptcha.mount(
      container,
      { siteKey: 'site-rc', scene: 'payment', locale: 'en-US', theme: 'light', compact: false, mode: 'v2' },
      { onToken: t => v2Tokens.push(t), onFailure: k => v2Failures.push(k) },
      grecaptchaWindow,
    )
    expect(readyQueue).toHaveLength(1)
    readyQueue.shift()!()
    expect(container.replaceChildren).toHaveBeenCalledTimes(1)
    v2Opts!.callback('tok-v2')
    mounted!.reset()
    mounted!.unmount()
    expect(grecaptchaWindow.grecaptcha!.reset).toHaveBeenCalledWith(7)
    expect(container.replaceChildren).toHaveBeenCalledTimes(2)
    expect(v2Tokens).toEqual(['tok-v2'])

    // v3 executor success and failures
    expect(recaptcha.createExecutor({ siteKey: 'site-rc', scene: 'login', mode: 'v2' }, { onFailure: vi.fn() }, grecaptchaWindow)).toBeNull()

    const failSpy = vi.fn()
    const execOk = recaptcha.createExecutor(
      { siteKey: 'site-rc', scene: 'login', mode: 'v3' },
      { onFailure: failSpy },
      {
        grecaptcha: {
          ready: cb => cb(),
          render: () => 0,
          reset: vi.fn(),
          execute: vi.fn(async () => 'v3-tok'),
        },
      },
    )!
    await expect(execOk()).resolves.toBe('v3-tok')

    const execEmpty = recaptcha.createExecutor(
      { siteKey: 'site-rc', scene: 'login', mode: 'v3' },
      { onFailure: failSpy },
      {
        grecaptcha: {
          ready: cb => cb(),
          render: () => 0,
          reset: vi.fn(),
          execute: vi.fn(async () => ''),
        },
      },
    )!
    await expect(execEmpty()).rejects.toMatchObject({ code: 'bot_check_failed' })
    expect(failSpy).toHaveBeenCalledWith('widget')

    const execMissing = recaptcha.createExecutor(
      { siteKey: 'site-rc', scene: 'login', mode: 'v3' },
      { onFailure: failSpy },
      {},
    )!
    await expect(execMissing()).rejects.toMatchObject({ code: 'bot_check_unavailable' })
    expect(failSpy).toHaveBeenCalledWith('script')
  })

  it('preserves exact SSR skeleton ARIA markup and useBotCheck dispatch across providers', () => {
    const render = (node: ReturnType<typeof createElement>) =>
      renderToStaticMarkup(createElement(MantineProvider, { children: node }))

    const tsHtml = render(
      createElement(TurnstileWidget, {
        siteKey: 'ts-key',
        scene: 'login',
        locale: 'en-US',
        theme: 'light',
        compact: false,
        onToken: () => {},
        onFailure: () => {},
        registerReset: () => {},
      }),
    )
    expect(tsHtml).toContain('role="status"')
    expect(tsHtml).toContain('aria-busy="true"')

    const hcHtml = render(
      createElement(HCaptchaWidget, {
        siteKey: 'hc-key',
        locale: 'en-US',
        theme: 'light',
        compact: true,
        onToken: () => {},
        onFailure: () => {},
        registerReset: () => {},
      }),
    )
    expect(hcHtml).toContain('role="status"')
    expect(hcHtml).toContain('aria-busy="true"')

    const rcV3Html = render(
      createElement(RecaptchaWidget, {
        siteKey: 'rc-key',
        mode: 'v3',
        scene: 'login',
        locale: 'en-US',
        theme: 'light',
        compact: false,
        onToken: () => {},
        onFailure: () => {},
        registerReset: () => {},
        registerExecute: () => {},
      }),
    )
    expect(rcV3Html).not.toContain('<div')
    expect(rcV3Html).not.toContain('role="status"')

    const failedHtml = render(
      createElement(TurnstileWidget, {
        siteKey: 'ts-key',
        scene: 'login',
        locale: 'en-US',
        theme: 'light',
        compact: false,
        failed: true,
        onToken: () => {},
        onFailure: () => {},
        registerReset: () => {},
      }),
    )
    expect(failedHtml).not.toContain('role="status"')
    expect(failedHtml).not.toContain('aria-busy="true"')

    let capturedBlocked = false
    function HookProbe({ provider, siteKey }: { provider: 'turnstile' | 'recaptcha'; siteKey: string | null }) {
      const check = useBotCheck(
        provider === 'turnstile'
          ? {
              enabled: true,
              provider: 'turnstile',
              siteKey,
              scenes: { login: true, signup: false, guest: false, payment: false, sms: false },
            }
          : {
              enabled: true,
              provider: 'recaptcha',
              mode: 'v3',
              siteKey,
              scenes: { login: true, signup: false, guest: false, payment: false, sms: false },
            },
        'login',
        {
          locale: 'en-US',
          labels: { failed: 'Failed', unavailable: 'Unavailable', retry: 'Retry', reload: 'Reload' },
        },
      )
      capturedBlocked = check.blocked
      return createElement('div', null, check.field)
    }

    const hookTsHtml = render(createElement(HookProbe, { provider: 'turnstile', siteKey: 'site-123' }))
    expect(capturedBlocked).toBe(true)
    expect(hookTsHtml).toContain('role="status"')
    expect(hookTsHtml).toContain('aria-busy="true"')

    const hookMissingKeyHtml = render(createElement(HookProbe, { provider: 'turnstile', siteKey: null }))
    expect(capturedBlocked).toBe(true)
    expect(hookMissingKeyHtml).toContain('role="alert"')
    expect(hookMissingKeyHtml).toContain('Unavailable')

    const hookV3Html = render(createElement(HookProbe, { provider: 'recaptcha', siteKey: 'site-v3' }))
    expect(capturedBlocked).toBe(false)
    expect(hookV3Html).not.toContain('role="status"')
    expect(new BotCheckError('bot_check_failed').code).toBe('bot_check_failed')
  })
})
