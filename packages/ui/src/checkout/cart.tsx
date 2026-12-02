import type { ReactNode } from 'react'
import { ActionIcon, Alert, Anchor, Box, Button, Divider, Flex, Grid, GridCol, Group, Paper, Stack, Text, TextInput, Title } from '@mantine/core'
import { ArrowLeft, Check, CircleAlert, Trash2 } from 'lucide-react'
import type { StoreLinkComponent } from '../primitives/link.js'
import { ProductCover, type ProductGalleryImage } from '../storefront/product-gallery.js'

/*
 * Cart page building blocks shared by Misebako and Noren. The apps keep their own cart state, pricing
 * and checkout; these only fix the layout and controls so both carts look and behave alike.
 */

const linkOrAnchor = (LinkComponent?: StoreLinkComponent) => (LinkComponent ?? 'a') as 'a'

export interface CartLayoutProps {
  LinkComponent?: StoreLinkComponent
  /** Accessible name for the list of items. */
  itemsLabel: string
  /** Usually a `CartItemList`. */
  items: ReactNode
  browseHref?: string
  browseLabel: string
  /** Usually a `CartSummary`. */
  summary: ReactNode
}

/** Items on the left, a sticky summary on the right; stacked on phones. */
export function CartLayout({ LinkComponent, itemsLabel, items, browseHref = '/products', browseLabel, summary }: CartLayoutProps) {
  return (
    <Grid gap={{ base: 'md', sm: 'xl' }}>
      <GridCol span={{ base: 12, sm: 7, md: 8 }}>
        <Stack component="section" aria-label={itemsLabel} gap="md">
          {items}
          <Anchor component={linkOrAnchor(LinkComponent)} href={browseHref} size="sm" w="fit-content">
            <Group gap={6}><ArrowLeft size={15} aria-hidden="true" />{browseLabel}</Group>
          </Anchor>
        </Stack>
      </GridCol>
      <GridCol span={{ base: 12, sm: 5, md: 4 }}>{summary}</GridCol>
    </Grid>
  )
}

export interface CartItemListProps {
  /** Usually a "Select All" checkbox; a divider follows it. */
  header?: ReactNode
  /** `CartLine` items. */
  children: ReactNode
}

export function CartItemList({ header, children }: CartItemListProps) {
  return (
    <Paper withBorder radius="md" px={{ base: 'md', md: 'lg' }}>
      {header && <><Box my="md">{header}</Box><Divider /></>}
      <Box component="ul" m={0} p={0} style={{ listStyle: 'none' }}>{children}</Box>
    </Paper>
  )
}

export interface CartLineProps {
  /** Position in the list; lines after the first get a divider. */
  index: number
  /** Usually a selection checkbox. */
  select?: ReactNode
  image?: ProductGalleryImage
  placeholderSrc?: string
  /** Product name, usually a link to the product. */
  title: ReactNode
  /** Line total, shown beside the title (under it on phones). */
  price?: ReactNode
  /** Status lines, quote details and the quantity and remove controls. */
  children?: ReactNode
}

export function CartLine({ index, select, image, placeholderSrc, title, price, children }: CartLineProps) {
  return (
    <li>
      {index > 0 && <Divider />}
      <Group py="md" align="start" wrap="nowrap" gap="sm">
        {select}
        <Box w={{ base: 60, md: 82 }} bdrs="sm" style={{ overflow: 'hidden', flexShrink: 0 }}>
          <ProductCover image={image} ratio={1} placeholderSrc={placeholderSrc} />
        </Box>
        <Stack flex={1} miw={0} gap="xs">
          <Flex gap={{ base: 2, xs: 'md' }} justify="space-between" align="start" direction={{ base: 'column', xs: 'row' }}>
            {title}
            {price}
          </Flex>
          {children}
        </Stack>
      </Group>
    </li>
  )
}

