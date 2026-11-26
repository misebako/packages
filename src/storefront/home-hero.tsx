'use client'

import { createElement, type ComponentType, type FormHTMLAttributes } from 'react'
import {
  Badge,
  Box,
  Button,
  Grid,
  Group,
  List,
  Paper,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
} from '@mantine/core'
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
  primaryCta: string
  secondaryCta: string
  panelTitle: string
  searchPlaceholder: string
  searchButtonLabel: string
  searchFormAction?: string
  categoriesHeading: string
  allProductsChip: string
  categories: readonly HomeHeroCategory[]
}

/** Shared two-column storefront hero shared identically across Misebako and Noren stores. */
export function HomeHero({
  LinkComponent,
  FormComponent,
  eyebrow,
  title,
  highlight,
  description,
  bullets,
  primaryCta,
  secondaryCta,
  panelTitle,
  searchPlaceholder,
  searchButtonLabel,
  searchFormAction = '/products',
  categoriesHeading,
  allProductsChip,
  categories,
}: SharedHomeHeroProps) {
  const NavLink = ({ href, ...rest }: StoreLinkProps) => createElement(LinkComponent ?? DefaultStoreLink, { href, ...rest })
  const FormEl = FormComponent ?? 'form'
  const visibleCategories = categories.slice(0, 6)

  return (
    <Box component="section" aria-labelledby="home-hero-title" className="misebako-hero-wrapper" py={{ base: 'md', md: 'xl' }}>
      <Grid className="misebako-hero-inner" gap={{ base: 'xl', md: 40 }} align="center">
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Stack gap="md" align="flex-start">
            <Badge
              variant="light"
              radius="xl"
              size="md"
              leftSection={<Sparkles size={13} aria-hidden="true" />}
            >
              {eyebrow}
            </Badge>

            <Title id="home-hero-title" order={1} className="misebako-hero-title">
              <Text component="span" display="block" inherit>
                {title}
              </Text>
              <Text
                component="span"
                display="block"
                variant="gradient"
                gradient={{ from: 'blue', to: 'cyan', deg: 120 }}
                inherit
              >
                {highlight}
              </Text>
            </Title>

            <Text size="md" c="dimmed" maw={560} lh={1.6}>
              {description}
            </Text>

            <List
              mt="xs"
              spacing="sm"
              size="sm"
              center
              icon={
                <ThemeIcon size={22} radius="xl" variant="light">
                  <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                </ThemeIcon>
              }
            >
              {bullets.map((bullet, idx) => (
                <List.Item key={`${bullet.strong}-${idx}`}>
                  <Text component="span" fw={600}>{bullet.strong}</Text>
                  {' — '}
                  <Text component="span" c="dimmed">{bullet.detail}</Text>
                </List.Item>
              ))}
            </List>

            <Group mt="md" gap="sm" wrap="wrap">
              <Button
                component={NavLink}
                href="/products"
                size="md"
                radius="xl"
                rightSection={<ArrowRight size={16} aria-hidden="true" />}
              >
                {primaryCta}
              </Button>
              <Button
                component={NavLink}
                href="/help"
                size="md"
                radius="xl"
                variant="default"
                leftSection={<BookOpen size={16} aria-hidden="true" />}
              >
                {secondaryCta}
              </Button>
            </Group>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 5 }}>
          <Paper withBorder radius="md" p="lg" className="misebako-hero-panel">
            <Stack gap="md">
              <Text fw={600} size="sm">{panelTitle}</Text>

              <FormEl action={searchFormAction} role="search">
                <Group gap="xs" wrap="nowrap" align="stretch">
                  <TextInput
                    name="q"
                    type="search"
                    maxLength={120}
                    flex={1}
                    miw={0}
                    aria-label={searchPlaceholder}
                    placeholder={searchPlaceholder}
                    leftSection={<Search size={15} aria-hidden="true" />}
                  />
                  <Button type="submit" variant="light" px="md">
                    {searchButtonLabel}
                  </Button>
                </Group>
              </FormEl>

              {visibleCategories.length > 0 && (
                <Stack gap="xs">
                  <Text size="xs" c="dimmed" fw={500}>{categoriesHeading}</Text>
                  <Group gap={6} wrap="wrap">
                    <Button component={NavLink} href="/products" size="compact-xs" variant="default" radius="xl">
                      {allProductsChip}
                    </Button>
                    {visibleCategories.map(cat => (
                      <Button
                        key={cat.slug}
                        component={NavLink}
                        href={`/products?category=${encodeURIComponent(cat.slug)}`}
                        size="compact-xs"
                        variant="light"
                        radius="xl"
                      >
                        {cat.name}
                      </Button>
                    ))}
                  </Group>
                </Stack>
              )}
            </Stack>
          </Paper>
        </Grid.Col>
      </Grid>
    </Box>
  )
}
