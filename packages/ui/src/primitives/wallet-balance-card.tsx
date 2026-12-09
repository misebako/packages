'use client'

import type { ReactNode } from 'react'
import { Badge, Box, Group, Paper, Stack, Text } from '@mantine/core'
import { formatPrice } from '@misebako/sdk/money'

export type WalletBalanceCardProps = {
  currency: string
  /** Spendable balance in minor units. */
  available: string | bigint
  /** Funds held by open orders or withdrawals, in minor units. Shown only when above zero. */
  held?: string | bigint | null
  locale: string
  labels: {
    balance: string
    /** Heads the spendable amount when part of the balance is held. */
    available: string
    held: string
  }
  /** A short note or actions (for example Top Up) under the amount. */
  children?: ReactNode
}

/** One wallet balance card for every store, so the balance reads the same wherever it is shown. */
export function WalletBalanceCard({ currency, available, held, locale, labels, children }: WalletBalanceCardProps) {
  const heldMinor = held === null || held === undefined ? 0n : BigInt(held)
  return <Paper component="article" aria-label={`${currency} ${labels.balance}`} withBorder radius="md" p={{ base: 'md', sm: 'lg' }} w="100%" maw={520}>
    <Stack gap="md">
      <Box component="dl" m={0}>
        <div>
          <Group component="dt" justify="space-between" gap="sm">
            <Text component="span" size="sm" fw={500}>{heldMinor > 0n ? labels.available : labels.balance}</Text>
            <Badge variant="default" size="sm">{currency}</Badge>
          </Group>
          <Text component="dd" m={0} mt={4} fz={{ base: 28, sm: 32 }} fw={650} lh={1.2} style={{ overflowWrap: 'anywhere' }}>
            {formatPrice(BigInt(available), currency, locale)}
          </Text>
        </div>
        {heldMinor > 0n && <Group component="div" gap="xs" mt="sm" align="baseline" c="dimmed">
          <Text component="dt" size="sm">{labels.held}</Text>
          <Text component="dd" m={0} size="sm" fw={500}>{formatPrice(heldMinor, currency, locale)}</Text>
        </Group>}
      </Box>
      {children}
    </Stack>
  </Paper>
}
