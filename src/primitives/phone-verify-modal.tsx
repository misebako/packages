'use client'

import { useEffect, useRef, useState } from 'react'
import { Alert, Badge, Button, Group, Loader, Modal, Select, Stack, Text, TextInput } from '@mantine/core'
import { callingCodeLabel } from '@misebako/sdk/calling-codes'
import type {
  PublicBotCheck,
  ResellerLocale,
  ResellerPhoneChallengePurpose,
  ResellerPhoneConfigResponse,
  ResellerPhoneSendInput,
  ResellerPhoneSendResponse,
  ResellerPhoneVerifyInput,
  ResellerPhoneVerifyResponse,
} from '@misebako/sdk/schemas'
import { ShieldCheck, Smartphone } from 'lucide-react'
import { BotCheckError, useBotCheck, type UseBotCheckOptions } from './bot-check.js'
import { OtpCodeInput } from './otp-input.js'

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
  botCheck: UseBotCheckOptions['labels']
}

export interface SharedPhoneVerifyModalProps {
  opened: boolean
  mode: 'bind' | 'rebind'
  locale: ResellerLocale
  botCheck: PublicBotCheck
  labels: PhoneVerifyModalLabels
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

/** Shared SMS phone binding and two-step rebinding modal used across Misebako and Noren. */
export function PhoneVerifyModal({
  opened,
  mode,
  locale,
  botCheck,
  labels,
  formatError,
  onLoadConfig,
  onSendCode,
  onVerifyCode,
  onClose,
  onVerified,
}: SharedPhoneVerifyModalProps) {
  const [config, setConfig] = useState<ResellerPhoneConfigResponse | null>(null)
  const [loadingConfig, setLoadingConfig] = useState(false)
  const [step, setStep] = useState<'bind' | 'rebind_old' | 'rebind_new'>(mode === 'rebind' ? 'rebind_old' : 'bind')
  const [callingCode, setCallingCode] = useState('86')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [challenge, setChallenge] = useState<ResellerPhoneSendResponse | null>(null)
  const [code, setCode] = useState('')
  const [rebindTicket, setRebindTicket] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadConfigRef = useRef(onLoadConfig)
  loadConfigRef.current = onLoadConfig

  const needBotCheck = Boolean(opened && config?.enabled && config.botCheckRequired)
  const check = useBotCheck(botCheck, needBotCheck ? 'sms' : null, {
    locale,
    labels: labels.botCheck,
  })

  useEffect(() => {
    if (!opened) return
    setStep(mode === 'rebind' ? 'rebind_old' : 'bind')
    setChallenge(null)
    setCode('')
    setRebindTicket(null)
    setPhoneNumber('')
    setCooldown(0)
    setError('')
    setNotice('')
    setLoadingConfig(true)
    let active = true
    void loadConfigRef.current()
      .then(res => {
        if (!active) return
        setConfig(res)
        setCallingCode(res.defaultCallingCode || '86')
        if (mode === 'bind' && res.phone.verified) {
          setStep('rebind_old')
        }
      })
      .catch(cause => {
        if (active) setError(extractErrorCode(cause))
      })
      .finally(() => {
        if (active) setLoadingConfig(false)
      })
    return () => { active = false }
  }, [opened, mode])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(c => Math.max(0, c - 1)), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  async function handleSend() {
    if (busy || cooldown > 0 || !config?.enabled) return
    setBusy(true)
    setError('')
    setNotice('')
    let usedBotToken = false
    try {
      const botCheckToken = needBotCheck ? await check.verify() : undefined
      usedBotToken = Boolean(botCheckToken)
      const payload: ResellerPhoneSendInput = {
        purpose: step as ResellerPhoneChallengePurpose,
        ...(step !== 'rebind_old' ? { callingCode, phoneNumber: phoneNumber.trim() } : {}),
        ...(step === 'rebind_new' && rebindTicket ? { rebindTicket } : {}),
        ...(botCheckToken ? { botCheckToken } : {}),
      }
      const res = await onSendCode(payload)
      setChallenge(res)
      setCode('')
      setCooldown(res.cooldownSeconds || 60)
      setNotice(labels.codeSentHint(res.phoneMask))
    } catch (cause) {
      setError(extractErrorCode(cause))
    } finally {
      if (usedBotToken || check.response) check.reset()
      setBusy(false)
    }
  }

  async function handleVerify() {
    if (busy || !challenge || code.trim().length < 4) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const res = await onVerifyCode({
        challengeId: challenge.challengeId,
        code: code.trim(),
        ...(step === 'rebind_new' && rebindTicket ? { rebindTicket } : {}),
      })
      if (res.purpose === 'rebind_old' && res.rebindTicket) {
        setRebindTicket(res.rebindTicket)
        setStep('rebind_new')
        setChallenge(null)
        setCode('')
        setCooldown(0)
        setNotice('')
        return
      }
      onVerified(res)
    } catch (cause) {
      setError(extractErrorCode(cause))
    } finally {
      setBusy(false)
    }
  }

  const callingCodeOptions = (config?.supportedCallingCodes ?? ['86']).map(cc => ({
    value: cc,
    label: callingCodeLabel(cc, locale),
  }))

  const title = mode === 'rebind' || step !== 'bind' ? labels.modalRebindTitle : labels.modalBindTitle
  const codeLength = challenge?.codeLength ?? config?.codeLength ?? 6

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Group gap="xs">
          <Smartphone size={18} aria-hidden />
          <Text fw={600}>{title}</Text>
        </Group>
      }
      centered
      size="sm"
    >
      <Stack gap="md">
        {loadingConfig ? (
          <Group justify="center" py="lg">
            <Loader size="sm" />
          </Group>
        ) : !config?.enabled ? (
          <Alert color="yellow">{labels.unavailableNotice}</Alert>
        ) : (
          <>
            {step === 'rebind_old' && (
              <Alert color="blue" variant="light" title={labels.rebindStep1Title}>
                <Stack gap={4}>
                  <Text size="sm">{labels.rebindStep1Desc(config.phone.mask ?? '')}</Text>
                  <Text size="xs" c="dimmed">{labels.oldPhoneLostHint}</Text>
                </Stack>
              </Alert>
            )}
            {step === 'rebind_new' && (
              <Alert color="teal" variant="light" icon={<ShieldCheck size={16} />} title={labels.rebindStep2Title}>
                <Text size="sm">{labels.rebindStep2Desc}</Text>
              </Alert>
            )}

            {error && <Alert color="red" role="alert">{formatError(error)}</Alert>}
            {notice && <Alert color="teal" variant="light" role="status">{notice}</Alert>}

            {step !== 'rebind_old' && (
              <Stack gap="xs">
                {callingCodeOptions.length > 1 ? (
                  <Select
                    label={labels.callingCodeLabel}
                    data={callingCodeOptions}
                    value={callingCode}
                    onChange={val => { if (val) setCallingCode(val) }}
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
                  onChange={e => setPhoneNumber(e.currentTarget.value)}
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
                <Text size="sm" fw={500}>{labels.codeLabel}</Text>
                <OtpCodeInput
                  length={codeLength}
                  value={code}
                  onChange={setCode}
                  disabled={busy}
                />
                <Button
                  color="teal"
                  loading={busy}
                  disabled={busy || code.trim().length < 4}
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
          </>
        )}
      </Stack>
    </Modal>
  )
}
