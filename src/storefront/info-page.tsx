import type { ReactNode } from 'react'
import { Paper, Stack, Text, Title } from '@mantine/core'

export interface InfoArticleSection {
  id?: string
  heading: string
  body: ReactNode
}

export interface InfoArticleLayoutProps {
  title: string
  titleLang?: string
  intro?: ReactNode
  introLang?: string
  /** Optional muted metadata line rendered under `intro` (e.g. store operator notice). */
  meta?: ReactNode
  /** Structured sections rendered with h2 headings and relaxed line height. */
  sections?: readonly InfoArticleSection[]
  /** Optional custom content (e.g. `<RichContent />`) rendered after `sections`. */
  children?: ReactNode
  /** Optional footer content (e.g. contact section and navigation links). */
  footer?: ReactNode
}

/** Shared long-form article layout used for About, Privacy, and store information pages. */
export function InfoArticleLayout({
  title,
  titleLang,
  intro,
  introLang,
  meta,
  sections,
  children,
  footer,
}: InfoArticleLayoutProps) {
  return (
    <Stack component="article" maw="68ch" mx="auto" py={{ base: 'xs', sm: 'lg' }} gap="xl">
      <Stack gap="sm">
        <Title order={1} lang={titleLang}>{title}</Title>
        {intro && <Text size="lg" lang={introLang}>{intro}</Text>}
        {meta}
      </Stack>

      {sections?.map((section, index) => (
        <Stack
          component="section"
          key={section.id ?? `${section.heading}-${index}`}
          aria-labelledby={section.id}
          gap="xs"
        >
          <Title id={section.id} order={2} size="h3">{section.heading}</Title>
          {typeof section.body === 'string' ? (
            <Text lh={1.7}>{section.body}</Text>
          ) : (
            section.body
          )}
        </Stack>
      ))}

      {children}
      {footer}
    </Stack>
  )
}

export interface FaqItem {
  id?: string
  question: string
  answer: ReactNode
}

export interface FaqGroup {
  title: string
  items: readonly FaqItem[]
}

export interface FaqAccordionProps {
  heading?: string
  groups: readonly FaqGroup[]
  lang?: string
}

/** Shared grouped `<details>` FAQ accordion used on Help Center pages. */
export function FaqAccordion({ heading, groups, lang }: FaqAccordionProps) {
  if (groups.length === 0) return null
  return (
    <Stack component="section" gap="md" lang={lang}>
      {heading && <Title order={2} size="h3">{heading}</Title>}
      {groups.map((group, groupIndex) => (
        <Stack key={`${group.title}-${groupIndex}`} gap="xs">
          <Text size="sm" fw={600} c="dimmed">{group.title}</Text>
          {group.items.map((item, itemIndex) => (
            <Paper component="details" key={item.id ?? `${item.question}-${itemIndex}`} withBorder radius="md" px="md">
              <Text component="summary" py="sm" fw={500} style={{ cursor: 'pointer' }}>
                {item.question}
              </Text>
              <Text pb="md" size="sm" c="dimmed" lh={1.7} maw="68ch" style={{ whiteSpace: 'pre-line' }}>
                {item.answer}
              </Text>
            </Paper>
          ))}
        </Stack>
      ))}
    </Stack>
  )
}
