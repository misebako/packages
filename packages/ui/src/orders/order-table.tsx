import type { ReactNode } from 'react'
import { Paper, Table, TableTbody, TableTh, TableThead, TableTr } from '@mantine/core'
import { OrderGroupBody } from './order-group-body.js'
import { renderOrderRows } from './order-rows.js'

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

export interface OrderTableGroup {
  key: string
  heading?: { title: string; date: ReactNode; count?: string; status?: ReactNode; totalLabel: string; total: string }
  defaultExpanded?: boolean
  rows: readonly OrderTableRow[]
  empty?: ReactNode
}

export type OrderTableProps = {
  /** Accessible name for the table. */
  label: string
  headers: { product: string; amount: string; status: string; actions: string }
} & ({ rows: readonly OrderTableRow[]; groups?: never } | { groups: readonly OrderTableGroup[]; rows?: never })

/** Order list table shared by the main store and reseller stores; amount and status fold under the title on phones. */
export function OrderTable({ label, headers, rows, groups }: OrderTableProps) {
  const sections: readonly OrderTableGroup[] = groups ?? [{ key: 'items', rows: rows ?? [] }]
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
        {sections.map(section => section.heading
          ? <OrderGroupBody key={section.key} group={section} heading={section.heading} />
          : <TableTbody key={section.key}>{renderOrderRows(section, !!groups)}</TableTbody>)}
      </Table>
    </Paper>
  )
}
