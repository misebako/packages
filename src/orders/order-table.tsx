import type { ReactNode } from 'react'
import { Group, Paper, Stack, Table, TableTbody, TableTd, TableTh, TableThead, TableTr, Text } from '@mantine/core'

export interface OrderTableRow {
  key: string
  /** Product name; a string renders as bold text, or pass a link. */
  title: ReactNode
  /** Badges beside the title, such as "Needs Input". */
  badges?: ReactNode
  /** Dimmed line under the title: date, quantity and similar. */
  meta?: ReactNode
  /** Amount and status on one line for phones, where those columns are hidden. */
  compactSummary?: ReactNode
  /** Extra lines under the title, such as refund progress. */
  note?: ReactNode
  amount: ReactNode
  /** Status badges for the status column. */
  status: ReactNode
  action: ReactNode
}

export interface OrderTableProps {
  /** Accessible name for the table. */
  label: string
  headers: { product: string; amount: string; status: string; actions: string }
  rows: readonly OrderTableRow[]
}

/** Order list table shared by the main store and reseller stores; amount and status fold under the title on phones. */
export function OrderTable({ label, headers, rows }: OrderTableProps) {
  return (
    <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
      <Table aria-label={label} horizontalSpacing="md" verticalSpacing="sm">
        <TableThead>
          <TableTr>
            <TableTh>{headers.product}</TableTh>
            <TableTh visibleFrom="sm">{headers.amount}</TableTh>
            <TableTh visibleFrom="sm">{headers.status}</TableTh>
            <TableTh ta="end">{headers.actions}</TableTh>
          </TableTr>
        </TableThead>
        <TableTbody>
          {rows.map(row => (
            <TableTr key={row.key}>
              <TableTd style={{ overflowWrap: 'anywhere' }}>
                <Stack gap={2}>
                  <Group gap={6} wrap="wrap">
                    {typeof row.title === 'string' ? <Text fw={600} size="sm">{row.title}</Text> : row.title}
                    {row.badges}
                  </Group>
                  {row.meta && <Text size="xs" c="dimmed">{row.meta}</Text>}
                  {row.compactSummary && <Group gap={6} wrap="wrap" hiddenFrom="sm">{row.compactSummary}</Group>}
                  {row.note}
                </Stack>
              </TableTd>
              <TableTd visibleFrom="sm">{row.amount}</TableTd>
              <TableTd visibleFrom="sm"><Group gap={6} wrap="wrap">{row.status}</Group></TableTd>
              <TableTd ta="end">{row.action}</TableTd>
            </TableTr>
          ))}
        </TableTbody>
      </Table>
    </Paper>
  )
}
