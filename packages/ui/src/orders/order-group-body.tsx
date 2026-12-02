'use client'

import { useId, useState } from 'react'
import { Group, TableTbody, TableTh, TableTr, Text, UnstyledButton } from '@mantine/core'
import { ChevronRight } from 'lucide-react'
import type { OrderTableGroup } from './order-table.js'
import { renderOrderRows } from './order-rows.js'

export function OrderGroupBody({ group, heading }: { group: OrderTableGroup; heading: NonNullable<OrderTableGroup['heading']> }) {
  const [expanded, setExpanded] = useState(group.defaultExpanded ?? false)
  const prefix = useId()
  const rows = renderOrderRows(group, true, prefix, !expanded)
  const description = ['date', heading.count && 'count', heading.status && 'status', 'total']
    .filter(Boolean).map(part => `${prefix}-${part}`).join(' ')
  return <TableTbody>
    <TableTr bg="var(--mantine-color-default-hover)">
      <TableTh colSpan={4} scope="rowgroup" fw={400} p={0}>
        <UnstyledButton w="100%" px="md" py="sm" aria-label={heading.title} aria-expanded={expanded}
          aria-describedby={description} aria-controls={rows.map(row => row.props.id).join(' ')} onClick={() => setExpanded(value => !value)}>
          <Group component="span" justify="space-between" gap="xs" wrap="wrap">
            <Group component="span" gap="xs" wrap="wrap">
              <ChevronRight size={16} aria-hidden style={{ transform: expanded ? 'rotate(90deg)' : undefined }} />
              <Text span size="sm" fw={600} ff="monospace">{heading.title}</Text>
              <Text span id={`${prefix}-date`} size="xs" c="dimmed">{heading.date}</Text>
              {heading.count && <Text span id={`${prefix}-count`} size="xs" c="dimmed">{heading.count}</Text>}
              {heading.status && <span id={`${prefix}-status`}>{heading.status}</span>}
            </Group>
            <Text span id={`${prefix}-total`} size="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>
              <Text span size="xs" c="dimmed">{heading.totalLabel} </Text>
              <Text span fw={600}>{heading.total}</Text>
            </Text>
          </Group>
        </UnstyledButton>
      </TableTh>
    </TableTr>
    {rows}
  </TableTbody>
}
