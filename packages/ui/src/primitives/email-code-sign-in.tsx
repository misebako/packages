'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Alert, Button, Group, Loader, Stack, Text, TextInput } from '@mantine/core'
import type { BotCheckScene, PublicBotCheck } from '@misebako/sdk/schemas'
import { KeyRound, Mail } from 'lucide-react'
import { BotCheckError, useBotCheck, type UseBotCheckOptions } from './bot-check.js'
import { OtpCodeInput } from './otp-input.js'

/**
 * What the server wants after the buyer enters their email. Email codes are only used for
 * accounts without stronger credentials; anything else is a passkey here or a hand-off to
 * the full sign-in page, which owns password, authenticator and recovery steps.
 */
export type EmailSignInStartResult =
  | { kind: 'code' }
  | { kind: 'passkey' }
  | { kind: 'redirect'; href: string }

/** What happens after a correct code. */
export type EmailSignInVerifyResult =
  | { kind: 'signed_in' }
  /** The email has no account yet; the buyer confirms before one is created. */
  | { kind: 'register' }
  | { kind: 'passkey' }
  | { kind: 'redirect'; href: string }

export interface EmailCodeSignInLabels {
  emailLabel: string
  emailPlaceholder: string
  continue: string
  checkingEmail: string
  codeLabel: string
  codeSent: (email: string) => string
  verify: string
  verifying: string
  resend: string
  resendIn: (seconds: number) => string
  startOver: string
  invalidCodeLength: string
  /** Shown while the browser moves to the full sign-in page. */
  redirecting: string
  passkeyHint?: string
  usePasskey?: string
  registerHint?: (email: string) => string
  register?: string
  botCheck: UseBotCheckOptions['labels']
}

export interface EmailCodeSignInProps {
  locale: string
  botCheck: PublicBotCheck
  /** Bot-check scene for sending codes and passkey sign-in, or null when none is needed. */
  botScene: BotCheckScene | null
  /** Ask for the bot check only before the first request (the server then trusts a receipt). */
  botCheckOnce?: boolean
  initialEmail?: string
  labels: EmailCodeSignInLabels
  formatError: (code: string) => string
  onStart: (input: { email: string; botCheckToken?: string }) => Promise<EmailSignInStartResult>
  onVerify: (input: { email: string; code: string }) => Promise<EmailSignInVerifyResult>
  /** Creates the account after a new email is verified. Required when `onVerify` can return `register`. */
  onRegister?: () => Promise<void>
  /** Signs in with a passkey. Required when the server can answer `passkey`. */
  onPasskey?: (input: { botCheckToken?: string }) => Promise<void>
  onSignedIn: () => void
  /** Leaves for the full sign-in page. */
  onRedirect: (href: string) => void
  /** Called whenever the step changes, e.g. to update a surrounding dialog. */
  onStepChange?: (step: EmailSignInStep) => void
  autoFocus?: boolean
}

export type EmailSignInStep = 'email' | 'code' | 'passkey' | 'register' | 'redirecting'

function errorCode(cause: unknown): string {
  if (cause instanceof BotCheckError) return cause.code
  if (cause && typeof cause === 'object' && 'code' in cause && typeof (cause as { code?: unknown }).code === 'string') {
    return (cause as { code: string }).code
  }
  if (cause instanceof Error && cause.message) return cause.message
  return 'network'
}

/**
 * Email-code sign-in that fits inside a dialog or card. It runs the short path (email,
 * six-digit code, optional passkey or account creation) and hands every stronger
 * credential to the full sign-in page through `onRedirect`.
 */
