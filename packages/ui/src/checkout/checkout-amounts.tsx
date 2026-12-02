'use client'

import { Badge, Box, Group, Paper, Stack, Text } from '@mantine/core'
import { formatConversion, formatMoney, formatPrice, type Rounding } from '@misebako/sdk/money'
import { useOptionalMisebakoMessages } from '../primitives/messages.js'

export interface CheckoutAmountsRate {
  currency: string
  factorE8: string
  rounding: Rounding
}

export interface CheckoutAmountsLabels {
  subtotal: string
  savings: string
  holdAmount: string
  cartTotal: string
}

export interface CheckoutAmountsProps {
  total: bigint | null
  currency: string
  locale: string
  reviewed: boolean
  calculator?: boolean
  rate?: CheckoutAmountsRate | null
  discount?: { code: string; savings: bigint }
  labels?: Partial<CheckoutAmountsLabels>
}

/** Shared order/cart breakdown showing subtotal, promo discount, converted display reference, and final payable amount. */
export function CheckoutAmounts({
  total,
  currency,
  locale,
  reviewed,
  calculator = false,
  rate,
  discount,
  labels: labelOverrides,
}: CheckoutAmountsProps) {
  const shared = useOptionalMisebakoMessages()?.checkoutAmounts
  const labels: CheckoutAmountsLabels = {
    subtotal: labelOverrides?.subtotal ?? shared?.subtotal ?? 'Subtotal',
    savings: labelOverrides?.savings ?? shared?.savings ?? 'Discount',
    holdAmount: labelOverrides?.holdAmount ?? shared?.holdAmount ?? 'Total',
    cartTotal: labelOverrides?.cartTotal ?? shared?.total ?? 'Total',
  }
  const exact = total === null ? null : formatMoney(total, currency, locale)
  const converted = total !== null && rate ? `≈ ${formatConversion(total, currency, rate, locale)}` : null
  const primary = total === null ? '—' : reviewed ? exact : converted ?? formatPrice(total, currency, locale)
  const secondary = converted && rate && (reviewed ? `${converted} ${rate.currency}` : exact)
  // Format every row the same way as the total row, so a subtotal never reads "USD 30.00" above a "$30.00" total.
  const breakdown = (amount: bigint) => reviewed
    ? formatMoney(amount, currency, locale)
    : rate ? `≈ ${formatConversion(amount, currency, rate, locale)}` : formatPrice(amount, currency, locale)

  return (
    <Stack component="dl" m={0} gap="xs" aria-live="polite" aria-atomic="true">
      {(calculator || discount) && total !== null && (
        <Group justify="space-between" align="baseline" gap="xs">
          <Text component="dt" size="sm">{labels.subtotal}</Text>
          <Text component="dd" m={0} ms="auto" ta="end" size="sm" className="tabular-nums">
            {breakdown(total + (discount?.savings ?? 0n))}
          </Text>
        </Group>
      )}
      {discount && total !== null && (
        <Group justify="space-between" align="baseline" gap="xs">
          <Text component="dt" size="sm">
            {labels.savings}{' '}
            <Text component="span" c="dimmed" inherit>
              ({discount.code})
            </Text>
          </Text>
          <Text component="dd" m={0} ms="auto" ta="end" size="sm" className="tabular-nums">
            {discount.savings > 0n && '−'}
            {breakdown(discount.savings)}
          </Text>
        </Group>
      )}
      <Group
        justify="space-between"
        align="baseline"
        gap="xs"
        pt={calculator || discount ? 'sm' : undefined}
        style={calculator || discount ? { borderBlockStart: '1px solid var(--mantine-color-default-border)' } : undefined}
      >
        <Text component="dt" fw={600}>{reviewed ? labels.holdAmount : labels.cartTotal}</Text>
        <Box component="dd" m={0} ms="auto" maw="100%" ta="end">
          <Text size="xl" fw={700} lh={1.2} className="tabular-nums">{primary}</Text>
          {secondary && <Text size="sm" c="dimmed" mt={2} className="tabular-nums">{secondary}</Text>}
        </Box>
      </Group>
    </Stack>
  )
}

export interface QuoteSummaryCardLabels {
  backorderBadge: string
  targetAccount: string
  eligibility: string
}

export interface QuoteSummaryCardProps {
  backorder?: boolean
  cartLabel?: string | null
  accountMask?: string | null
  eligibilitySummary?: string | null
  expiryText: string
  amounts: CheckoutAmountsProps
  labels?: Partial<QuoteSummaryCardLabels>
}

/** Shared summary card for a quoted PriceRequest or direct checkout snapshot. */
export function QuoteSummaryCard({
  backorder,
  cartLabel,
  accountMask,
  eligibilitySummary,
  expiryText,
  amounts,
  labels: labelOverrides,
}: QuoteSummaryCardProps) {
  const shared = useOptionalMisebakoMessages()?.checkoutAmounts
  const labels: QuoteSummaryCardLabels = {
    backorderBadge: labelOverrides?.backorderBadge ?? shared?.backorderBadge ?? 'Backorder Available',
    targetAccount: labelOverrides?.targetAccount ?? shared?.targetAccount ?? 'Target Account',
    eligibility: labelOverrides?.eligibility ?? shared?.eligibility ?? 'Eligibility & Notes',
  }
  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        {backorder && <Badge variant="light" color="neutral" w="fit-content">{labels.backorderBadge}</Badge>}
        {cartLabel && <Text size="sm" fw={600} style={{ overflowWrap: 'anywhere' }}>{cartLabel}</Text>}
        {accountMask && (
          <Group justify="space-between" align="baseline" gap="xs" wrap="wrap">
            <Text size="sm" c="dimmed">{labels.targetAccount}</Text>
            <Text size="sm" fw={500} ta="end" miw={0} style={{ overflowWrap: 'anywhere' }}>{accountMask}</Text>
          </Group>
        )}
        {eligibilitySummary && (
          <Stack gap={2}>
            <Text size="xs" c="dimmed">{labels.eligibility}</Text>
            <Text size="sm" style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{eligibilitySummary}</Text>
          </Stack>
        )}
        <CheckoutAmounts {...amounts} />
        <Text size="xs" c="dimmed">{expiryText}</Text>
      </Stack>
    </Paper>
  )
}
