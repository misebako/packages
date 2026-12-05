'use client'

import type { ReactNode } from 'react'
import { Badge, Button, Group, Paper, Table, Text } from '@mantine/core'
import { ExternalLink } from 'lucide-react'

export function CheckoutLink({ href, children, description }: { href: string; children: ReactNode; description?: string }) {
  return <Button component="a" href={href} aria-description={description} target="_blank" rel="noopener noreferrer" size="xs" variant="light"
    rightSection={<ExternalLink size={13} aria-hidden />}>{children}</Button>
}

export interface PendingCheckoutRow {
  id: string
  title: string
  description: ReactNode
  amount: string
  status: string
  color: string
  actions: ReactNode
}

export function PendingCheckoutTable({ rows, labels }: {
  rows: PendingCheckoutRow[]
  labels: { heading: string; product: string; amount: string; status: string; actions: string }
}) {
  return (
    <Paper withBorder>
      <Table.ScrollContainer minWidth={260}>
        <Table aria-label={labels.heading} horizontalSpacing="sm" verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{labels.product}</Table.Th>
              <Table.Th visibleFrom="sm">{labels.amount}</Table.Th>
              <Table.Th visibleFrom="sm">{labels.status}</Table.Th>
              <Table.Th ta="end">{labels.actions}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map(row => (
              <Table.Tr key={row.id}>
                <Table.Td style={{ overflowWrap: 'anywhere' }}>
                  <Text fw={600} size="sm">{row.title}</Text>
                  <Text size="xs" c="dimmed">{row.description}</Text>
                  <Group gap={6} mt={2} hiddenFrom="sm">
                    <Text size="sm">{row.amount}</Text>
                    <Badge size="xs" variant="light" color={row.color}>{row.status}</Badge>
                  </Group>
                </Table.Td>
                <Table.Td visibleFrom="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>{row.amount}</Table.Td>
                <Table.Td visibleFrom="sm"><Badge variant="light" color={row.color}>{row.status}</Badge></Table.Td>
                <Table.Td ta="end"><Group justify="flex-end" gap="xs">{row.actions}</Group></Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Paper>
  )
}
