'use client'

import { type ComponentType, type FormHTMLAttributes, type FunctionComponent } from 'react'
import { Badge, Box, Button, Group, List, Paper, Stack, Text, TextInput, ThemeIcon, Title } from '@mantine/core'
import type { HeroLocaleConfig } from '@misebako/sdk/schemas'
import { ArrowRight, BookOpen, Check, Search, Sparkles } from 'lucide-react'
import { DefaultStoreLink, type StoreLinkComponent, type StoreLinkProps } from '../primitives/link.js'
import { useOptionalMisebakoMessages } from '../primitives/messages.js'

export interface HomeHeroBullet {
  strong: string
  detail: string
}

export interface HomeHeroCategory {
  slug: string
  name: string
}

export interface SharedHomeHeroProps {
  LinkComponent?: StoreLinkComponent
  FormComponent?: ComponentType<FormHTMLAttributes<HTMLFormElement> & { action: string }>
  /** Per-store localized hero overrides (e.g. storefront or reseller settings). */
  override?: HeroLocaleConfig | null
  /** Store name rendered on the first heading line; falls back to localized default when omitted or blank. */
  title?: string
  /** Optional store subtitle used as description fallback unless it duplicates the eyebrow badge. */
  subtitle?: string
  /** Explicit overrides for individual slots; default to `MisebakoMessagesProvider.homeHero` when omitted. */
  eyebrow?: string
  highlight?: string
  description?: string
  bullets?: readonly HomeHeroBullet[]
  bulletsHeading?: string
  primaryCta?: string
  secondaryCta?: string
  panelTitle?: string
  searchLabel?: string
  searchPlaceholder?: string
  searchButtonLabel?: string
  searchFormAction?: string
  categoriesHeading?: string
  allProductsChip?: string
  categories?: readonly HomeHeroCategory[]
}

