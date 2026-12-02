import type { BotCheckProvider, BotCheckScene, RecaptchaMode } from '@misebako/sdk/schemas'

export type ActiveBotCheckProvider = Exclude<BotCheckProvider, 'none'>

const challengeLanguages: Record<string, string> = {
  'en-US': 'en',
  'zh-CN': 'zh-CN',
  'zh-HK': 'zh-TW',
}

const recaptchaLanguages: Record<string, string> = {
  'en-US': 'en',
  'zh-CN': 'zh-CN',
  'zh-HK': 'zh-HK',
}

/** Error raised during client-side human verification execution. */
export class BotCheckError extends Error {
  readonly code: 'bot_check_failed' | 'bot_check_unavailable'

  constructor(code: 'bot_check_failed' | 'bot_check_unavailable') {
    super(code)
    this.name = 'BotCheckError'
    this.code = code
  }
}

export type TurnstileApi = {
  ready?(callback: () => void): void
  render(
    container: BotCheckContainerLike,
    options: {
      sitekey: string
      action: BotCheckScene
      language: string
      theme: 'light' | 'dark'
      size: 'flexible' | 'compact'
      callback(token: string): void
      'expired-callback'(): void
      'timeout-callback'(): void
      'error-callback'(): boolean
      retry: 'never'
      'refresh-expired': 'manual'
      'refresh-timeout': 'manual'
      'response-field': false
    },
  ): string
  reset(id: string): void
  remove(id: string): void
}

export type HCaptchaApi = {
  render(
    container: BotCheckContainerLike,
    options: {
      sitekey: string
      theme: 'light' | 'dark'
      size: 'normal' | 'compact'
      hl?: string
      callback(token: string): void
      'expired-callback'(): void
      'chalexpired-callback'(): void
      'error-callback'(): void
    },
  ): string
  reset(id: string): void
  remove(id: string): void
}

export type GrecaptchaApi = {
  ready(callback: () => void): void
  render(
    container: BotCheckContainerLike,
    options: {
      sitekey: string
      theme: 'light' | 'dark'
      size: 'normal' | 'compact'
      callback(token: string): void
      'expired-callback'(): void
      'error-callback'(): void
    },
  ): number
  reset(id?: number): void
  execute(siteKey: string, options: { action: string }): Promise<string>
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
    hcaptcha?: HCaptchaApi
    grecaptcha?: GrecaptchaApi
  }
}

export interface BotCheckContainerLike {
  replaceChildren(): void
}

export interface BotCheckWindowLike {
  turnstile?: TurnstileApi
  hcaptcha?: HCaptchaApi
  grecaptcha?: GrecaptchaApi
}

export interface ScriptElementHandle {
  readonly dataset: Record<string, string | undefined>
  addEventListener(type: 'load' | 'error', listener: () => void): void
  removeEventListener(type: 'load' | 'error', listener: () => void): void
  remove(): void
}

export interface ScriptDomAdapter {
  findById(id: string): ScriptElementHandle | null
  mountScript(attrs: {
    id: string
    src: string
    onLoad: () => void
    onError: () => void
  }): ScriptElementHandle
}

/** Lifecycle events emitted by `ExternalScriptRegistry`. */
export interface ScriptLoadEventMap {
  'script:loading': { readonly id: string; readonly src: string; readonly attempt: number }
  'script:loaded': { readonly id: string; readonly src: string; readonly cached: boolean }
  'script:error': { readonly id: string; readonly src: string; readonly attempt: number }
}

type ScriptListenerBuckets = {
  [K in keyof ScriptLoadEventMap]: Set<(payload: ScriptLoadEventMap[K]) => void>
}

function createBrowserScriptAdapter(): ScriptDomAdapter | null {
  if (typeof document === 'undefined') return null
  const doc = document
  return {
    findById: id => doc.getElementById(id),
    mountScript({ id, src, onLoad, onError }) {
      const script = doc.createElement('script')
      script.id = id
      script.src = src
      script.async = true
      script.defer = true
      script.addEventListener('load', onLoad)
      script.addEventListener('error', onError)
      doc.head.appendChild(script)
      return script
    },
  }
}

/**
 * Event-driven registry managing shared `<script>` injection, load/error subscriptions,
 * and retry replacement cleanly across bot-check widgets.
 */
