import type { ReactNode } from 'react'
import { EmptyState, EmptyStateActions, EmptyStateDescription, EmptyStateTitle } from '@mantine/core'
import { CircleAlert, FileQuestionMark } from 'lucide-react'

export interface StatusPageProps {
  /** `not-found` and `error` pick the matching icon; pass a node for anything else. */
  kind?: 'not-found' | 'error'
  icon?: ReactNode
  title: string
  description: string
  /** Primary action first, then secondary ones with `variant="default"`. */
  actions?: ReactNode
}

/** Full-page message for not-found and error routes; the title is the page's `h1`. */
export function StatusPage({ kind = 'not-found', icon, title, description, actions }: StatusPageProps) {
  const fallback = kind === 'error' ? <CircleAlert aria-hidden="true" /> : <FileQuestionMark aria-hidden="true" />
  return (
    <EmptyState py="xl" icon={icon ?? fallback}>
      <EmptyStateTitle order={1}>{title}</EmptyStateTitle>
      <EmptyStateDescription>{description}</EmptyStateDescription>
      {actions && <EmptyStateActions>{actions}</EmptyStateActions>}
    </EmptyState>
  )
}
