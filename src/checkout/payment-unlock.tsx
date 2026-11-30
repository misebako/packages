'use client'

import type { ReactNode } from 'react'
import { Badge, Button, Group, Modal, Stack, Text } from '@mantine/core'
import { ChevronRight, Lock, Smartphone } from 'lucide-react'
import { CheckoutSteps, type CheckoutStepsProps } from './checkout-steps.js'

export type PaymentUnlockReason = 'login_required' | 'phone_required'

export interface LockedPaymentMethodCardProps {
  /** Display name of the payment method. */
  name: string
  /** Secondary line, e.g. "QR code" or "Redirect". */
  detail?: ReactNode
  reason: PaymentUnlockReason
  /** Short tag that names the fix, e.g. "Sign in to use" or "Verify phone to use". */
  reasonLabel: string
  /** Extra badges such as a buyer fee, shown after the reason tag. */
  extra?: ReactNode
  /** Opens the unlock flow. Without it the card is shown but cannot be activated. */
  onUnlock?: () => void
  disabled?: boolean
  className?: string
}

/**
 * A payment method the buyer cannot use yet. The whole card is the trigger: tapping it
 * starts the sign-in or phone step instead of leaving a greyed-out dead end.
 */
export function LockedPaymentMethodCard({
  name,
  detail,
  reason,
  reasonLabel,
  extra,
  onUnlock,
  disabled,
  className,
}: LockedPaymentMethodCardProps) {
  const Icon = reason === 'login_required' ? Lock : Smartphone
  const body = (
    <>
      <Stack gap={2} miw={0} flex={1}>
        <Text size="sm" fw={600} lh={1.3}>{name}</Text>
        <Group gap={6} wrap="wrap">
          {detail && <Text size="xs" c="dimmed" lh={1.3}>{detail}</Text>}
          <Badge
            size="xs"
            variant="light"
            color={reason === 'login_required' ? 'blue' : 'orange'}
            radius="sm"
            leftSection={<Icon size={10} aria-hidden="true" />}
          >
            {reasonLabel}
          </Badge>
          {extra}
        </Group>
      </Stack>
      {onUnlock && <span className="misebako-locked-method-chevron"><ChevronRight size={18} aria-hidden="true" /></span>}
    </>
  )
  const classes = ['misebako-locked-method', className].filter(Boolean).join(' ')
  if (!onUnlock) {
    return <div className={classes} data-reason={reason} data-static="">{body}</div>
  }
  return (
    <button type="button" className={classes} data-reason={reason} disabled={disabled} onClick={onUnlock}>
      {body}
    </button>
  )
}

export interface UnlockMethodAlternative {
  id: string
  name: string
}

export interface UnlockMethodDialogProps {
  opened: boolean
  onClose: () => void
  /** e.g. "Sign in to pay with Alipay". */
  title: string
  description?: ReactNode
  /** Optional note set by the merchant for this payment method. */
  note?: string | null
  /** Step names when unlocking takes more than one step, e.g. ["Sign in", "Verify phone"]. */
  steps?: readonly string[]
  activeStep?: number
  stepLabels?: CheckoutStepsProps['labels']
  /** Methods the buyer can pay with right now, offered as a way out of the dialog. */
  alternatives?: readonly UnlockMethodAlternative[]
  onChooseAlternative?: (id: string) => void
  labels: {
    /** Heading above the alternatives, e.g. "Or pay another way". */
    payAnotherWay: string
    close: string
  }
  /** The sign-in or verification form. */
  children?: ReactNode
}

/** Dialog that explains why a payment method is locked and hosts the step that unlocks it. */
export function UnlockMethodDialog({
  opened,
  onClose,
  title,
  description,
  note,
  steps,
  activeStep = 0,
  stepLabels,
  alternatives,
  onChooseAlternative,
  labels,
  children,
}: UnlockMethodDialogProps) {
  const showSteps = Boolean(steps && steps.length > 1 && stepLabels)
  const others = onChooseAlternative ? alternatives ?? [] : []
  return (
    <Modal opened={opened} onClose={onClose} title={title} centered size="sm" closeButtonProps={{ 'aria-label': labels.close }}>
      <Stack gap="md">
        {showSteps && <CheckoutSteps steps={steps!} active={activeStep} labels={stepLabels!} />}
        {description && <Text size="sm" c="dimmed">{description}</Text>}
        {note && <Text size="xs" c="dimmed" className="misebako-unlock-note">{note}</Text>}
        {children}
        {others.length > 0 && (
          <Stack gap={6} className="misebako-unlock-alternatives">
            <Text size="xs" c="dimmed">{labels.payAnotherWay}</Text>
            <Group gap="xs" wrap="wrap">
              {others.map(method => (
                <Button key={method.id} type="button" variant="default" size="compact-sm" onClick={() => onChooseAlternative!(method.id)}>
                  {method.name}
                </Button>
              ))}
            </Group>
          </Stack>
        )}
      </Stack>
    </Modal>
  )
}
