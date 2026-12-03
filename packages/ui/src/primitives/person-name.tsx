import type { ReactNode } from 'react'
import { Anchor, Group, Stack, Text } from '@mantine/core'
import type { PersonNameLines } from '@misebako/sdk/person-name'

export type { PersonNameContext, PersonNameLines, PersonNameSource } from '@misebako/sdk/person-name'

export interface PersonNameProps {
  /** The lines from `personName()` in `@misebako/sdk/person-name`; pick the context there, not here. */
  name: PersonNameLines
  /** Size of the primary line. Stacked secondary lines are one step smaller. */
  size?: 'xs' | 'sm' | 'md'
  /** 600 for an identity header (avatar menu, account sidebar), 500 in lists and tables. */
  fw?: 500 | 600
  /** `stacked` puts the secondary line under the primary; `inline` joins them with a dot and wraps. */
  layout?: 'stacked' | 'inline'
  /** Makes the primary line a link, such as to the person's admin profile. */
  href?: string
  linkTitle?: string
  /** Shown after the primary line, such as a Guest badge. */
  badge?: ReactNode
  /** Shown before the lines. */
  avatar?: ReactNode
  /** Further dimmed lines under the name, such as the reseller store. */
  notes?: ReadonlyArray<string | null | undefined>
}

const smaller = { xs: 'xs', sm: 'xs', md: 'sm' } as const

/**
 * A person's name as Misebako and Noren show it: the primary line, the
 * secondary line dimmed, long names cut short with the full text on hover.
 * Each line is bidi-isolated so a right-to-left name cannot reorder the text
 * around it.
 */
export function PersonName({ name, size = 'sm', fw = 500, layout = 'stacked', href, linkTitle, badge, avatar, notes }: PersonNameProps) {
  const stacked = layout === 'stacked'
  const primary = href
    ? <Anchor size={size} fw={fw} href={href} title={linkTitle ?? name.primary} truncate={stacked} miw={0} style={stacked ? undefined : { overflowWrap: 'anywhere' }}>
        <bdi>{name.primary}</bdi>
      </Anchor>
    : <Text size={size} fw={fw} c="var(--mantine-color-text)" truncate={stacked} miw={0} title={stacked ? name.primary : undefined} style={stacked ? undefined : { overflowWrap: 'anywhere' }}>
        <bdi>{name.primary}</bdi>
      </Text>
  const extraLines = (notes ?? []).filter((note): note is string => Boolean(note))

  const lines = stacked
    ? <Stack gap={0} miw={0} flex="1 1 auto">
        {badge ? <Group gap={6} wrap="nowrap" miw={0}>{primary}<span style={{ flexShrink: 0, display: 'inline-flex' }}>{badge}</span></Group> : primary}
        {name.secondary && <Text size={smaller[size]} c="dimmed" fw={400} truncate title={name.secondary}><bdi>{name.secondary}</bdi></Text>}
        {extraLines.map(note => <Text key={note} size={smaller[size]} c="dimmed" fw={400} truncate title={note}><bdi>{note}</bdi></Text>)}
      </Stack>
    : <Group gap={6} wrap="wrap" miw={0}>
        {primary}
        {name.secondary && <>
          <Text size={size} c="dimmed" aria-hidden="true">·</Text>
          <Text size={size} c="dimmed" style={{ overflowWrap: 'anywhere' }}><bdi>{name.secondary}</bdi></Text>
        </>}
        {extraLines.map(note => <Text key={note} size={size} c="dimmed" style={{ overflowWrap: 'anywhere' }}><bdi>{note}</bdi></Text>)}
        {badge}
      </Group>

  return avatar
    ? <Group gap="sm" wrap="nowrap" miw={0}>{avatar}{lines}</Group>
    : lines
}
