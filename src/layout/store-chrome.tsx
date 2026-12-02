import type { ReactNode } from 'react'
import { Anchor, Button, Container, Divider, Grid, GridCol, Group, Paper, Stack, Text } from '@mantine/core'
import type { StoreLinkComponent } from '../primitives/link.js'

/*
 * Storefront page chrome shared by Misebako and Noren: skip link, notice banner, header bar and footer.
 * No hooks, so server components can render them; pass the framework link as `LinkComponent`.
 */

const linkOrAnchor = (LinkComponent?: StoreLinkComponent) => (LinkComponent ?? 'a') as 'a'

/** `aria-current` for a top-level nav link: `page` on the page itself, `location` on its sub-pages. */
export function navCurrent(pathname: string, href: string, sectionPrefixes: readonly string[] = ['/products', '/help']): 'page' | 'location' | undefined {
  if (pathname === href) return 'page'
  return sectionPrefixes.includes(href) && pathname.startsWith(`${href}/`) ? 'location' : undefined
}

export function SkipLink({ href = '#main-content', children }: { href?: string; children: ReactNode }) {
  return <Button component="a" href={href} className="skip-link">{children}</Button>
}

export interface StoreNoticeProps {
  /** Accessible name, such as "Notice". */
  label: string
  lang?: string
  children: ReactNode
}

/** Store-wide announcement above the header. */
export function StoreNotice({ label, lang, children }: StoreNoticeProps) {
  return (
    <Paper component="aside" role="note" aria-label={label} radius={0} bg="var(--mantine-primary-color-light)">
      <Container size="lg" py="xs">
        <Text size="sm" lang={lang} style={{ whiteSpace: 'pre-line' }}>{children}</Text>
      </Container>
    </Paper>
  )
}

export interface StoreHeaderLink {
  href: string
  label: string
  current?: 'page' | 'location'
}

export interface StoreHeaderProps {
  LinkComponent?: StoreLinkComponent
  /** Store name, linking home. */
  title: string
  navLabel: string
  links: readonly StoreHeaderLink[]
  /** Right-hand controls: appearance, region, cart and account. Group them in `Group gap="xs" wrap="nowrap"`. */
  tools: ReactNode
}

/** Store name, main navigation and tools; the navigation wraps onto its own row on phones. */
export function StoreHeader({ LinkComponent, title, navLabel, links, tools }: StoreHeaderProps) {
  const Link = linkOrAnchor(LinkComponent)
  return (
    <header>
      <Container size="lg" py="xs">
        <Grid align="center" gap="xs">
          <GridCol span="auto" miw={0}>
            <Anchor component={Link} href="/" c="inherit" underline="never" fw={700} size="lg" w="fit-content" maw="100%" display="block" truncate title={title} className="misebako-brand-link">
              {title}
            </Anchor>
          </GridCol>
          <GridCol span={{ base: 12, sm: 'content' }} order={{ base: 3, sm: 2 }}>
            <Group component="nav" aria-label={navLabel} className="store-nav-links" gap="xs">
              {links.map(({ href, label, current }) => (
                <Button key={href} component={Link} href={href} variant={current ? 'light' : 'subtle'} color="gray" px={{ base: 8, sm: 'sm' }} aria-current={current}>
                  {label}
                </Button>
              ))}
            </Group>
          </GridCol>
          <GridCol span="content" order={{ base: 2, sm: 3 }}>
            <Group justify="end" gap="xs" wrap="nowrap">{tools}</Group>
          </GridCol>
        </Grid>
      </Container>
      <Divider />
    </header>
  )
}

export interface StoreFooterLink {
  href: string
  label: string
  /** Off-site links (social profiles) render as plain anchors with `rel="external noreferrer"`. */
  external?: boolean
}

export interface StoreFooterGroup {
  title: string
  links: readonly StoreFooterLink[]
}

export interface StoreFooterProps {
  LinkComponent?: StoreLinkComponent
  title: string
  description?: string | null
  /** Support address, shown as a mailto link. */
  supportEmail?: { href: string; label: string } | null
  groups: readonly StoreFooterGroup[]
}

export function StoreFooter({ LinkComponent, title, description, supportEmail, groups }: StoreFooterProps) {
  const Link = linkOrAnchor(LinkComponent)
  return (
    <footer>
      <Divider />
      <Container size="lg" py="xl">
        <Grid gap="lg">
          <GridCol span={{ base: 12, sm: 4, md: 5 }}>
            <Stack align="start" gap={2}>
              <Text fw={700} size="lg">{title}</Text>
              {description && <Text size="sm" c="dimmed">{description}</Text>}
              {supportEmail && <Anchor href={supportEmail.href} c="dimmed" size="sm" mt={4} className="misebako-touch-link">{supportEmail.label}</Anchor>}
            </Stack>
          </GridCol>
          {groups.map(group => (
            <GridCol key={group.title} span={{ base: 6, xs: 4, sm: 'auto' }}>
              <Stack component="nav" aria-label={group.title} align="start" gap={6}>
                <Text fw={600} size="sm" mb={2}>{group.title}</Text>
                {group.links.map(link => link.external
                  ? <Anchor key={link.href} href={link.href} rel="external noreferrer" c="dimmed" size="sm" className="misebako-touch-link">{link.label}</Anchor>
                  : <Anchor key={link.href} component={Link} href={link.href} c="dimmed" size="sm" className="misebako-touch-link">{link.label}</Anchor>)}
              </Stack>
            </GridCol>
          ))}
        </Grid>
      </Container>
    </footer>
  )
}