export function EmailCodeSignIn({
  locale,
  botCheck,
  botScene,
  botCheckOnce = false,
  initialEmail = '',
  labels,
  formatError,
  onStart,
  onVerify,
  onRegister,
  onPasskey,
  onSignedIn,
  onRedirect,
  onStepChange,
  autoFocus,
}: EmailCodeSignInProps) {
  const [step, setStepState] = useState<EmailSignInStep>('email')
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [codeError, setCodeError] = useState('')
  const [checked, setChecked] = useState(false)
  const inFlight = useRef(false)

  const setStep = (next: EmailSignInStep) => {
    setStepState(next)
    onStepChange?.(next)
  }

  const wantsCheck = step === 'email' || step === 'code' || step === 'passkey'
  const check = useBotCheck(botCheck, wantsCheck && !(botCheckOnce && checked) ? botScene : null, { locale, labels: labels.botCheck })

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  function follow(result: EmailSignInStartResult | EmailSignInVerifyResult) {
    if (result.kind === 'redirect') {
      setStep('redirecting')
      onRedirect(result.href)
    } else if (result.kind === 'passkey') {
      setStep('passkey')
    } else if (result.kind === 'register') {
      setStep('register')
    } else if (result.kind === 'signed_in') {
      onSignedIn()
    } else {
      setCode('')
      setCodeError('')
      setCooldown(60)
      setStep('code')
    }
  }

  async function run(task: () => Promise<void>, onError: (code: string) => void) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      await task()
    } catch (cause) {
      onError(errorCode(cause))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  async function withBotToken<T>(task: (token: string | undefined) => Promise<T>): Promise<T> {
    let used = false
    try {
      const token = await check.verify()
      used = Boolean(token)
      const result = await task(token)
      setChecked(true)
      return result
    } finally {
      if (used || check.response) check.reset()
    }
  }

  function start(event?: FormEvent) {
    event?.preventDefault()
    const trimmed = email.trim()
    if (!trimmed || check.blocked) return
    if (step === 'code' && cooldown > 0) return
    void run(async () => {
      follow(await withBotToken(token => onStart({ email: trimmed, ...(token ? { botCheckToken: token } : {}) })))
    }, code => setError(formatError(code)))
  }

  function verify(value = code, event?: FormEvent) {
    event?.preventDefault()
    if (!/^\d{6}$/.test(value.trim())) {
      setCodeError(labels.invalidCodeLength)
      return
    }
    setCodeError('')
    void run(async () => {
      follow(await onVerify({ email: email.trim(), code: value.trim() }))
    }, code => setCodeError(formatError(code)))
  }

  function passkey() {
    if (!onPasskey || check.blocked) return
    void run(async () => {
      await withBotToken(token => onPasskey(token ? { botCheckToken: token } : {}))
      onSignedIn()
    }, code => setError(formatError(code)))
  }

  function register() {
    if (!onRegister) return
    void run(async () => {
      await onRegister()
      onSignedIn()
    }, code => setError(formatError(code)))
  }

  function startOver() {
    if (busy) return
    setCode('')
    setCodeError('')
    setError('')
    setCooldown(0)
    check.reset()
    setStep('email')
  }

  if (step === 'redirecting') {
    return (
      <Group gap="sm" role="status">
        <Loader size="sm" />
        <Text size="sm">{labels.redirecting}</Text>
      </Group>
    )
  }

  const errorAlert = error ? <Alert color="danger" variant="light" role="alert">{error}</Alert> : null
  const emailField = (
    <TextInput
      type="email"
      required
      autoComplete="email"
      label={labels.emailLabel}
      placeholder={labels.emailPlaceholder}
      leftSection={<Mail size={16} aria-hidden="true" />}
      value={email}
      onChange={event => setEmail(event.currentTarget.value)}
      disabled={busy || step !== 'email'}
      autoFocus={autoFocus && step === 'email'}
    />
  )
  const startOverButton = (
    <Button type="button" variant="subtle" color="gray" size="xs" onClick={startOver} disabled={busy}>
      {labels.startOver}
    </Button>
  )

  if (step === 'passkey') {
    return (
      <Stack gap="sm">
        {errorAlert}
        {emailField}
        {labels.passkeyHint && <Text size="sm" c="dimmed">{labels.passkeyHint}</Text>}
        {check.field}
        <Button type="button" leftSection={<KeyRound size={16} aria-hidden="true" />} loading={busy} disabled={check.blocked || !onPasskey} onClick={passkey}>
          {labels.usePasskey}
        </Button>
        <Group justify="flex-start">{startOverButton}</Group>
      </Stack>
    )
  }

  if (step === 'register') {
    return (
      <Stack gap="sm">
        {errorAlert}
        {labels.registerHint && <Text size="sm">{labels.registerHint(email.trim())}</Text>}
        <Button type="button" loading={busy} disabled={!onRegister} onClick={register}>{labels.register}</Button>
        <Group justify="flex-start">{startOverButton}</Group>
      </Stack>
    )
  }

  if (step === 'code') {
    return (
      <form onSubmit={event => verify(code, event)}>
        <Stack gap="sm">
          {errorAlert}
          {emailField}
          <Text size="sm" c="dimmed" role="status">{labels.codeSent(email.trim())}</Text>
          <OtpCodeInput
            required
            label={labels.codeLabel}
            value={code}
            onChange={next => {
              setCode(next)
              if (codeError) setCodeError('')
            }}
            onComplete={value => verify(value)}
            error={codeError || undefined}
            disabled={busy}
            autoFocus
          />
          {check.field}
          <Group justify="space-between" gap="xs" wrap="wrap">
            <Group gap="xs">
              <Button type="button" variant="subtle" size="xs" onClick={() => start()} disabled={busy || cooldown > 0 || check.blocked}>
                {cooldown > 0 ? labels.resendIn(cooldown) : labels.resend}
              </Button>
              {startOverButton}
            </Group>
            <Button type="submit" loading={busy} disabled={code.trim().length !== 6}>
              {busy ? labels.verifying : labels.verify}
            </Button>
          </Group>
        </Stack>
      </form>
    )
  }

  return (
    <form onSubmit={start}>
      <Stack gap="sm">
        {errorAlert}
        {emailField}
        {check.field}
        <Button type="submit" loading={busy} disabled={check.blocked || !email.trim()}>
          {busy ? labels.checkingEmail : labels.continue}
        </Button>
      </Stack>
    </form>
  )
}