export class ExternalScriptRegistry {
  private readonly adapterProvider: () => ScriptDomAdapter | null
  private readonly listeners: ScriptListenerBuckets = {
    'script:loading': new Set(),
    'script:loaded': new Set(),
    'script:error': new Set(),
  }

  constructor(adapter?: ScriptDomAdapter) {
    this.adapterProvider = adapter ? () => adapter : createBrowserScriptAdapter
  }

  on<K extends keyof ScriptLoadEventMap>(
    event: K,
    listener: (payload: ScriptLoadEventMap[K]) => void,
  ): () => void {
    const bucket = this.listeners[event]
    bucket.add(listener)
    return () => {
      bucket.delete(listener)
    }
  }

  load(options: {
    readonly id: string
    readonly src: string | null
    readonly attempt?: number
    readonly onLoad: () => void
    readonly onError: () => void
  }): () => void {
    const { id, src, attempt = 0, onLoad, onError } = options
    if (!src) return () => {}
    const adapter = this.adapterProvider()
    if (!adapter) return () => {}

    let active = true
    const handleLoad = () => {
      if (active) onLoad()
    }
    const handleError = () => {
      if (active) onError()
    }

    const existing = adapter.findById(id)
    if (existing) {
      if (existing.dataset.loaded === '1') {
        this.emit('script:loaded', { id, src, cached: true })
        handleLoad()
        return () => {
          active = false
        }
      }
      if (existing.dataset.errored === '1') {
        if (attempt > 0) {
          existing.remove()
        } else {
          this.emit('script:error', { id, src, attempt })
          handleError()
          return () => {
            active = false
          }
        }
      } else {
        existing.addEventListener('load', handleLoad)
        existing.addEventListener('error', handleError)
        return () => {
          active = false
          existing.removeEventListener('load', handleLoad)
          existing.removeEventListener('error', handleError)
        }
      }
    }

    this.emit('script:loading', { id, src, attempt })
    let scriptRef: ScriptElementHandle | null = null
    let settledState: 'loaded' | 'errored' | null = null
    const onScriptLoad = () => {
      if (scriptRef) scriptRef.dataset.loaded = '1'
      else settledState = 'loaded'
      this.emit('script:loaded', { id, src, cached: false })
      handleLoad()
    }
    const onScriptError = () => {
      if (scriptRef) scriptRef.dataset.errored = '1'
      else settledState = 'errored'
      this.emit('script:error', { id, src, attempt })
      handleError()
    }
    scriptRef = adapter.mountScript({
      id,
      src,
      onLoad: onScriptLoad,
      onError: onScriptError,
    })
    if (settledState === 'loaded') scriptRef.dataset.loaded = '1'
    else if (settledState === 'errored') scriptRef.dataset.errored = '1'

    return () => {
      active = false
    }
  }

  private emit<K extends keyof ScriptLoadEventMap>(event: K, payload: ScriptLoadEventMap[K]): void {
    const bucket = this.listeners[event]
    if (bucket.size === 0) return
    for (const listener of [...bucket]) {
      listener(payload)
    }
  }
}

export const externalScriptRegistry = new ExternalScriptRegistry()

export interface BotCheckScriptSpec {
  readonly id: string
  readonly src: string
}

export interface BotCheckDriverRenderContext {
  readonly siteKey: string
  readonly scene: BotCheckScene
  readonly locale: string
  readonly theme: 'light' | 'dark'
  readonly compact: boolean
  readonly mode?: RecaptchaMode
}

export interface BotCheckDriverCallbacks {
  readonly onToken: (token: string) => void
  readonly onFailure: (kind: 'widget' | 'script') => void
}

export interface BotCheckMountedWidget {
  reset(): void
  unmount(): void
}

