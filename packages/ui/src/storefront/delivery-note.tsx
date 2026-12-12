import type { ReactNode } from 'react'
import { Group, Text } from '@mantine/core'
import { PackageCheck, Truck, UserRound, Zap } from 'lucide-react'

export type DeliveryKind = 'instant' | 'manual' | 'supplier' | 'backorder'

export interface DeliveryNoteProps {
  kind: DeliveryKind
  /** One plain sentence such as "Instant Delivery after Payment". */
  children: ReactNode
}

const icons = { instant: Zap, manual: UserRound, supplier: Truck, backorder: PackageCheck } as const

/** One plain sentence telling the buyer how and when the item arrives, with a matching icon. */
export function DeliveryNote({ kind, children }: DeliveryNoteProps) {
  const Icon = icons[kind]
  return (
    <Group gap={8} wrap="nowrap" align="flex-start" className="misebako-delivery-note">
      <Icon size={16} aria-hidden="true" className="misebako-delivery-note-icon" />
      <Text size="sm">{children}</Text>
    </Group>
  )
}
