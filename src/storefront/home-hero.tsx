'use client'

import { type ComponentType, type FormHTMLAttributes, type FunctionComponent } from 'react'
import { Badge, Box, Button, Group, List, Paper, Stack, Text, TextInput, ThemeIcon, Title } from '@mantine/core'
import { ArrowRight, BookOpen, Check, Search, Sparkles } from 'lucide-react'
import { DefaultStoreLink, type StoreLinkComponent, type StoreLinkProps } from '../primitives/link.js'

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
  eyebrow: string
  title: string
  highlight: string
  description: string
  bullets: readonly HomeHeroBullet[]
  bulletsHeading?: string
  primaryCta: string
  secondaryCta: string
  panelTitle: string
  searchLabel?: string
  searchPlaceholder: string
  searchButtonLabel: string
  searchFormAction?: string
  categoriesHeading: string
  allProductsChip: string
  categories: readonly HomeHeroCategory[]
}

export function HomeHero({
  LinkComponent,
  FormComponent,
  eyebrow,
  title,
  highlight,
  description,
  bullets,
  bulletsHeading = 'Store Highlights',
  primaryCta,
  secondaryCta,
  panelTitle,
  searchLabel,
  searchPlaceholder,
  searchButtonLabel,
  searchFormAction = '/products',
  categoriesHeading,
  allProductsChip,
  categories,
}: SharedHomeHeroProps) {
  const NavLink = (LinkComponent ?? DefaultStoreLink) as FunctionComponent<StoreLinkProps>
  const FormEl = FormComponent ?? 'form'
  const visibleCategories = categories.slice(0, 6)
  const highlights = (
    <List mt="xs" spacing="sm" size="sm" center icon={
      <ThemeIcon size={22} radius="xl" variant="light"><Check size={13} aria-hidden="true" /></ThemeIcon>
    }>
      {bullets.map((bullet, index) => (
        <List.Item key={`${bullet.strong}-${index}`}>
          <Text component="span" fw={600}>{bullet.strong}</Text>
          {' — '}
          <Text component="span" c="dimmed">{bullet.detail}</Text>
        </List.Item>
      ))}
    </List>
  )

  return (
    <Box component="section" aria-labelledby="home-hero-title" className="misebako-hero-wrapper" py={{ base: 'md', md: 'xl' }}>
      <div className="misebako-hero-inner">
        <Stack gap="md" align="flex-start" className="misebako-hero-heading">
          <Badge variant="light" radius="xl" size="md" leftSection={<Sparkles size={13} aria-hidden="true" />}>{eyebrow}</Badge>
          <Title id="home-hero-title" order={1} className="misebako-hero-title">
            <Text component="span" display="block" inherit>{title}</Text>
            <Text component="span" display="block" inherit className="misebako-hero-highlight">{highlight}</Text>
          </Title>
        </Stack>

        <Paper withBorder radius="md" p={{ base: 'md', md: 'lg' }} className="misebako-hero-panel">
          <Stack gap="md">
            <Title order={2} fz="sm" fw={600}>{panelTitle}</Title>
            <FormEl action={searchFormAction} role="search">
              <Group gap="xs" wrap="nowrap" align="stretch">
                <TextInput name="q" type="search" maxLength={120} flex={1} miw={0}
                  aria-label={searchLabel ?? panelTitle} placeholder={searchPlaceholder}
                  leftSection={<Search size={15} aria-hidden="true" />}
                />
                <Button type="submit" variant="light" px="md" style={{ flexShrink: 0 }}>{searchButtonLabel}</Button>
              </Group>
            </FormEl>
            {visibleCategories.length > 0 && (
              <Stack gap="xs">
                <Title order={3} fz="xs" c="dimmed" fw={500}>{categoriesHeading}</Title>
                <Group gap="xs" wrap="wrap">
                  <Button component={NavLink} href="/products" size="xs" variant="default" radius="xl">{allProductsChip}</Button>
                  {visibleCategories.map(category => (
                    <Button key={category.slug} component={NavLink} href={`/products?category=${encodeURIComponent(category.slug)}`}
                      size="xs" variant="default" radius="xl">{category.name}</Button>
                  ))}
                </Group>
              </Stack>
            )}
          </Stack>
        </Paper>

        <Stack gap="md" align="flex-start" className="misebako-hero-copy">
          <Text size="md" c="dimmed" maw={560} lh={1.6}>{description}</Text>
          {bullets.length > 0 && <>
            <div className="misebako-hero-highlights-wide">{highlights}</div>
            <details className="misebako-hero-disclosure">
              <summary>{bulletsHeading}</summary>
              {highlights}
            </details>
          </>}
          <Group mt={{ base: 0, md: 'md' }} gap="sm" wrap="wrap">
            <Button component={NavLink} href="/products" size="md" radius="xl" rightSection={<ArrowRight size={16} aria-hidden="true" />}>{primaryCta}</Button>
            <Button component={NavLink} href="/help" size="md" radius="xl" variant="default" leftSection={<BookOpen size={16} aria-hidden="true" />}>{secondaryCta}</Button>
          </Group>
        </Stack>
      </div>
    </Box>
  )
}