/** Provider driver contract encapsulating script metadata, readiness, DOM mounting, reset, and execution. */
export interface BotCheckWidgetDriver {
  readonly provider: ActiveBotCheckProvider
  isVisible(ctx: Pick<BotCheckDriverRenderContext, 'mode'>): boolean
  skeletonHeight(compact: boolean): number
  getScriptSpec(ctx: Pick<BotCheckDriverRenderContext, 'siteKey' | 'locale' | 'mode'>): BotCheckScriptSpec
  getRenderKey(ctx: BotCheckDriverRenderContext): string
  isApiReady(win?: BotCheckWindowLike): boolean
  mount(
    container: BotCheckContainerLike | null,
    ctx: BotCheckDriverRenderContext,
    callbacks: BotCheckDriverCallbacks,
    win?: BotCheckWindowLike,
  ): BotCheckMountedWidget | null
  createExecutor(
    ctx: Pick<BotCheckDriverRenderContext, 'siteKey' | 'scene' | 'mode'>,
    callbacks: Pick<BotCheckDriverCallbacks, 'onFailure'>,
    win?: BotCheckWindowLike,
  ): (() => Promise<string>) | null
}

function getDefaultWindow(): BotCheckWindowLike | undefined {
  return typeof window !== 'undefined' ? window : undefined
}

/** Shared base driver implementing common visibility, readiness, and active-lifecycle mounting guards. */
export abstract class AbstractBotCheckWidgetDriver implements BotCheckWidgetDriver {
  abstract readonly provider: ActiveBotCheckProvider

  isVisible(_ctx: Pick<BotCheckDriverRenderContext, 'mode'>): boolean {
    return true
  }

  abstract skeletonHeight(compact: boolean): number

  abstract getScriptSpec(ctx: Pick<BotCheckDriverRenderContext, 'siteKey' | 'locale' | 'mode'>): BotCheckScriptSpec

  abstract getRenderKey(ctx: BotCheckDriverRenderContext): string

  isApiReady(win: BotCheckWindowLike | undefined = getDefaultWindow()): boolean {
    return Boolean(win && this.getProviderApi(win))
  }

  mount(
    container: BotCheckContainerLike | null,
    ctx: BotCheckDriverRenderContext,
    callbacks: BotCheckDriverCallbacks,
    win: BotCheckWindowLike | undefined = getDefaultWindow(),
  ): BotCheckMountedWidget | null {
    if (!this.isVisible(ctx)) return null
    if (!win) {
      callbacks.onFailure('script')
      return null
    }
    let active = true
    const isActive = () => active
    const handle = this.mountWithWindow(container, ctx, callbacks, win, isActive)
    if (!handle) return null
    return {
      reset: () => handle.reset(),
      unmount: () => {
        active = false
        handle.unmount()
      },
    }
  }

  createExecutor(
    _ctx: Pick<BotCheckDriverRenderContext, 'siteKey' | 'scene' | 'mode'>,
    _callbacks: Pick<BotCheckDriverCallbacks, 'onFailure'>,
    _win: BotCheckWindowLike | undefined = getDefaultWindow(),
  ): (() => Promise<string>) | null {
    return null
  }

  protected abstract getProviderApi(win: BotCheckWindowLike): unknown

  protected abstract mountWithWindow(
    container: BotCheckContainerLike | null,
    ctx: BotCheckDriverRenderContext,
    callbacks: BotCheckDriverCallbacks,
    win: BotCheckWindowLike,
    isActive: () => boolean,
  ): BotCheckMountedWidget | null
}

/** Concrete widget driver for Cloudflare Turnstile. */
export class TurnstileWidgetDriver extends AbstractBotCheckWidgetDriver {
  readonly provider = 'turnstile' as const

  skeletonHeight(compact: boolean): number {
    return compact ? 140 : 65
  }

  getScriptSpec(): BotCheckScriptSpec {
    return {
      id: 'store-bot-check-turnstile',
      src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
    }
  }

  getRenderKey(ctx: BotCheckDriverRenderContext): string {
    return JSON.stringify([ctx.siteKey, ctx.scene, ctx.locale, ctx.theme, ctx.compact])
  }

  protected getProviderApi(win: BotCheckWindowLike): TurnstileApi | undefined {
    return win.turnstile
  }

