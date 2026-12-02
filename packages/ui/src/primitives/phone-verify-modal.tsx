'use client'

import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { Alert, Badge, Button, Group, Loader, Modal, Select, Stack, Text, TextInput } from '@mantine/core'
import { callingCodeLabel } from '@misebako/sdk/calling-codes'
import type {
  PublicBotCheck,
  ResellerLocale,
  ResellerPhoneConfigResponse,
  ResellerPhoneSendInput,
  ResellerPhoneSendResponse,
  ResellerPhoneVerifyInput,
  ResellerPhoneVerifyResponse,
} from '@misebako/sdk/schemas'
import { ShieldCheck, Smartphone } from 'lucide-react'
import { BotCheckError, useBotCheck, type UseBotCheckOptions } from './bot-check.js'
import { useOptionalMisebakoMessages } from './messages.js'
import { OtpCodeInput } from './otp-input.js'
import { initialPhoneVerification, reducePhoneVerification } from './phone-verification-state.js'

export interface PhoneVerifyModalLabels {
  modalBindTitle: string
  modalRebindTitle: string
  unavailableNotice: string
  rebindStep1Title: string
  rebindStep1Desc: (mask: string) => string
  oldPhoneLostHint: string
  rebindStep2Title: string
  rebindStep2Desc: string
  callingCodeLabel: string
  phoneNumberLabel: string
  phoneNumberPlaceholder: string
  codeLabel: string
  sendCode: string
  resendIn: (sec: number) => string
  verifyAndBind: string
  verifyOldContinue: string
  verifyAndRebind: string
  codeSentHint: (mask: string) => string
  changeNumber?: string
  cancel?: string
  retry?: string
  loading?: string
  close?: string
  botCheck: UseBotCheckOptions['labels']
}

export interface SharedPhoneVerifyModalProps {
  opened: boolean
  mode: 'bind' | 'rebind'
  locale: ResellerLocale
  botCheck: PublicBotCheck
  labels?: Partial<PhoneVerifyModalLabels>
  formatError: (code: string) => string
  onLoadConfig: () => Promise<ResellerPhoneConfigResponse>
  onSendCode: (input: ResellerPhoneSendInput) => Promise<ResellerPhoneSendResponse>
  onVerifyCode: (input: ResellerPhoneVerifyInput) => Promise<ResellerPhoneVerifyResponse>
  onClose: () => void
  onVerified: (result: ResellerPhoneVerifyResponse) => void
}

function extractErrorCode(cause: unknown): string {
  if (cause instanceof BotCheckError) return cause.code
  if (cause && typeof cause === 'object' && 'code' in cause && typeof (cause as { code?: unknown }).code === 'string') {
    return (cause as { code: string }).code
  }
  if (cause instanceof Error && cause.message) return cause.message
  return 'network'
}

const PHONE_FIELD_ERROR_CODES = new Set([
  'invalid_phone',
  'phone_same_as_current',
  'phone_already_in_use',
  'sms_region_unsupported',
])

const CODE_FIELD_ERROR_CODES = new Set([
  'phone_code_invalid',
  'phone_challenge_expired',
  'phone_challenge_locked',
  'phone_challenge_invalid',
])

