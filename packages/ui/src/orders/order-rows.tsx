import { Group, Stack, TableTd, TableTr, Text } from '@mantine/core'
import type { OrderTableGroup } from './order-table.js'

export function renderOrderRows(group: OrderTableGroup, compactFallback: boolean, prefix?: string, hidden?: boolean) {
  if (!group.rows.length && group.empty) return [<TableTr key="empty" id={prefix} hidden={hidden}><TableTd colSpan={4}>
    <Text size="sm" c="dimmed">{group.empty}</Text>
  </TableTd></TableTr>]
  return group.rows.map((row, index) => (
    <TableTr key={row.key} id={prefix ? `${prefix}-${index}` : undefined} hidden={hidden}>
      <TableTd style={{ overflowWrap: 'anywhere' }}>
        <Stack gap={2}>
          <Group gap={6} wrap="wrap">
            {typeof row.title === 'string' ? <Text fw={600} size="sm">{row.title}</Text> : row.title}
            {row.badges}
          </Group>
          {row.meta && <Text size="xs" c="dimmed">{row.meta}</Text>}
          {(row.compactSummary || compactFallback) && <Group gap={6} wrap="wrap" hiddenFrom="sm">
            {row.compactSummary ?? <>{row.amount}{row.status}</>}
          </Group>}
          {row.note}
        </Stack>
      </TableTd>
      <TableTd visibleFrom="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>{row.amount}</TableTd>
      <TableTd visibleFrom="sm"><Group gap={6} wrap="wrap">{row.status}</Group></TableTd>
      <TableTd ta="end">{row.action}</TableTd>
    </TableTr>
  ))
}