export function HomeHero({
  LinkComponent,
  FormComponent,
  override,
  title,
  subtitle,
  eyebrow,
  highlight,
  description,
  bullets,
  bulletsHeading,
  primaryCta,
  secondaryCta,
  panelTitle,
  searchLabel,
  searchPlaceholder,
  searchButtonLabel,
  searchFormAction = '/products',
  categoriesHeading,
  allProductsChip,
  categories = [],
}: SharedHomeHeroProps) {
  const shared = useOptionalMisebakoMessages()?.homeHero
  const NavLink = (LinkComponent ?? DefaultStoreLink) as FunctionComponent<StoreLinkProps>
  const FormEl = FormComponent ?? 'form'

  const resolvedEyebrow = eyebrow || override?.eyebrow || shared?.eyebrow || 'Digital Goods Store'
  const resolvedTitle = title || shared?.fallbackTitle || 'Shop Digital Goods'
  const resolvedHighlight = highlight || override?.highlight || shared?.highlight || 'Delivered Straight to You'
  const distinctSubtitle = subtitle && subtitle.trim().toLowerCase() !== resolvedEyebrow.trim().toLowerCase() ? subtitle : ''
  const resolvedDescription = description || override?.description || distinctSubtitle || shared?.description
    || 'Shop digital goods with effortless checkout and clear delivery from start to finish.'
  const resolvedBullets = bullets ?? override?.bullets ?? shared?.bullets ?? []
  const resolvedBulletsHeading = bulletsHeading ?? shared?.bulletsHeading ?? 'Highlights'
  const resolvedPrimaryCta = primaryCta ?? shared?.primaryCta ?? 'Browse Products'
  const resolvedSecondaryCta = secondaryCta ?? shared?.secondaryCta ?? 'Help'
  const resolvedPanelTitle = panelTitle ?? shared?.panelTitle ?? 'Find a Product'
  const resolvedSearchPlaceholder = searchPlaceholder ?? shared?.searchPlaceholder ?? 'Search products'
  const resolvedSearchButtonLabel = searchButtonLabel ?? shared?.searchAction ?? 'Search'
  const resolvedCategoriesHeading = categoriesHeading ?? shared?.categoriesHeading ?? 'Categories'
  const resolvedAllProductsChip = allProductsChip ?? shared?.allProductsChip ?? 'All'

  const visibleCategories = categories.slice(0, 6)
  const highlights = (
    <List mt="xs" spacing="sm" size="sm" center icon={
      <ThemeIcon size={22} radius="xl" variant="light"><Check size={13} aria-hidden="true" /></ThemeIcon>
    }>
      {resolvedBullets.map((bullet, index) => (
        <List.Item key={`${bullet.strong}-${index}`}>
          <Text component="span" fw={600}>{bullet.strong}</Text>
          {' — '}
          <Text component="span" c="dimmed">{bullet.detail}</Text>
        </List.Item>
      ))}
    </List>
  )

  return (
    <Box component="section" aria-labelledby="home-hero-title" className="misebako-hero-wrapper">
      <div className="misebako-hero-inner">
        <Stack gap="md" align="flex-start" className="misebako-hero-heading">
          <Badge variant="light" radius="xl" size="md" leftSection={<Sparkles size={13} aria-hidden="true" />}>{resolvedEyebrow}</Badge>
          <Title id="home-hero-title" order={1} className="misebako-hero-title">
            <Text component="span" display="block" inherit>{resolvedTitle}</Text>
            <Text component="span" display="block" inherit className="misebako-hero-highlight">{resolvedHighlight}</Text>
          </Title>
        </Stack>

        <Paper withBorder radius="md" p={{ base: 'md', md: 'lg' }} className="misebako-hero-panel">
          <Stack gap="md">
            <Title order={2} fz="sm" fw={600}>{resolvedPanelTitle}</Title>
            <FormEl action={searchFormAction} role="search">
              <Group gap="xs" wrap="nowrap" align="stretch">
                <TextInput name="q" type="search" maxLength={120} flex={1} miw={0}
                  aria-label={searchLabel ?? resolvedPanelTitle} placeholder={resolvedSearchPlaceholder}
                  leftSection={<Search size={15} aria-hidden="true" />}
                />
                <Button type="submit" variant="light" px="md" style={{ flexShrink: 0 }}>{resolvedSearchButtonLabel}</Button>
              </Group>
            </FormEl>
            {visibleCategories.length > 0 && (
              <Stack gap="xs">
                <Title order={3} fz="xs" c="dimmed" fw={500}>{resolvedCategoriesHeading}</Title>
                <Group gap="xs" wrap="wrap">
                  <Button component={NavLink} href="/products" size="xs" variant="default">{resolvedAllProductsChip}</Button>
                  {visibleCategories.map(category => (
                    <Button key={category.slug} component={NavLink} href={`/products?category=${encodeURIComponent(category.slug)}`}
                      size="xs" variant="default">{category.name}</Button>
                  ))}
                </Group>
              </Stack>
            )}
          </Stack>
        </Paper>

        <Stack gap="md" align="flex-start" className="misebako-hero-copy">
          <Text size="md" c="dimmed" maw={560} lh={1.6}>{resolvedDescription}</Text>
          {resolvedBullets.length > 0 && <>
            <div className="misebako-hero-highlights-wide">{highlights}</div>
            <details className="misebako-hero-disclosure">
              <summary>{resolvedBulletsHeading}</summary>
              {highlights}
            </details>
          </>}
          <Group mt={{ base: 0, md: 'md' }} gap="sm" wrap="wrap">
            <Button component={NavLink} href="/products" rightSection={<ArrowRight size={16} aria-hidden="true" />}>{resolvedPrimaryCta}</Button>
            <Button component={NavLink} href="/help" variant="default" leftSection={<BookOpen size={16} aria-hidden="true" />}>{resolvedSecondaryCta}</Button>
          </Group>
        </Stack>
      </div>
    </Box>
  )
}