export interface CartRemoveButtonProps {
  /** Accessible name, such as "Remove: Product Name". */
  label: string
  onRemove: () => void
  disabled?: boolean
  /** Ask before removing (for configured items that cannot be restored). Render with `confirming` to show the choice. */
  confirm?: {
    confirming: boolean
    onCancel: () => void
    cancelLabel: string
    removeLabel: string
    onConfirm: () => void
    loading?: boolean
  }
}

/** Trash button; configured items swap it for a Cancel / Remove pair before removing. */
export function CartRemoveButton({ label, onRemove, disabled, confirm }: CartRemoveButtonProps) {
  if (confirm?.confirming) {
    return (
      <Group gap="xs">
        <Button type="button" size="compact-xs" variant="default" disabled={disabled || confirm.loading} onClick={confirm.onCancel}>
          {confirm.cancelLabel}
        </Button>
        <Button type="button" size="compact-xs" color="danger" loading={confirm.loading} disabled={disabled} onClick={confirm.onConfirm}>
          {confirm.removeLabel}
        </Button>
      </Group>
    )
  }
  return (
    <ActionIcon size="input-sm" variant="subtle" color="gray" disabled={disabled} aria-label={label} onClick={onRemove}>
      <Trash2 size={17} aria-hidden="true" />
    </ActionIcon>
  )
}

export interface CartUndoNoticeProps {
  message: string
  undoLabel: string
  onUndo: () => void
}

/** Shown after a line is removed, until the buyer changes something else. */
export function CartUndoNotice({ message, undoLabel, onUndo }: CartUndoNoticeProps) {
  return (
    <Alert color="info" variant="light" role="status">
      <Group justify="space-between" align="center" gap="sm" wrap="wrap">
        <Text size="sm">{message}</Text>
        <Button type="button" size="compact-xs" variant="default" onClick={onUndo}>{undoLabel}</Button>
      </Group>
    </Alert>
  )
}

export interface CartSummaryProps {
  title: string
  /** Item count beside the title, such as "3 items". */
  count?: string
  children: ReactNode
}

/** Sticky order summary card. Wrap the children in a form if the checkout button submits. */
export function CartSummary({ title, count, children }: CartSummaryProps) {
  return (
    <Paper component="aside" aria-labelledby="cart-summary" withBorder radius="md" p={{ base: 'md', md: 'lg' }} pos={{ sm: 'sticky' }} top="var(--mantine-spacing-lg)">
      <Stack gap="md">
        <Group justify="space-between" align="baseline" gap="xs">
          <Title order={2} size="h3" id="cart-summary">{title}</Title>
          {count && <Text size="sm" c="dimmed">{count}</Text>}
        </Group>
        {children}
      </Stack>
    </Paper>
  )
}

export interface PromoCodeInputProps {
  label: string
  value: string
  onChange: (value: string) => void
  /** Message for a code that cannot be used. */
  error?: string
  checking?: boolean
  checkingLabel: string
  verified?: boolean
  verifiedLabel: string
  placeholder?: string
  disabled?: boolean
}

/** Promo code field with checking, verified and invalid states, shared by the cart and checkout dialogs. */
export function PromoCodeInput({ label, value, onChange, error, checking, checkingLabel, verified, verifiedLabel, placeholder, disabled }: PromoCodeInputProps) {
  const filled = value.trim().length > 0
  const ok = filled && verified && !error
  return (
    <TextInput
      label={label}
      placeholder={placeholder}
      maxLength={48}
      autoComplete="off"
      spellCheck={false}
      value={value}
      disabled={disabled}
      error={error}
      description={filled && checking ? checkingLabel : undefined}
      classNames={{ input: ok ? 'promo-verified' : undefined }}
      rightSection={error ? <CircleAlert size={16} aria-hidden="true" />
        : ok ? <Check size={18} color="var(--mantine-color-success-text)" aria-label={verifiedLabel} role="img" /> : undefined}
      onChange={event => onChange(event.currentTarget.value)}
    />
  )
}
