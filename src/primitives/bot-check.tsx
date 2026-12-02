'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Skeleton, Stack, useComputedColorScheme } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import type { BotCheckScene, PublicBotCheck, RecaptchaMode } from '@misebako/sdk/schemas'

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

function useExternalScript(
  id: string,
  src: string | null,
  onLoad: () => void,
  onError: () => void,
  attempt = 0,
) {
  const onLoadRef = useRef(onLoad)
  const onErrorRef = useRef(onError)
  onLoadRef.current = onLoad
  onErrorRef.current = onError

  useEffect(() => {
    if (!src || typeof document === 'undefined') return
    let active = true

    const handleLoad = () => {
      if (active) onLoadRef.current()
    }
    const handleError = () => {
      if (active) onErrorRef.current()
    }

    const existing = document.getElementById(id) as HTMLScriptElement | null
    if (existing) {
      if (existing.dataset.loaded === '1') {
        handleLoad()
        return () => {
          active = false
        }
      }
      if (existing.dataset.errored === '1') {
        if (attempt > 0) {
          existing.remove()
        } else {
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

    const script = document.createElement('script')
    script.id = id
    script.src = src
    script.async = true
    script.defer = true
    script.addEventListener('load', () => {
      script.dataset.loaded = '1'
      handleLoad()
    })
    script.addEventListener('error', () => {
      script.dataset.errored = '1'
      handleError()
    })
    document.head.appendChild(script)

    return () => {
      active = false
    }
  }, [id, src, attempt])
}

type TurnstileApi = {
  ready?(callback: () => void): void
  render(
    container: HTMLElement,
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

type HCaptchaApi = {
  render(
    container: HTMLElement,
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

type GrecaptchaApi = {
  ready(callback: () => void): void
  render(
    container: HTMLElement,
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

export interface TurnstileWidgetProps {
  siteKey: string
  scene: BotCheckScene
  locale: string
  theme: 'light' | 'dark'
  compact: boolean
  attempt?: number
  failed?: boolean
  onToken: (token: string) => void
  onFailure: (kind: 'widget' | 'script') => void
  registerReset: (fn: (() => void) | null) => void
}

/** Cloudflare Turnstile verification widget (runtime-agnostic across Next.js & vinext). */
export function TurnstileWidget({
  siteKey,
  scene,
  locale,
  theme,
  compact,
  attempt = 0,
  failed = false,
  onToken,
  onFailure,
  registerReset,
}: TurnstileWidgetProps) {
  const container = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)
  const [ready, setReady] = useState(() => typeof window !== 'undefined' && Boolean(window.turnstile))
  const onTokenRef = useRef(onToken)
  const onFailureRef = useRef(onFailure)
  onTokenRef.current = onToken
  onFailureRef.current = onFailure

  useExternalScript(
    'store-bot-check-turnstile',
    ready ? null : 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
    () => setReady(true),
    () => onFailureRef.current('script'),
    attempt,
  )

  useEffect(() => {
    registerReset(() => {
      if (widgetId.current !== null) window.turnstile?.reset(widgetId.current)
    })
    return () => registerReset(null)
  }, [registerReset])

  useEffect(() => {
    if (!ready) {
      if (typeof window !== 'undefined' && window.turnstile) {
        setReady(true)
        return
      }
      const timer = window.setTimeout(() => onFailureRef.current('script'), 15000)
      return () => window.clearTimeout(timer)
    }
    const api = window.turnstile
    if (!api) {
      onFailureRef.current('script')
      return
    }
    let active = true
    function fail() {
      if (active) onFailureRef.current('widget')
      return true
    }
    if (!container.current || typeof api.render !== 'function') {
      onFailureRef.current('script')
      return
    }
    try {
      widgetId.current = api.render(container.current, {
        sitekey: siteKey,
        action: scene,
        theme,
        size: compact ? 'compact' : 'flexible',
        language: challengeLanguages[locale] ?? 'auto',
        retry: 'never',
        'refresh-expired': 'manual',
        'refresh-timeout': 'manual',
        'response-field': false,
        callback: value => {
          if (active) onTokenRef.current(value)
        },
        'expired-callback': fail,
        'timeout-callback': fail,
        'error-callback': fail,
      })
    } catch {
      if (active) onFailureRef.current('script')
    }
    return () => {
      active = false
      if (widgetId.current !== null) {
        try { api.remove(widgetId.current) } catch { /* noop */ }
        widgetId.current = null
      }
    }
  }, [siteKey, scene, ready, locale, theme, compact])

  return (
    <Box mih={!ready && !failed ? (compact ? 140 : 65) : undefined}>
      {!ready && !failed && <Skeleton height={compact ? 140 : 65} radius="md" role="status" aria-busy="true" />}
      <Box ref={container} />
    </Box>
  )
}

export interface HCaptchaWidgetProps {
  siteKey: string
  locale: string
  theme: 'light' | 'dark'
  compact: boolean
  attempt?: number
  failed?: boolean
  onToken: (token: string) => void
  onFailure: (kind: 'widget' | 'script') => void
  registerReset: (fn: (() => void) | null) => void
}

/** hCaptcha verification widget (runtime-agnostic across Next.js & vinext). */
export function HCaptchaWidget({
  siteKey,
  locale,
  theme,
  compact,
  attempt = 0,
  failed = false,
  onToken,
  onFailure,
  registerReset,
}: HCaptchaWidgetProps) {
  const container = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)
  const [ready, setReady] = useState(() => typeof window !== 'undefined' && Boolean(window.hcaptcha))
  const onTokenRef = useRef(onToken)
  const onFailureRef = useRef(onFailure)
  onTokenRef.current = onToken
  onFailureRef.current = onFailure

  const hl = challengeLanguages[locale] ?? 'en'

  useExternalScript(
    `store-bot-check-hcaptcha-${hl}`,
    ready ? null : `https://js.hcaptcha.com/1/api.js?render=explicit&hl=${hl}`,
    () => setReady(true),
    () => onFailureRef.current('script'),
    attempt,
  )

  useEffect(() => {
    registerReset(() => {
      if (widgetId.current !== null) window.hcaptcha?.reset(widgetId.current)
    })
    return () => registerReset(null)
  }, [registerReset])

  useEffect(() => {
    if (!ready) {
      if (typeof window !== 'undefined' && window.hcaptcha) {
        setReady(true)
        return
      }
      const timer = window.setTimeout(() => onFailureRef.current('script'), 15000)
      return () => window.clearTimeout(timer)
    }
    const api = window.hcaptcha
    if (!api || !container.current) {
      if (!api) onFailureRef.current('script')
      return
    }
    let active = true
    const fail = () => {
      if (active) onFailureRef.current('widget')
    }
    try {
      widgetId.current = api.render(container.current, {
        sitekey: siteKey,
        theme,
        size: compact ? 'compact' : 'normal',
        hl,
        callback: value => {
          if (active) onTokenRef.current(value)
        },
        'expired-callback': fail,
        'chalexpired-callback': fail,
        'error-callback': fail,
      })
    } catch {
      if (active) onFailureRef.current('script')
    }
    return () => {
      active = false
      if (widgetId.current !== null) {
        try { api.remove(widgetId.current) } catch { /* noop */ }
        widgetId.current = null
      }
    }
  }, [siteKey, ready, hl, theme, compact])

  return (
    <Box mih={!ready && !failed ? (compact ? 144 : 78) : undefined}>
      {!ready && !failed && <Skeleton height={compact ? 144 : 78} radius="md" role="status" aria-busy="true" />}
      <Box ref={container} />
    </Box>
  )
}

export interface RecaptchaWidgetProps {
  siteKey: string
  mode: RecaptchaMode
  scene: BotCheckScene
  locale: string
  theme: 'light' | 'dark'
  compact: boolean
  attempt?: number
  failed?: boolean
  onToken: (token: string) => void
  onFailure: (kind: 'widget' | 'script') => void
  registerReset: (fn: (() => void) | null) => void
  registerExecute: (fn: (() => Promise<string>) | null) => void
}

/** Google reCAPTCHA v2/v3 verification widget (runtime-agnostic across Next.js & vinext). */
export function RecaptchaWidget({
  siteKey,
  mode,
  scene,
  locale,
  theme,
  compact,
  attempt = 0,
  failed = false,
  onToken,
  onFailure,
  registerReset,
  registerExecute,
}: RecaptchaWidgetProps) {
  const container = useRef<HTMLDivElement>(null)
  const widgetId = useRef<number | null>(null)
  const [ready, setReady] = useState(() => typeof window !== 'undefined' && Boolean(window.grecaptcha))
  const onTokenRef = useRef(onToken)
  const onFailureRef = useRef(onFailure)
  onTokenRef.current = onToken
  onFailureRef.current = onFailure

  const hl = recaptchaLanguages[locale] ?? 'en'
  const src = mode === 'v3'
    ? `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}&hl=${hl}`
    : `https://www.google.com/recaptcha/api.js?render=explicit&hl=${hl}`

  useExternalScript(
    `store-bot-check-recaptcha-${mode}-${hl}`,
    ready ? null : src,
    () => setReady(true),
    () => onFailureRef.current('script'),
    attempt,
  )

  useEffect(() => {
    if (mode === 'v2') {
      registerReset(() => {
        if (widgetId.current !== null) window.grecaptcha?.reset(widgetId.current)
      })
      registerExecute(null)
    } else {
      registerReset(null)
      registerExecute(() => new Promise<string>((resolve, reject) => {
        const api = window.grecaptcha
        if (!api) {
          onFailureRef.current('script')
          reject(new BotCheckError('bot_check_unavailable'))
          return
        }
        api.ready(() => {
          api.execute(siteKey, { action: scene })
            .then(value => {
              if (!value) {
                onFailureRef.current('widget')
                reject(new BotCheckError('bot_check_failed'))
              } else {
                resolve(value)
              }
            })
            .catch(() => {
              onFailureRef.current('widget')
              reject(new BotCheckError('bot_check_failed'))
            })
        })
      }))
    }
    return () => {
      registerReset(null)
      registerExecute(null)
    }
  }, [mode, siteKey, scene, registerReset, registerExecute])

  useEffect(() => {
    if (!ready) {
      if (typeof window !== 'undefined' && window.grecaptcha) {
        setReady(true)
        return
      }
      const timer = window.setTimeout(() => onFailureRef.current('script'), 15000)
      return () => window.clearTimeout(timer)
    }
    if (mode === 'v3') return
    const api = window.grecaptcha
    if (!api) {
      onFailureRef.current('script')
      return
    }
    let active = true
    const fail = () => {
      if (active) onFailureRef.current('widget')
    }
    api.ready(() => {
      if (!active || !container.current) return
      container.current.replaceChildren()
      try {
        widgetId.current = api.render(container.current, {
          sitekey: siteKey,
          theme,
          size: compact ? 'compact' : 'normal',
          callback: value => {
            if (active) onTokenRef.current(value)
          },
          'expired-callback': fail,
          'error-callback': fail,
        })
      } catch {
        if (active) onFailureRef.current('script')
      }
    })
    return () => {
      active = false
      widgetId.current = null
      container.current?.replaceChildren()
    }
  }, [mode, siteKey, ready, theme, compact])

  if (mode !== 'v2') return null
  return (
    <Box mih={!ready && !failed ? (compact ? 144 : 78) : undefined}>
      {!ready && !failed && <Skeleton height={compact ? 144 : 78} radius="md" role="status" aria-busy="true" />}
      <Box ref={container} />
    </Box>
  )
}

export interface UseBotCheckOptions {
  locale: string
  labels: {
    failed: string
    unavailable: string
    retry: string
    reload: string
  }
}

/** Unified human-verification hook supporting Turnstile, hCaptcha, and reCAPTCHA v2/v3 across Misebako and Noren. */
export function useBotCheck(
  config: PublicBotCheck,
  scene: BotCheckScene | null,
  options: UseBotCheckOptions,
) {
  const { locale, labels } = options
  const theme = useComputedColorScheme('light')
  const compact = useMediaQuery('(max-width: 25em)') ?? false
  const required = config.enabled && !!scene && config.scenes[scene]
  const siteKey = config.enabled ? config.siteKey : null
  const isInvisible = config.enabled && config.provider === 'recaptcha' && config.mode === 'v3'

  const [token, setToken] = useState('')
  const [failure, setFailure] = useState<'widget' | 'script' | null>(null)
  const [scriptAttempt, setScriptAttempt] = useState(0)
  const tokenRef = useRef('')
  const resetWidgetRef = useRef<(() => void) | null>(null)
  const executeRef = useRef<(() => Promise<string>) | null>(null)

  const handleToken = useCallback((value: string) => {
    tokenRef.current = value
    setFailure(null)
    setToken(value)
  }, [])

  const handleFailure = useCallback((kind: 'widget' | 'script') => {
    tokenRef.current = ''
    setToken('')
    setFailure(kind)
  }, [])

  const registerReset = useCallback((fn: (() => void) | null) => {
    resetWidgetRef.current = fn
  }, [])

  const registerExecute = useCallback((fn: (() => Promise<string>) | null) => {
    executeRef.current = fn
  }, [])

  const reset = useCallback(() => {
    tokenRef.current = ''
    setToken('')
    setFailure(null)
    resetWidgetRef.current?.()
  }, [])

  const retryScript = useCallback(() => {
    tokenRef.current = ''
    setToken('')
    setFailure(null)
    setScriptAttempt(current => current + 1)
  }, [])

  useEffect(() => {
    tokenRef.current = ''
    setToken('')
    setFailure(null)
  }, [required, scene, siteKey, config.enabled ? config.provider : 'none'])

  const verify = useCallback(async (): Promise<string | undefined> => {
    if (!required) return undefined
    if (!siteKey) throw new BotCheckError('bot_check_unavailable')
    if (isInvisible) {
      if (!executeRef.current) throw new BotCheckError('bot_check_unavailable')
      try {
        return await executeRef.current()
      } catch (cause) {
        if (cause instanceof BotCheckError) throw cause
        throw new BotCheckError('bot_check_failed')
      }
    }
    if (!tokenRef.current) throw new BotCheckError('bot_check_failed')
    return tokenRef.current
  }, [required, siteKey, isInvisible])

  const widget = required && config.enabled && scene && siteKey
    ? config.provider === 'turnstile'
      ? (
        <TurnstileWidget
          key={scriptAttempt}
          siteKey={siteKey}
          scene={scene}
          locale={locale}
          theme={theme}
          compact={compact}
          attempt={scriptAttempt}
          failed={failure !== null}
          onToken={handleToken}
          onFailure={handleFailure}
          registerReset={registerReset}
        />
      )
      : config.provider === 'hcaptcha'
        ? (
          <HCaptchaWidget
            key={scriptAttempt}
            siteKey={siteKey}
            locale={locale}
            theme={theme}
            compact={compact}
            attempt={scriptAttempt}
            failed={failure !== null}
            onToken={handleToken}
            onFailure={handleFailure}
            registerReset={registerReset}
          />
        )
        : (
          <RecaptchaWidget
            key={scriptAttempt}
            siteKey={siteKey}
            mode={config.mode}
            scene={scene}
            locale={locale}
            theme={theme}
            compact={compact}
            attempt={scriptAttempt}
            failed={failure !== null}
            onToken={handleToken}
            onFailure={handleFailure}
            registerReset={registerReset}
            registerExecute={registerExecute}
          />
        )
    : null

  const field = required && (
    <Stack gap="xs">
      {widget}
      {(!siteKey || failure) && (
        <Alert color="danger" role="alert">
          {failure === 'widget' ? labels.failed : labels.unavailable}
        </Alert>
      )}
      {siteKey && failure && (
        <Button type="button" variant="default" onClick={failure === 'widget' ? reset : retryScript}>
          {failure === 'widget' ? labels.retry : labels.reload}
        </Button>
      )}
    </Stack>
  )

  const blocked = required && (!siteKey || (isInvisible ? failure !== null : !token))
  const response = required && token ? token : undefined

  return { field, blocked, response, verify, reset }
}