  protected mountWithWindow(
    container: BotCheckContainerLike | null,
    ctx: BotCheckDriverRenderContext,
    callbacks: BotCheckDriverCallbacks,
    win: BotCheckWindowLike,
    isActive: () => boolean,
  ): BotCheckMountedWidget | null {
    const api = win.turnstile
    if (!api || !container || typeof api.render !== 'function') {
      callbacks.onFailure('script')
      return null
    }
    let widgetId: string | null = null
    const fail = () => {
      if (isActive()) callbacks.onFailure('widget')
      return true
    }
    try {
      widgetId = api.render(container, {
        sitekey: ctx.siteKey,
        action: ctx.scene,
        theme: ctx.theme,
        size: ctx.compact ? 'compact' : 'flexible',
        language: challengeLanguages[ctx.locale] ?? 'auto',
        retry: 'never',
        'refresh-expired': 'manual',
        'refresh-timeout': 'manual',
        'response-field': false,
        callback: value => {
          if (isActive()) callbacks.onToken(value)
        },
        'expired-callback': fail,
        'timeout-callback': fail,
        'error-callback': fail,
      })
    } catch {
      if (isActive()) callbacks.onFailure('script')
    }
    return {
      reset() {
        if (widgetId !== null) win.turnstile?.reset(widgetId)
      },
      unmount() {
        if (widgetId !== null) {
          try {
            api.remove(widgetId)
          } catch {
            /* noop */
          }
          widgetId = null
        }
      },
    }
  }
}

/** Concrete widget driver for hCaptcha. */
export class HCaptchaWidgetDriver extends AbstractBotCheckWidgetDriver {
  readonly provider = 'hcaptcha' as const

  skeletonHeight(compact: boolean): number {
    return compact ? 144 : 78
  }

  getScriptSpec(ctx: Pick<BotCheckDriverRenderContext, 'locale'>): BotCheckScriptSpec {
    const hl = challengeLanguages[ctx.locale] ?? 'en'
    return {
      id: `store-bot-check-hcaptcha-${hl}`,
      src: `https://js.hcaptcha.com/1/api.js?render=explicit&hl=${hl}`,
    }
  }

  getRenderKey(ctx: BotCheckDriverRenderContext): string {
    const hl = challengeLanguages[ctx.locale] ?? 'en'
    return JSON.stringify([ctx.siteKey, hl, ctx.theme, ctx.compact])
  }

  protected getProviderApi(win: BotCheckWindowLike): HCaptchaApi | undefined {
    return win.hcaptcha
  }

  protected mountWithWindow(
    container: BotCheckContainerLike | null,
    ctx: BotCheckDriverRenderContext,
    callbacks: BotCheckDriverCallbacks,
    win: BotCheckWindowLike,
    isActive: () => boolean,
  ): BotCheckMountedWidget | null {
    const api = win.hcaptcha
    if (!api || !container) {
      if (!api) callbacks.onFailure('script')
      return null
    }
    let widgetId: string | null = null
    const fail = () => {
      if (isActive()) callbacks.onFailure('widget')
    }
    const hl = challengeLanguages[ctx.locale] ?? 'en'
    try {
      widgetId = api.render(container, {
        sitekey: ctx.siteKey,
        theme: ctx.theme,
        size: ctx.compact ? 'compact' : 'normal',
        hl,
        callback: value => {
          if (isActive()) callbacks.onToken(value)
        },
        'expired-callback': fail,
        'chalexpired-callback': fail,
        'error-callback': fail,
      })
    } catch {
      if (isActive()) callbacks.onFailure('script')
    }
    return {
      reset() {
        if (widgetId !== null) win.hcaptcha?.reset(widgetId)
      },
      unmount() {
        if (widgetId !== null) {
          try {
            api.remove(widgetId)
          } catch {
            /* noop */
          }
          widgetId = null
        }
      },
    }
  }
}

/** Concrete widget driver for Google reCAPTCHA v2 (visible widget) and v3 (invisible executor). */
export class RecaptchaWidgetDriver extends AbstractBotCheckWidgetDriver {
  readonly provider = 'recaptcha' as const

  override isVisible(ctx: Pick<BotCheckDriverRenderContext, 'mode'>): boolean {
    return ctx.mode === 'v2'
  }

  skeletonHeight(compact: boolean): number {
    return compact ? 144 : 78
  }

