'use client'

import { useState, type ReactNode } from 'react'
import { Alert, Button, Group, Stack, Text, TextInput } from '@mantine/core'
import { decimalAmount, exactMinor, formatMoney } from '@misebako/sdk/money'
import { useOptionalMisebakoMessages } from '../primitives/messages.js'
import { StatusBadge, type StatusTone } from '../primitives/status-badge.js'

export type OriginalRefundState =
  | 'AVAILABLE'
  | 'PENDING'
  | 'APPROVED'
  | 'PROCESSING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'REJECTED'
  | 'WITHDRAWN'

export interface OriginalRefundDetails {
  state: OriginalRefundState
  caseId?: string
  closesOrder?: boolean
  currency: string
  wireCurrency: string
  available: string
  principal: string
  gross: string
  paid: string
  minimum?: string
  amount?: string
  wireAmount?: string
}

export interface OriginalRefundCardLabels {
  title: string
  stateLabel: string
  amount: string
  channelAmount: string
  available: string
  request: string
  closeRequest: string
  withdraw: string
  back: string
  requestHint: string
  closeHint: string
  withdrawHint: string
  amountRangeError: (min: string, max: string) => string
}

export interface OriginalRefundCardProps {
  details: OriginalRefundDetails
  locale: string
  labels?: Partial<OriginalRefundCardLabels>
  /** Whether the buyer may initiate or withdraw a refund request (defaults to true). */
  canAct?: boolean
  busy?: boolean
  error?: ReactNode
  onClearError?: () => void
  onRequest: (params: { amountMinor: string; previousCase?: string }) => Promise<void> | void
  onWithdraw: (caseId: string) => Promise<void> | void
  /** Optional extra controls rendered alongside buyer actions. */
  extraActions?: ReactNode
}

/** Map an original-payment refund state to a semantic StatusBadge tone. */
export function originalRefundStateTone(state: OriginalRefundState): StatusTone {
  switch (state) {
    case 'SUCCEEDED':
      return 'success'
    case 'PENDING':
    case 'APPROVED':
    case 'PROCESSING':
      return 'progress'
    case 'FAILED':
    case 'REJECTED':
      return 'danger'
    case 'WITHDRAWN':
      return 'neutral'
    case 'AVAILABLE':
    default:
      return 'info'
  }
}

/** Compute minor amount, wire output, and request validity for an original-payment refund input. */
export function previewOriginalRefund(
  input: string,
  details: Pick<OriginalRefundDetails, 'currency' | 'principal' | 'gross' | 'paid' | 'available' | 'minimum'>,
) {
  const principal = BigInt(details.principal)
  const gross = BigInt(details.gross)
  const paid = BigInt(details.paid)
  const available = BigInt(details.available)
  const minimum = BigInt(details.minimum ?? 1)
  let minor = 0n
  try {
    minor = exactMinor(input, details.currency)
  } catch {
    // Invalid decimal input leaves minor at 0n so `valid` stays false.
  }
  const output = principal > 0n ? ((paid + minor) * gross) / principal - (paid * gross) / principal : 0n
  const canRequest = principal > 0n && gross > 0n && available > 0n && available >= minimum
  return {
    minor,
    output,
    canRequest,
    valid: canRequest && minor > 0n && minor >= minimum && minor <= available && output > 0n,
  }
}