/** Shared SMS phone binding and two-step rebinding modal used across Misebako and Noren. */
export function PhoneVerifyModal({
  opened,
  mode,
  locale,
  botCheck,
  labels: labelOverrides,
  formatError,
  onLoadConfig,
  onSendCode,
  onVerifyCode,
  onClose,
  onVerified,
}: SharedPhoneVerifyModalProps) {
  const shared = useOptionalMisebakoMessages()
  const p = shared?.phone
  const b = shared?.botCheck
  const labels: PhoneVerifyModalLabels = {
    modalBindTitle: labelOverrides?.modalBindTitle ?? p?.modalBindTitle ?? 'Verify Phone Number',
    modalRebindTitle: labelOverrides?.modalRebindTitle ?? p?.modalRebindTitle ?? 'Change Verified Phone Number',
    unavailableNotice: labelOverrides?.unavailableNotice ?? p?.unavailableNotice ?? 'SMS verification is unavailable right now.',
    rebindStep1Title: labelOverrides?.rebindStep1Title ?? p?.rebindStep1Title ?? 'Step 1: Verify Your Current Phone',
    rebindStep1Desc: labelOverrides?.rebindStep1Desc ?? p?.rebindStep1Desc ?? (mask => `Send a verification code to ${mask}.`),
    oldPhoneLostHint: labelOverrides?.oldPhoneLostHint ?? p?.oldPhoneLostHint ?? '',
    rebindStep2Title: labelOverrides?.rebindStep2Title ?? p?.rebindStep2Title ?? 'Step 2: Verify Your New Phone',
    rebindStep2Desc: labelOverrides?.rebindStep2Desc ?? p?.rebindStep2Desc ?? '',
    callingCodeLabel: labelOverrides?.callingCodeLabel ?? p?.callingCodeLabel ?? 'Country / Region',
    phoneNumberLabel: labelOverrides?.phoneNumberLabel ?? p?.phoneNumberLabel ?? 'Phone Number',
    phoneNumberPlaceholder: labelOverrides?.phoneNumberPlaceholder ?? p?.phoneNumberPlaceholder ?? '',
    codeLabel: labelOverrides?.codeLabel ?? p?.codeLabel ?? 'SMS Verification Code',
    sendCode: labelOverrides?.sendCode ?? p?.sendCode ?? 'Send Code',
    resendIn: labelOverrides?.resendIn ?? p?.resendIn ?? (sec => `Resend in ${sec}s`),
    verifyAndBind: labelOverrides?.verifyAndBind ?? p?.verifyAndBind ?? 'Verify',
    verifyOldContinue: labelOverrides?.verifyOldContinue ?? p?.verifyOldContinue ?? 'Continue',
    verifyAndRebind: labelOverrides?.verifyAndRebind ?? p?.verifyAndRebind ?? 'Change',
    codeSentHint: labelOverrides?.codeSentHint ?? p?.codeSentHint ?? (mask => `Verification code sent to ${mask}.`),
    changeNumber: labelOverrides?.changeNumber ?? p?.changeNumber,
    cancel: labelOverrides?.cancel,
    retry: labelOverrides?.retry ?? b?.retry,
    loading: labelOverrides?.loading,
    close: labelOverrides?.close,
    botCheck: labelOverrides?.botCheck ?? {
      failed: b?.failed ?? 'Complete a new security check and try again.',
      unavailable: b?.unavailable ?? 'The security check is unavailable. Try again later.',
      retry: b?.retry ?? 'Try Again',
      reload: b?.reload ?? 'Reload',
    },
  }
  const [config, setConfig] = useState<ResellerPhoneConfigResponse | null>(null)
  const [loadingConfig, setLoadingConfig] = useState(false)
  const [configError, setConfigError] = useState('')
  const [{ step, callingCode, phoneNumber, challenge, code, rebindTicket, cooldown }, dispatch] =
    useReducer(reducePhoneVerification, mode, initialPhoneVerification)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pendingRequest = useRef<symbol | null>(null)

  const loadConfigRef = useRef(onLoadConfig)
  loadConfigRef.current = onLoadConfig
  const configRequestRef = useRef(0)

  const needBotCheck = Boolean(opened && config?.enabled && config.botCheckRequired)
  const check = useBotCheck(botCheck, needBotCheck ? 'sms' : null, {
    locale,
    labels: labels.botCheck,
  })

  const loadConfig = useCallback(() => {
    const requestId = ++configRequestRef.current
    setConfigError('')
    setLoadingConfig(true)
    void loadConfigRef.current()
      .then(res => {
        if (configRequestRef.current !== requestId) return
        setConfig(res)
        dispatch({ type: 'configure', callingCode: res.defaultCallingCode || '86', verified: res.phone.verified })
      })
      .catch(cause => {
        if (configRequestRef.current !== requestId) return
        setConfig(null)
        setConfigError(extractErrorCode(cause))
      })
      .finally(() => {
        if (configRequestRef.current === requestId) setLoadingConfig(false)
      })
  }, [])

  useEffect(() => {
    pendingRequest.current = null
    setBusy(false)
    if (!opened) {
      configRequestRef.current += 1
      return
    }
    dispatch({ type: 'reset', mode })
    setError('')
    loadConfig()
    return () => {
      configRequestRef.current += 1
      pendingRequest.current = null
    }
  }, [opened, mode, loadConfig])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => dispatch({ type: 'tick' }), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  async function handleSend() {
    if (pendingRequest.current || cooldown > 0 || !config?.enabled) return
    const request = Symbol()
    pendingRequest.current = request
    setBusy(true)
    setError('')
    let usedBotToken = false
    try {
      const botCheckToken = needBotCheck ? await check.verify() : undefined
      if (pendingRequest.current !== request) return
      usedBotToken = Boolean(botCheckToken)
      const payload: ResellerPhoneSendInput = {
        purpose: step,
        ...(step !== 'rebind_old' ? { callingCode, phoneNumber: phoneNumber.trim() } : {}),
        ...(step === 'rebind_new' && rebindTicket ? { rebindTicket } : {}),
        ...(botCheckToken ? { botCheckToken } : {}),
      }
      const res = await onSendCode(payload)
      if (pendingRequest.current !== request) return
      dispatch({ type: 'sent', challenge: res })
    } catch (cause) {
      if (pendingRequest.current === request) setError(extractErrorCode(cause))
    } finally {
      if (pendingRequest.current === request) {
        pendingRequest.current = null
        if (usedBotToken || check.response) check.reset()
        setBusy(false)
      }
    }
  }

  const callingCodeOptions = (config?.supportedCallingCodes ?? ['86']).map(cc => ({
    value: cc,
    label: callingCodeLabel(cc, locale),
  }))

  const title = mode === 'rebind' || step !== 'bind' ? labels.modalRebindTitle : labels.modalBindTitle
  const codeLength = challenge?.codeLength ?? config?.codeLength ?? 6
  const phoneFieldError = step !== 'rebind_old' && error && PHONE_FIELD_ERROR_CODES.has(error) ? formatError(error) : ''
  const codeFieldError = Boolean(challenge) && error && CODE_FIELD_ERROR_CODES.has(error) ? formatError(error) : ''
  const bannerError = error && !phoneFieldError && !codeFieldError ? formatError(error) : ''

  async function handleVerify() {
    if (pendingRequest.current || !challenge || code.trim().length !== codeLength) return
    const request = Symbol()
    pendingRequest.current = request
    setBusy(true)
    setError('')
    try {
      const res = await onVerifyCode({
        challengeId: challenge.challengeId,
        code: code.trim(),
        ...(step === 'rebind_new' && rebindTicket ? { rebindTicket } : {}),
      })
      if (pendingRequest.current !== request) return
      if (res.purpose === 'rebind_old' && res.rebindTicket) {
        dispatch({ type: 'verifiedOld', ticket: res.rebindTicket })
        return
      }
      onVerified(res)
    } catch (cause) {
      if (pendingRequest.current === request) setError(extractErrorCode(cause))
    } finally {
      if (pendingRequest.current === request) {
        pendingRequest.current = null
        setBusy(false)
      }
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={() => { if (!pendingRequest.current) onClose() }}
      closeButtonProps={{
        disabled: busy,
        'aria-label': labels.close ?? 'Close Dialog',
      }}
      title={
        <Group component="span" gap="xs">
          <Smartphone size={18} aria-hidden />
          <span>{title}</span>
        </Group>
      }
      centered
      size="sm"
    >
      <Stack gap="md">
        {loadingConfig ? (
          <Group justify="center" py="lg" role="status" aria-live="polite" aria-label={labels.loading ?? title}>
            <Loader size="sm" />
          </Group>
        ) : configError ? (
          <Stack gap="sm">
            <Alert color="danger" role="alert">{formatError(configError)}</Alert>
            <Group>
              <Button variant="default" onClick={loadConfig}>
                {labels.retry ?? labels.botCheck.retry}
              </Button>
            </Group>
          </Stack>
        ) : !config?.enabled ? (
          <Alert color="warning">{labels.unavailableNotice}</Alert>
        ) : (
          <>
            {step === 'rebind_old' && (
              <Alert color="info" variant="light" title={labels.rebindStep1Title}>
                <Stack gap={4}>
                  <Text size="sm">{labels.rebindStep1Desc(config.phone.mask ?? '')}</Text>
                  <Text size="xs">{labels.oldPhoneLostHint}</Text>
                </Stack>
              </Alert>
            )}
            {step === 'rebind_new' && (
              <Alert color="success" variant="light" icon={<ShieldCheck size={16} />} title={labels.rebindStep2Title}>
                <Text size="sm">{labels.rebindStep2Desc}</Text>
              </Alert>
            )}

            {bannerError && <Alert color="danger" role="alert">{bannerError}</Alert>}
            {challenge && (
              <Stack gap="xs" align="start">
                <Alert color="success" variant="light" role="status" w="100%">{labels.codeSentHint(challenge.phoneMask)}</Alert>
                {step !== 'rebind_old' && (
                  <Button size="xs" variant="default" disabled={busy} onClick={() => {
                    if (pendingRequest.current) return
                    dispatch({ type: 'changeNumber' })
                    setError('')
                  }}>
                    {labels.changeNumber ?? labels.modalRebindTitle}
                  </Button>
                )}
              </Stack>
            )}

            {step !== 'rebind_old' && !challenge && (
              <Stack gap="xs">
                {callingCodeOptions.length > 1 ? (
                  <Select
                    label={labels.callingCodeLabel}
                    data={callingCodeOptions}
                    value={callingCode}
                    onChange={val => {
                      if (val && !pendingRequest.current) {
                        dispatch({ type: 'callingCode', value: val })
                        if (PHONE_FIELD_ERROR_CODES.has(error)) setError('')
                      }
                    }}
                    searchable
                    allowDeselect={false}
                    disabled={busy}
                  />
                ) : (
                  <Group justify="space-between">
                    <Text size="sm" fw={500}>{labels.callingCodeLabel}</Text>
                    <Badge variant="light" color="gray">{callingCodeLabel(callingCode, locale)}</Badge>
                  </Group>
                )}
                <TextInput
                  label={labels.phoneNumberLabel}
                  placeholder={labels.phoneNumberPlaceholder}
                  value={phoneNumber}
                  error={phoneFieldError || undefined}
                  onChange={e => {
                    if (pendingRequest.current) return
                    dispatch({ type: 'phoneNumber', value: e.currentTarget.value })
                    if (PHONE_FIELD_ERROR_CODES.has(error)) setError('')
                  }}
                  inputMode="tel"
                  autoComplete="tel-national"
                  disabled={busy}
                />
              </Stack>
            )}

            {needBotCheck && check.field}

            <Group justify="space-between" align="center">
              <Button
                variant={challenge ? 'light' : 'filled'}
                onClick={() => void handleSend()}
                loading={busy && !challenge}
                disabled={
                  busy ||
                  cooldown > 0 ||
                  check.blocked ||
                  (step !== 'rebind_old' && phoneNumber.trim().length < 4)
                }
                fullWidth={!challenge}
              >
                {cooldown > 0 ? labels.resendIn(cooldown) : labels.sendCode}
              </Button>
            </Group>

            {challenge && (
              <Stack gap="sm">
                <OtpCodeInput
                  label={labels.codeLabel}
                  length={codeLength}
                  value={code}
                  error={codeFieldError || undefined}
                  onChange={next => {
                    dispatch({ type: 'code', value: next })
                    if (CODE_FIELD_ERROR_CODES.has(error)) setError('')
                  }}
                  disabled={busy}
                  autoFocus
                />
                <Button
                  loading={busy}
                  disabled={busy || code.trim().length < codeLength}
                  onClick={() => void handleVerify()}
                >
                  {step === 'rebind_old'
                    ? labels.verifyOldContinue
                    : step === 'rebind_new'
                      ? labels.verifyAndRebind
                      : labels.verifyAndBind}
                </Button>
              </Stack>
            )}
            {labels.cancel && <Button variant="default" disabled={busy} onClick={() => { if (!pendingRequest.current) onClose() }}>{labels.cancel}</Button>}
          </>
        )}
      </Stack>
    </Modal>
  )
}
