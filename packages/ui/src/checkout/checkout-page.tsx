'use client'

import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import { Anchor, Box, Breadcrumbs, Grid, GridCol, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { Clock } from 'lucide-react'
import type { StoreLinkComponent } from '../primitives/link.js'
import { useOptionalMisebakoMessages } from '../primitives/messages.js'
import { CheckoutSteps } from './checkout-steps.js'

const linkOrAnchor = (LinkComponent?: StoreLinkComponent) => (LinkComponent ?? 'a') as 'a'

export type CheckoutPageStep = 'details' | 'payment' | 'done'
const stepOrder: readonly CheckoutPageStep[] = ['details', 'payment', 'done']

export interface CheckoutProgressLabels {
  progress: string
  completed: string
  steps: Record<CheckoutPageStep, string>
}

/** Details → Payment → Done indicator for a checkout page, labelled from `checkoutFlow` messages. */
export function CheckoutProgress({ step, labels }: { step: CheckoutPageStep; labels?: Partial<CheckoutProgressLabels> }) {
  const shared = useOptionalMisebakoMessages()?.checkoutFlow
  const steps = labels?.steps ?? shared?.steps ?? { details: 'Details', payment: 'Payment', done: 'Done' }
  return (
    <CheckoutSteps
      steps={stepOrder.map(key => steps[key])}
      active={step === 'done' ? stepOrder.length : stepOrder.indexOf(step)}
      labels={{
        progress: labels?.progress ?? shared?.progress ?? 'Checkout Progress',
        completed: labels?.completed ?? shared?.completed ?? 'completed',
      }}
    />
  )
}

/** `m:ss` (or `h:mm:ss`) countdown text for a price hold. */
export function formatHoldRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(total % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}

export interface PriceHoldLabels {
  priceHeld: (remaining: string) => string
  priceHoldEnded: string
}

/**
 * Live countdown for a quote's price hold. Uses `role="timer"` (polite-off by
 * default) so the per-second tick is never announced, while the ended state is.
 * Pass `now` to drive externally, or omit `now` (optionally passing `renderedAt`) to isolate 1s ticks inside this leaf.
 */
export function PriceHold({
  expiresAt,
  now: controlledNow,
  renderedAt,
  labels,
}: {
  expiresAt: string
  now?: number
  renderedAt?: number
  labels?: Partial<PriceHoldLabels>
}) {
  const shared = useOptionalMisebakoMessages()?.checkoutFlow
  const targetMs = Date.parse(expiresAt)
  const [internalNow, setInternalNow] = useState<number | null>(() => controlledNow ?? renderedAt ?? null)

  useEffect(() => {
    if (controlledNow !== undefined || !Number.isFinite(targetMs)) return
    setInternalNow(Date.now())
    if (typeof document === 'undefined') return
    let timer: ReturnType<typeof setInterval> | null = null

    const stop = () => {
      if (!timer) return
      clearInterval(timer)
      timer = null
    }
    const start = () => {
      if (timer || document.hidden || Date.now() >= targetMs) return
      timer = setInterval(() => {
        const ts = Date.now()
        setInternalNow(ts)
        if (ts >= targetMs) stop()
      }, 1000)
    }
    const onVisibility = () => {
      if (document.hidden) {
        stop()
      } else {
        setInternalNow(Date.now())
        start()
      }
    }

    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [controlledNow, targetMs])

  const now = controlledNow ?? internalNow
  if (now === null) return null
  const remaining = targetMs - now
  if (!Number.isFinite(remaining)) return null
  if (remaining <= 0) {
    return <Text size="sm" c="orange" role="alert">{labels?.priceHoldEnded ?? shared?.priceHoldEnded ?? 'The price hold ended.'}</Text>
  }
  const held = labels?.priceHeld ?? shared?.priceHeld ?? ((value: string) => `Price Held for ${value}`)
  return (
    <Group gap={6} wrap="nowrap" className="misebako-price-hold" data-urgent={remaining < 60_000 || undefined}>
      <Clock size={14} aria-hidden="true" />
      <Text size="sm" role="timer" className="tabular-nums">{held(formatHoldRemaining(remaining))}</Text>
    </Group>
  )
}

export interface CheckoutSummaryItemProps {
  /** Square thumbnail, typically the product cover. */
  image?: ReactNode
  title: string
  titleLang?: string
  /** Variant title, shown when it differs from `title`. */
  subtitle?: string | null
  /** Extra dimmed line such as "Quantity: 2". */
  meta?: ReactNode
}

/** Thumbnail, product name, variant and quantity at the top of a checkout summary. */
export function CheckoutSummaryItem({ image, title, titleLang, subtitle, meta }: CheckoutSummaryItemProps) {
  return (
    <Group wrap="nowrap" gap="sm" align="flex-start">
      {image && <Box className="misebako-checkout-thumb">{image}</Box>}
      <Stack gap={2} miw={0}>
        <Text fw={600} lineClamp={2} lang={titleLang}>{title}</Text>
        {subtitle && subtitle !== title && <Text size="sm" c="dimmed" lineClamp={2}>{subtitle}</Text>}
        {meta && <Text size="sm" c="dimmed">{meta}</Text>}
      </Stack>
    </Group>
  )
}

export interface CheckoutPageCrumb {
  label: string
  href: string
}

export interface CheckoutPageLayoutProps {
  LinkComponent?: StoreLinkComponent
  /** Links back to the catalog and the product; the last one is truncated when long. */
  breadcrumbs: readonly CheckoutPageCrumb[]
  /** Usually `CheckoutProgress`. */
  progress?: ReactNode
  /** Defaults to the shared `checkoutFlow.pageTitle`. */
  title?: string
  /** Defaults to the shared `checkoutFlow.summary`. */
  summaryTitle?: string
  /** Order summary in the side column (beside the form on wide screens, above it on narrow ones). */
  summary: ReactNode
  /** The checkout form. */
  children: ReactNode
}

/** Shared product checkout page: breadcrumbs and progress, then the form beside a sticky order summary. */
export function CheckoutPageLayout({ LinkComponent, breadcrumbs, progress, title, summaryTitle, summary, children }: CheckoutPageLayoutProps) {
  const shared = useOptionalMisebakoMessages()?.checkoutFlow
  const summaryId = useId()
  const LinkComp = linkOrAnchor(LinkComponent)
  return (
    <Stack gap="lg" className="misebako-checkout-page">
      <Group justify="space-between" align="center" gap="md" wrap="wrap">
        <Breadcrumbs className="misebako-checkout-trail">
          {breadcrumbs.map((crumb, index) => (
            <Anchor key={`${crumb.href}-${index}`} component={LinkComp} href={crumb.href} size="sm"
              className={index === breadcrumbs.length - 1 ? 'misebako-checkout-trail-last' : undefined}>
              {crumb.label}
            </Anchor>
          ))}
        </Breadcrumbs>
        {progress}
      </Group>
      <Title order={1}>{title ?? shared?.pageTitle ?? 'Checkout'}</Title>
      <Grid gap={{ base: 'lg', md: 'xl' }}>
        <GridCol span={{ base: 12, md: 5 }} order={{ base: 1, md: 2 }}>
          <Paper component="aside" aria-labelledby={summaryId} withBorder radius="md" p={{ base: 'md', sm: 'lg' }} className="misebako-checkout-summary">
            <Stack gap="md">
              <Title order={2} size="h4" id={summaryId}>{summaryTitle ?? shared?.summary ?? 'Summary'}</Title>
              {summary}
            </Stack>
          </Paper>
        </GridCol>
        <GridCol span={{ base: 12, md: 7 }} order={{ base: 2, md: 1 }}>
          <Paper withBorder radius="md" p={{ base: 'md', sm: 'lg' }}>{children}</Paper>
        </GridCol>
      </Grid>
    </Stack>
  )
}

/** Row of checkout buttons that share the width evenly and stretch on narrow screens. */
export function CheckoutActions({ children }: { children: ReactNode }) {
  return <div className="misebako-checkout-actions">{children}</div>
}