/** Shared buyer-facing original-payment refund panel with FX wire preview and confirmation. */
export function OriginalRefundCard({
  details,
  locale,
  labels: labelOverrides,
  canAct = true,
  busy = false,
  error,
  onClearError,
  onRequest,
  onWithdraw,
  extraActions,
}: OriginalRefundCardProps) {
  const shared = useOptionalMisebakoMessages()
  const refCopy = shared?.originalRefund
  const labels: OriginalRefundCardLabels = {
    title: labelOverrides?.title ?? refCopy?.title ?? 'Original Payment Refund',
    stateLabel: labelOverrides?.stateLabel ?? refCopy?.states[details.state] ?? details.state,
    amount: labelOverrides?.amount ?? refCopy?.amount ?? 'Requested Amount',
    channelAmount: labelOverrides?.channelAmount ?? refCopy?.channelAmount ?? 'Amount to Original Payment Method',
    available: labelOverrides?.available ?? refCopy?.available ?? 'Available to Refund',
    request: labelOverrides?.request ?? refCopy?.request ?? 'Request',
    closeRequest: labelOverrides?.closeRequest ?? refCopy?.closeRequest ?? 'Close Item and Request Refund',
    withdraw: labelOverrides?.withdraw ?? refCopy?.withdraw ?? 'Withdraw',
    back: labelOverrides?.back ?? shared?.region.back ?? 'Back',
    requestHint: labelOverrides?.requestHint ?? refCopy?.hint ?? '',
    closeHint: labelOverrides?.closeHint ?? refCopy?.closeHint ?? '',
    withdrawHint: labelOverrides?.withdrawHint ?? refCopy?.withdrawHint ?? '',
    amountRangeError: labelOverrides?.amountRangeError ?? refCopy?.range ?? ((min, max) => `Enter an amount from ${min} to ${max}.`),
  }
  const [confirm, setConfirm] = useState<'request' | 'withdraw' | null>(null)
  const [input, setInput] = useState('')
  const { available, currency, wireCurrency, state } = details
  const { minor, output, canRequest, valid } = previewOriginalRefund(input, details)

  const canWithdraw = canAct && state === 'PENDING' && Boolean(details.caseId)
  const allowRequest = canAct && canRequest

  async function handleConfirm() {
    if (busy || !confirm) return
    if (confirm === 'request') {
      if (!valid) return
      await onRequest({ amountMinor: String(minor), previousCase: details.caseId })
      setConfirm(null)
      return
    }
    if (details.caseId) {
      await onWithdraw(details.caseId)
      setConfirm(null)
    }
  }

  return (
    <Stack gap="xs">
      <Group gap="xs" align="center" wrap="wrap">
        <Text fw={600}>{labels.title}</Text>
        <span role="status">
          <StatusBadge tone={originalRefundStateTone(state)}>
            {labels.stateLabel}
          </StatusBadge>
        </span>
      </Group>

      {details.amount && (
        <Text size="sm" className="tabular-nums">
          {labels.amount}: {formatMoney(BigInt(details.amount), currency, locale)}
        </Text>
      )}
      {details.wireAmount && (
        <Text size="sm" className="tabular-nums">
          {labels.channelAmount}: {formatMoney(BigInt(details.wireAmount), wireCurrency, locale)}
        </Text>
      )}
      {BigInt(available) > 0n && (
        <Text size="sm" className="tabular-nums">
          {labels.available}: {formatMoney(BigInt(available), currency, locale)}
        </Text>
      )}

      {confirm === 'request' && allowRequest && (
        <>
          {details.closesOrder && <Text size="sm" fw={600}>{labels.closeHint}</Text>}
          <Text size="sm">{labels.requestHint}</Text>
          <TextInput
            label={`${labels.amount} (${currency})`}
            inputMode="decimal"
            value={input}
            error={
              input && !valid
                ? labels.amountRangeError(
                    formatMoney(BigInt(details.minimum ?? 1), currency, locale),
                    formatMoney(BigInt(available), currency, locale),
                  )
                : undefined
            }
            onChange={event => setInput(event.currentTarget.value)}
          />
          {valid && (
            <Text size="sm" className="tabular-nums">
              {labels.channelAmount}: {formatMoney(output, wireCurrency, locale)}
            </Text>
          )}
        </>
      )}

      {confirm === 'withdraw' && canWithdraw && (
        <Text size="sm">{labels.withdrawHint}</Text>
      )}

      <Group gap="xs" wrap="wrap">
        {confirm && ((confirm === 'request' && allowRequest) || (confirm === 'withdraw' && canWithdraw)) ? (
          <>
            <Button variant="default" disabled={busy} onClick={() => setConfirm(null)}>
              {labels.back}
            </Button>
            <Button
              color="danger"
              loading={busy}
              disabled={confirm === 'request' && !valid}
              onClick={() => void handleConfirm()}
            >
              {confirm === 'request'
                ? (details.closesOrder ? labels.closeRequest : labels.request)
                : labels.withdraw}
            </Button>
          </>
        ) : (
          <>
            {allowRequest && (
              <Button
                variant="light"
                disabled={busy}
                onClick={() => {
                  onClearError?.()
                  setInput(decimalAmount(BigInt(available), currency))
                  setConfirm('request')
                }}
              >
                {labels.request}
              </Button>
            )}
            {canWithdraw && (
              <Button
                variant="light"
                disabled={busy}
                onClick={() => {
                  onClearError?.()
                  setConfirm('withdraw')
                }}
              >
                {labels.withdraw}
              </Button>
            )}
            {extraActions}
          </>
        )}
      </Group>

      {error && (
        <Alert color="danger" role="alert">
          {error}
        </Alert>
      )}
    </Stack>
  )
}
