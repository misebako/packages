'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Skeleton, Stack, useComputedColorScheme } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import type { BotCheckScene, PublicBotCheck, RecaptchaMode } from '@misebako/sdk/schemas'
import {
  BotCheckError,
  botCheckWidgetDriverFactory,
  externalScriptRegistry,
  type BotCheckMountedWidget,
  type BotCheckWidgetDriver,
} from './bot-check-drivers.js'

export { BotCheckError }

interface BotCheckWidgetShellProps {
  driver: BotCheckWidgetDriver
  siteKey: string
  scene: BotCheckScene
  locale: string
  theme: 'light' | 'dark'
  compact: boolean
  mode?: RecaptchaMode
  attempt?: number
  failed?: boolean
  onToken: (token: string) => void
  onFailure: (kind: 'widget' | 'script') => void
  registerReset: (fn: (() => void) | null) => void
  registerExecute?: (fn: (() => Promise<string>) | null) => void
}

function useBotCheckWidgetDriver({
  driver,
  siteKey,
  scene,
  locale,
  theme,
  compact,
  mode,
  attempt = 0,
  onToken,
  onFailure,
  registerReset,
  registerExecute,
}: Omit<BotCheckWidgetShellProps, 'failed'>) {
  const container = useRef<HTMLDivElement>(null)
  const mountedRef = useRef<BotCheckMountedWidget | null>(null)
  const [ready, setReady] = useState(() => typeof window !== 'undefined' && driver.isApiReady(window))
  const onTokenRef = useRef(onToken)
  const onFailureRef = useRef(onFailure)
  onTokenRef.current = onToken
  onFailureRef.current = onFailure

  const scriptSpec = driver.getScriptSpec({ siteKey, locale, mode })
  const renderKey = driver.getRenderKey({ siteKey, scene, locale, theme, compact, mode })

  useEffect(() => {
    if (ready) return
    return externalScriptRegistry.load({
      id: scriptSpec.id,
      src: scriptSpec.src,
      attempt,
      onLoad: () => setReady(true),
      onError: () => onFailureRef.current('script'),
    })
  }, [ready, scriptSpec.id, scriptSpec.src, attempt])

  useEffect(() => {
    const executor = driver.createExecutor(
      { siteKey, scene, mode },
      { onFailure: kind => onFailureRef.current(kind) },
    )
    if (executor) {
      registerReset(null)
      registerExecute?.(executor)
    } else {
      registerReset(() => {
        mountedRef.current?.reset()
      })
      registerExecute?.(null)
    }
    return () => {
      registerReset(null)
      registerExecute?.(null)
    }
  }, [driver, mode, siteKey, scene, registerReset, registerExecute])

  useEffect(() => {
    if (!ready) {
      if (typeof window !== 'undefined' && driver.isApiReady(window)) {
        setReady(true)
        return
      }
      const timer = window.setTimeout(() => onFailureRef.current('script'), 15000)
      return () => window.clearTimeout(timer)
    }

    const mounted = driver.mount(
      container.current,
      { siteKey, scene, locale, theme, compact, mode },
      {
        onToken: value => onTokenRef.current(value),
        onFailure: kind => onFailureRef.current(kind),
      },
    )
    mountedRef.current = mounted
    return () => {
      mounted?.unmount()
      if (mountedRef.current === mounted) {
        mountedRef.current = null
      }
    }
    // renderKey encodes the exact provider-specific mount dependencies uniformly.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- covered by renderKey
  }, [driver, ready, renderKey])

  return { container, ready }
}

function BotCheckWidgetShell(props: BotCheckWidgetShellProps) {
  const { driver, compact, mode, failed = false } = props
  const { container, ready } = useBotCheckWidgetDriver(props)

  if (!driver.isVisible({ mode })) return null
  const height = driver.skeletonHeight(compact)

  return (
    <Box mih={!ready && !failed ? height : undefined}>
      {!ready && !failed && <Skeleton height={height} radius="md" role="status" aria-busy="true" />}
      <Box ref={container} />
    </Box>
  )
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
export function TurnstileWidget(props: TurnstileWidgetProps) {
  return <BotCheckWidgetShell driver={botCheckWidgetDriverFactory.get('turnstile')} {...props} />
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
export function HCaptchaWidget(props: HCaptchaWidgetProps) {
  return <BotCheckWidgetShell driver={botCheckWidgetDriverFactory.get('hcaptcha')} scene="login" {...props} />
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
export function RecaptchaWidget(props: RecaptchaWidgetProps) {
  return <BotCheckWidgetShell driver={botCheckWidgetDriverFactory.get('recaptcha')} {...props} />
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

  const activeProvider = config.enabled ? config.provider : 'none'
  useEffect(() => {
    tokenRef.current = ''
    setToken('')
    setFailure(null)
  }, [required, scene, siteKey, activeProvider])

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

  const driver = required && config.enabled ? botCheckWidgetDriverFactory.get(config.provider) : null
  const widget =
    driver && config.enabled && scene && siteKey ? (
      <BotCheckWidgetShell
        key={scriptAttempt}
        driver={driver}
        siteKey={siteKey}
        mode={config.provider === 'recaptcha' ? config.mode : undefined}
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
    ) : null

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
