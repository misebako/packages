import type { ReactNode } from 'react'
import {
  Badge,
  Box,
  Button,
  Card,
  CardSection,
  CloseButton,
  EmptyState,
  EmptyStateActions,
  Flex,
  Grid,
  GridCol,
  Group,
  NavLink,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { ArrowRight, LayoutGrid, Search, Star } from 'lucide-react'
import type { StoreLinkComponent } from '../primitives/link.js'
import { StatusBadge, type StatusTone } from '../primitives/status-badge.js'
import { ProductCover, type ProductGalleryImage } from './product-gallery.js'

/*
 * Storefront catalog building blocks shared by Misebako and Noren.
 * No hooks, no 'use client' and no dot-style compound parts (`Card.Section`), so server components can render
 * them too. Pass the framework link as `LinkComponent` (it falls back to a plain anchor).
 */

// Typed as 'a' so Mantine's polymorphic props accept `href`; the link component renders an anchor too.
const linkOrAnchor = (LinkComponent?: StoreLinkComponent) => (LinkComponent ?? 'a') as 'a'

export type StockBadgeTone = 'available' | 'unavailable' | 'stale'

export interface StockBadgeProps {
  /** `available` reads as success, `unavailable` as neutral (sold out, backorder) and `stale` as a warning (price expired). */
  tone?: StockBadgeTone
  children: ReactNode
}

const stockStatusTone: Record<StockBadgeTone, StatusTone> = { available: 'success', unavailable: 'neutral', stale: 'warning' }

/** Stock state as a `StatusBadge`, so it shares the tone colors, dot and casing of every other status. */
export function StockBadge({ tone = 'available', children }: StockBadgeProps) {
  return <StatusBadge tone={stockStatusTone[tone]}>{children}</StatusBadge>
}

export interface ProductCardGridProps {
  /** Three columns from `lg` instead of `md`, for grids that sit beside the category sidebar. */
  compact?: boolean
  children: ReactNode
}

export function ProductCardGrid({ compact = false, children }: ProductCardGridProps) {
  return <SimpleGrid cols={{ base: 1, xs: 2, [compact ? 'lg' : 'md']: 3 }} spacing="lg">{children}</SimpleGrid>
}

export interface ProductCardPriceProps {
  children: ReactNode
  /** Secondary line, such as the base-currency amount. The line is always reserved so prices align across cards. */
  reference?: string | null
}

export function ProductCardPrice({ children, reference }: ProductCardPriceProps) {
  return (
    <Stack gap={4} className="misebako-product-card-price">
      {children}
      <Text size="xs" c="dimmed" truncate title={reference ?? undefined} aria-hidden={reference ? undefined : true}>
        {reference ?? ' '}
      </Text>
    </Stack>
  )
}

export interface ProductCardProps {
  LinkComponent?: StoreLinkComponent
  href: string
  title: string
  titleLang?: string
  /** Option name, shown when it differs from the product name. */
  subtitle?: string | null
  description?: string | null
  descriptionLang?: string
  image?: ProductGalleryImage
  /** Mark above-the-fold cards as priority for eager loading and high fetchPriority. */
  priority?: boolean
  /** Usually a `StockBadge`, overlaid on the cover. */
  stock?: ReactNode
  /** Usually a `ProductCardPrice`, pinned to the bottom of the card. */
  price: ReactNode
  headingOrder?: 2 | 3
}

export function ProductCard({
  LinkComponent,
  href,
  title,
  titleLang,
  subtitle,
  description,
  descriptionLang,
  image,
  priority = false,
  stock,
  price,
  headingOrder = 2,
}: ProductCardProps) {
  return (
    <Box component="article" miw={0}>
      <Card
        component={linkOrAnchor(LinkComponent)}
        href={href}
        aria-label={title}
        className="catalog-card misebako-product-card"
        withBorder
        radius="md"
        h="100%"
        p="md"
      >
        <CardSection className="misebako-product-card-cover">
          <ProductCover image={image} priority={priority} />
          {stock && <span className="misebako-product-card-stock">{stock}</span>}
        </CardSection>
        <Stack gap="xs" pt="md" flex={1}>
          <Group align="flex-start" justify="space-between" gap="xs" wrap="nowrap">
            <Title order={headingOrder} size="h4" lang={titleLang}>{title}</Title>
            <ArrowRight className="misebako-product-card-arrow" size={16} aria-hidden />
          </Group>
          {subtitle && subtitle.trim().toLowerCase() !== title.trim().toLowerCase() && <Text size="sm">{subtitle}</Text>}
          {description && <Text size="sm" c="dimmed" lineClamp={2} lang={descriptionLang}>{description}</Text>}
          {price}
        </Stack>
      </Card>
    </Box>
  )
}

export interface EmptyStatePanelProps {
  icon: ReactNode
  title: ReactNode
  description?: ReactNode
  /** Buttons rendered in `EmptyState.Actions`. */
  actions?: ReactNode
  withIndicatorBackground?: boolean
}

/** Bordered empty state used for empty catalogs, carts and order lists. */
export function EmptyStatePanel({ icon, title, description, actions, withIndicatorBackground }: EmptyStatePanelProps) {
  return (
    <Paper withBorder radius="md" p="xl">
      <EmptyState icon={icon} title={title} description={description || undefined} withIndicatorBackground={withIndicatorBackground}>
        {actions && <EmptyStateActions>{actions}</EmptyStateActions>}
      </EmptyState>
    </Paper>
  )
}

export interface FeaturedSectionProps {
  LinkComponent?: StoreLinkComponent
  id: string
  title: string
  viewAllHref: string
  viewAllLabel: string
  children: ReactNode
}

/** Home page section with a heading and a "View All" link, such as featured products. */
export function FeaturedSection({ LinkComponent, id, title, viewAllHref, viewAllLabel, children }: FeaturedSectionProps) {
  return (
    <Stack component="section" aria-labelledby={id} gap="lg">
      <Group justify="space-between" align="center">
        <Title order={2} id={id}>{title}</Title>
        <Button component={linkOrAnchor(LinkComponent)} href={viewAllHref} variant="subtle" rightSection={<ArrowRight size={16} aria-hidden="true" />}>
          {viewAllLabel}
        </Button>
      </Group>
      {children}
    </Stack>
  )
}

export interface CategoryLinkItem {
  key: string
  label: string
  href: string
  active: boolean
  onClick?: () => void
}

export interface CategorySidebarProps {
  LinkComponent?: StoreLinkComponent
  title: string
  links: readonly CategoryLinkItem[]
  /** Extra props for every link, such as `{ scroll: false }` for Next.js links. */
  linkProps?: Record<string, unknown>
}

/** Sticky category list: a scrolling row on phones, a column beside the grid from `sm`. */
export function CategorySidebar({ LinkComponent, title, links, linkProps }: CategorySidebarProps) {
  return (
    <Paper component="aside" withBorder radius="md" p="sm" aria-labelledby="category-title" pos={{ sm: 'sticky' }} top="var(--mantine-spacing-lg)">
      <Group gap="xs" px="xs" pb="xs" wrap="nowrap">
        <LayoutGrid size={16} aria-hidden />
        <Text id="category-title" size="sm" fw={600}>{title}</Text>
      </Group>
      <Flex component="nav" aria-label={title} gap={4} direction={{ base: 'row', sm: 'column' }} className="misebako-category-nav" mah={{ sm: '75dvh' }}>
        {links.map(link => (
          <NavLink
            key={link.key}
            component={linkOrAnchor(LinkComponent)}
            href={link.href}
            {...linkProps}
            label={link.label}
            active={link.active}
            aria-current={link.active ? 'page' : undefined}
            w={{ base: 'max-content', sm: '100%' }}
            bdrs="sm"
            className="misebako-category-link"
            onClick={link.onClick}
          />
        ))}
      </Flex>
    </Paper>
  )
}

export interface CatalogLayoutProps {
  /** Usually a `CategorySidebar`; the grid takes the full width without one. */
  sidebar?: ReactNode
  children: ReactNode
}

export function CatalogLayout({ sidebar, children }: CatalogLayoutProps) {
  return (
    <Grid gap={{ base: 'lg', sm: 'xl' }}>
      {sidebar && <GridCol span={{ base: 12, sm: 3 }}>{sidebar}</GridCol>}
      <GridCol span={{ base: 12, sm: sidebar ? 9 : 12 }}>
        <Stack component="section" aria-labelledby="products-title" gap="lg">{children}</Stack>
      </GridCol>
    </Grid>
  )
}

export interface CatalogHeaderProps {
  title: string
  /** Result count, announced politely when it changes. */
  resultText: string
  /** Filters and sort controls shown next to the title. */
  controls?: ReactNode
  /** The search form, usually wrapping a `CatalogSearchInput`. Give it the `misebako-catalog-search` class. */
  search: ReactNode
}

export function CatalogHeader({ title, resultText, controls, search }: CatalogHeaderProps) {
  return (
    <header className="misebako-catalog-header">
      <Stack gap={4} miw={0}>
        <Title order={1} id="products-title">{title}</Title>
        <Text size="sm" c="dimmed" role="status">{resultText}</Text>
      </Stack>
      {controls && <Group gap="sm" align="center" wrap="wrap">{controls}</Group>}
      {search}
    </header>
  )
}

export interface CatalogSearchInputProps {
  value: string
  onChange: (value: string) => void
  label: string
  placeholder: string
  clearLabel: string
  name?: string
}

export function CatalogSearchInput({ value, onChange, label, placeholder, clearLabel, name = 'q' }: CatalogSearchInputProps) {
  return (
    <TextInput
      type="search"
      name={name}
      aria-label={label}
      placeholder={placeholder}
      maxLength={120}
      value={value}
      leftSection={<Search size={16} aria-hidden="true" />}
      rightSection={value ? <CloseButton aria-label={clearLabel} onClick={() => onChange('')} /> : null}
      onChange={event => onChange(event.currentTarget.value)}
    />
  )
}

export interface HelpArticleCardItem {
  slug: string
  locale?: string | null
  title: string
  summary?: string | null
  updatedAt: string
  featuredRank: number | null
  category?: { name: string } | null
}

export interface HelpArticleCardsProps {
  LinkComponent?: StoreLinkComponent
  articles: readonly HelpArticleCardItem[]
  locale: string
  labels: { featuredBadge: string; readMore: string }
  /** Home page layout: three columns and no featured badge. */
  home?: boolean
  headingOrder?: 2 | 3
  basePath?: string
}

export function HelpArticleCards({
  LinkComponent,
  articles,
  locale,
  labels,
  home = false,
  headingOrder = 3,
  basePath = '/help',
}: HelpArticleCardsProps) {
  if (!articles.length) return null
  const dateFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
  return (
    <SimpleGrid cols={{ base: 1, sm: 2, md: home ? 3 : 2 }} spacing="md">
      {articles.map(article => {
        const featured = article.featuredRank !== null && !home
        return (
          <Card
            key={article.slug}
            component={linkOrAnchor(LinkComponent)}
            href={`${basePath}/${encodeURIComponent(article.slug)}`}
            lang={article.locale ?? undefined}
            withBorder
            radius="md"
            p="lg"
            className="catalog-card"
          >
            <Stack gap="xs" h="100%" justify="space-between">
              <Stack gap="xs">
                {(article.category || featured) && (
                  <Group gap="xs" justify="space-between" wrap="nowrap">
                    {article.category ? <Badge size="sm" variant="light" color="info">{article.category.name}</Badge> : <span />}
                    {featured && (
                      <Badge size="xs" variant="outline" color="info" leftSection={<Star size={12} aria-hidden />}>{labels.featuredBadge}</Badge>
                    )}
                  </Group>
                )}
                <Title order={headingOrder} size="h5" lineClamp={2}>{article.title}</Title>
                {article.summary && <Text size="sm" c="dimmed" lineClamp={3} lh={1.6}>{article.summary}</Text>}
              </Stack>
              <Group justify="space-between" align="center" mt="xs" pt="xs" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
                <Text size="xs" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  <time dateTime={article.updatedAt}>{dateFmt.format(new Date(article.updatedAt))}</time>
                </Text>
                <Group gap={4} c="var(--mantine-primary-color-text)">
                  <Text size="xs" fw={600}>{labels.readMore}</Text>
                  <ArrowRight size={13} aria-hidden />
                </Group>
              </Group>
            </Stack>
          </Card>
        )
      })}
    </SimpleGrid>
  )
}
