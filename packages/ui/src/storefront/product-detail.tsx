import type { ReactNode } from 'react'
import { Anchor, Box, Breadcrumbs, Button, Grid, GridCol, Group, Paper, Stack, Text, Title } from '@mantine/core'
import type { RichText } from '@misebako/sdk/rich-text'
import type { StoreLinkComponent } from '../primitives/link.js'
import { RichContent } from '../primitives/rich-text.js'

const linkOrAnchor = (LinkComponent?: StoreLinkComponent) => (LinkComponent ?? 'a') as 'a'

export interface VariantOptionItem {
  key: string
  label: string
  href: string
  active: boolean
  /** Dimmed when unavailable and not active. */
  unavailable?: boolean
}

export interface VariantSelectorProps {
  LinkComponent?: StoreLinkComponent
  label: string
  items: readonly VariantOptionItem[]
  /** Value for `aria-current` on the active option ('true' for variant options, 'page' for purchase modes). */
  ariaCurrent?: 'true' | 'page'
  /** Extra props forwarded to each link button, such as `{ scroll: false }` for Next.js links. */
  linkProps?: Record<string, unknown>
}

/** Shared horizontal option / purchase-mode selector rendered on product detail pages. */
export function VariantSelector({
  LinkComponent,
  label,
  items,
  ariaCurrent = 'true',
  linkProps,
}: VariantSelectorProps) {
  if (items.length <= 1) return null
  return (
    <Stack gap={6}>
      <Text fw={500} size="sm">{label}</Text>
      <Group component="nav" aria-label={label} gap="xs" wrap="wrap">
        {items.map(item => (
          <Button
            key={item.key}
            component={linkOrAnchor(LinkComponent)}
            href={item.href}
            {...linkProps}
            variant={item.active ? 'light' : 'default'}
            aria-current={item.active ? ariaCurrent : undefined}
            style={item.unavailable && !item.active ? { opacity: 0.65 } : undefined}
          >
            {item.label}
          </Button>
        ))}
      </Group>
    </Stack>
  )
}

export interface ProductBreadcrumbItem {
  label: string
  href?: string
}

export interface ProductDetailLayoutProps {
  LinkComponent?: StoreLinkComponent
  breadcrumbs: readonly ProductBreadcrumbItem[]
  /** Optional banner rendered between the breadcrumbs and the main grid (e.g. stale price notice). */
  notice?: ReactNode
  /** Left 5-column slot (typically `ProductGallery`). */
  gallery: ReactNode
  /** Optional stock badge rendered above the product title. */
  stockBadge?: ReactNode
  title: string
  titleLang?: string
  description?: string | null
  descriptionLang?: string
  /** Optional variant and purchase-mode selectors (typically `VariantSelector` rows). */
  selectors?: ReactNode
  /** Content rendered inside the `.misebako-buy-panel` Paper, stacked with a `md` gap (group price and note yourself to keep them tight). */
  buyPanel: ReactNode
  /** Optional content rendered below the grid and above the details section (e.g. missing FX rate note). */
  afterGrid?: ReactNode
  /** Optional rich-text product details section rendered below the grid. */
  details?: {
    heading: string
    content: RichText
    locale?: string | null
  } | null
  /** Optional streamed slot overriding `details` (e.g. a React `<Suspense>` Server Component boundary). */
  detailsSlot?: ReactNode
}

export interface ProductDetailsCardProps {
  heading: string
  content: RichText
  locale?: string | null
}

/** Rich-text product details section rendered below the PDP grid. */
export function ProductDetailsCard({ heading, content, locale }: ProductDetailsCardProps) {
  return (
    <Paper component="section" withBorder radius="md" p={{ base: 'md', sm: 'lg' }} aria-labelledby="product-details">
      <Title id="product-details" order={2} size="h3" mb="md">{heading}</Title>
      <Box maw="78ch">
        <RichContent value={content} lang={locale ?? undefined} />
      </Box>
    </Paper>
  )
}

/** Shared product detail shell: breadcrumbs, 5/7 gallery + sticky buy column, and rich-text details card. */
export function ProductDetailLayout({
  LinkComponent,
  breadcrumbs,
  notice,
  gallery,
  stockBadge,
  title,
  titleLang,
  description,
  descriptionLang,
  selectors,
  buyPanel,
  afterGrid,
  details,
  detailsSlot,
}: ProductDetailLayoutProps) {
  const LinkComp = linkOrAnchor(LinkComponent)
  return (
    <Stack gap="lg">
      <Breadcrumbs>
        {breadcrumbs.map((crumb, index) => {
          const isLast = index === breadcrumbs.length - 1
          if (!crumb.href || isLast) {
            return (
              <Text key={`${crumb.label}-${index}`} component="span" fz="inherit" c="dimmed" aria-current={isLast ? 'page' : undefined} lineClamp={1}>
                {crumb.label}
              </Text>
            )
          }
          return (
            <Anchor key={`${crumb.href}-${index}`} component={LinkComp} href={crumb.href} className="misebako-touch-link">
              {crumb.label}
            </Anchor>
          )
        })}
      </Breadcrumbs>

      {notice}

      <Grid gap={{ base: 'lg', md: 'xl' }}>
        <GridCol span={{ base: 12, sm: 5 }}>
          {gallery}
        </GridCol>
        <GridCol span={{ base: 12, sm: 7 }}>
          <Stack gap="lg" pos={{ sm: 'sticky' }} top="var(--mantine-spacing-lg)">
            <Stack gap="xs" align="start">
              {stockBadge}
              <Title order={1} lang={titleLang}>{title}</Title>
            </Stack>

            {description && (
              <Text c="dimmed" style={{ whiteSpace: 'pre-line' }} lang={descriptionLang}>
                {description}
              </Text>
            )}

            {selectors}

            <Paper withBorder radius="md" p={{ base: 'md', sm: 'lg' }} className="misebako-buy-panel">
              <Stack gap="md">{buyPanel}</Stack>
            </Paper>
          </Stack>
        </GridCol>
      </Grid>

      {afterGrid}

      {detailsSlot ?? (details && (
        <ProductDetailsCard heading={details.heading} content={details.content} locale={details.locale} />
      ))}
    </Stack>
  )
}
