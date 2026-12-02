'use client'

import { useId, type ReactNode } from 'react'
import { Button, Group, Modal, Stack, Text } from '@mantine/core'
import { ChevronRight, Lock, Smartphone } from 'lucide-react'
import { CheckoutSteps, type CheckoutStepsProps } from './checkout-steps.js'

export type PaymentUnlockReason = 'login_required' | 'phone_required'

type MethodFee = { label: string; free: boolean }
type MethodContentProps = { name: string; detail?: ReactNode; fee?: MethodFee; extra?: ReactNode }

function MethodContent({ name, detail, fee, extra, id }: MethodContentProps & { id?: string }) {
  return <span className="misebako-method-content">
    <span className="misebako-method-heading">
      <span className="misebako-method-name">{name}</span>
      {fee && <span id={id && `${id}-fee`} className="misebako-method-fee" data-free={fee.free || undefined}>{fee.label}</span>}
    </span>
    {(detail || extra) && <span id={id && `${id}-detail`} className="misebako-method-detail">{detail}{extra}</span>}
  </span>
}

export function PaymentMethodChoice({ group, value, checked, disabled, onSelect, ...content }: MethodContentProps & {
  group: string; value: string; checked: boolean; disabled?: boolean; onSelect: (value: string) => void
}) {
  const descriptionId = useId()
  const describedBy = [content.fee && `${descriptionId}-fee`, (content.detail || content.extra) && `${descriptionId}-detail`].filter(Boolean).join(' ')
  return <label className="misebako-method-choice" data-checked={checked || undefined} data-disabled={disabled || undefined}>
    <input type="radio" name={group} value={value} checked={checked} disabled={disabled}
      aria-label={content.name} aria-describedby={describedBy || undefined} onChange={() => onSelect(value)} />
    <MethodContent id={descriptionId} {...content} />
  </label>
}

export interface LockedPaymentMethodCardProps {
  /** Display name of the payment method. */
  name: string
  /** Secondary line, e.g. "QR code" or "Redirect". */
  detail?: ReactNode
  fee?: MethodFee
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
  fee,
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
      <Icon className="misebako-method-lock" size={16} aria-hidden="true" />
      <MethodContent name={name} fee={fee} extra={extra} detail={<>
        <span className="misebako-method-requirement">{reasonLabel}
          {onUnlock && <ChevronRight className="misebako-locked-method-chevron" size={14} aria-hidden="true" />}
        </span>
        {detail}
      </>} />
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