  getScriptSpec(ctx: Pick<BotCheckDriverRenderContext, 'siteKey' | 'locale' | 'mode'>): BotCheckScriptSpec {
    const mode = ctx.mode ?? 'v2'
    const hl = recaptchaLanguages[ctx.locale] ?? 'en'
    const src =
      mode === 'v3'
        ? `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(ctx.siteKey)}&hl=${hl}`
        : `https://www.google.com/recaptcha/api.js?render=explicit&hl=${hl}`
    return {
      id: `store-bot-check-recaptcha-${mode}-${hl}`,
      src,
    }
  }

  getRenderKey(ctx: BotCheckDriverRenderContext): string {
    return JSON.stringify([ctx.mode ?? 'v2', ctx.siteKey, ctx.theme, ctx.compact])
  }

  override createExecutor(
    ctx: Pick<BotCheckDriverRenderContext, 'siteKey' | 'scene' | 'mode'>,
    callbacks: Pick<BotCheckDriverCallbacks, 'onFailure'>,
    win: BotCheckWindowLike | undefined = getDefaultWindow(),
  ): (() => Promise<string>) | null {
    if (ctx.mode !== 'v3') return null
    return () =>
      new Promise<string>((resolve, reject) => {
        const currentWindow = win ?? getDefaultWindow()
        const api = currentWindow?.grecaptcha
        if (!api) {
          callbacks.onFailure('script')
          reject(new BotCheckError('bot_check_unavailable'))
          return
        }
        api.ready(() => {
          api
            .execute(ctx.siteKey, { action: ctx.scene })
            .then(value => {
              if (!value) {
                callbacks.onFailure('widget')
                reject(new BotCheckError('bot_check_failed'))
              } else {
                resolve(value)
              }
            })
            .catch(() => {
              callbacks.onFailure('widget')
              reject(new BotCheckError('bot_check_failed'))
            })
        })
      })
  }

  protected getProviderApi(win: BotCheckWindowLike): GrecaptchaApi | undefined {
    return win.grecaptcha
  }

  protected mountWithWindow(
    container: BotCheckContainerLike | null,
    ctx: BotCheckDriverRenderContext,
    callbacks: BotCheckDriverCallbacks,
    win: BotCheckWindowLike,
    isActive: () => boolean,
  ): BotCheckMountedWidget | null {
    if (ctx.mode !== 'v2') return null
    const api = win.grecaptcha
    if (!api) {
      callbacks.onFailure('script')
      return null
    }
    let widgetId: number | null = null
    const fail = () => {
      if (isActive()) callbacks.onFailure('widget')
    }
    api.ready(() => {
      if (!isActive() || !container) return
      container.replaceChildren()
      try {
        widgetId = api.render(container, {
          sitekey: ctx.siteKey,
          theme: ctx.theme,
          size: ctx.compact ? 'compact' : 'normal',
          callback: value => {
            if (isActive()) callbacks.onToken(value)
          },
          'expired-callback': fail,
          'error-callback': fail,
        })
      } catch {
        if (isActive()) callbacks.onFailure('script')
      }
    })
    return {
      reset() {
        if (widgetId !== null) win.grecaptcha?.reset(widgetId)
      },
      unmount() {
        widgetId = null
        container?.replaceChildren()
      },
    }
  }
}

const DEFAULT_BOT_CHECK_DRIVERS = {
  turnstile: new TurnstileWidgetDriver(),
  hcaptcha: new HCaptchaWidgetDriver(),
  recaptcha: new RecaptchaWidgetDriver(),
} satisfies Record<ActiveBotCheckProvider, BotCheckWidgetDriver>

/** Factory mapping `ActiveBotCheckProvider` keys to concrete `BotCheckWidgetDriver` strategies. */
export class BotCheckWidgetDriverFactory {
  private readonly drivers: Readonly<Record<ActiveBotCheckProvider, BotCheckWidgetDriver>>

  constructor(
    drivers: Readonly<Record<ActiveBotCheckProvider, BotCheckWidgetDriver>> = DEFAULT_BOT_CHECK_DRIVERS,
  ) {
    this.drivers = drivers
  }

  get(provider: ActiveBotCheckProvider): BotCheckWidgetDriver {
    return this.drivers[provider]
  }

  listProviders(): readonly ActiveBotCheckProvider[] {
    return ['turnstile', 'hcaptcha', 'recaptcha']
  }
}

export const botCheckWidgetDriverFactory = new BotCheckWidgetDriverFactory()
