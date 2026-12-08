'use client'

import { Button, Code, CopyButton, Group, Paper, Stack, VisuallyHidden } from '@mantine/core'
import { Check, Copy, Download } from 'lucide-react'
import { StatusBadge } from '../primitives/status-badge.js'

export interface DeliveryCodeListProps {
  items: readonly string[]
  copyLabel?: string
  copiedLabel?: string
  copyAllLabel?: string
  copiedAllLabel?: string
  downloadLabel?: string
  downloadFileName?: string
  color?: string
  /** Zero-based positions that were refunded: shown struck through, without Copy, and left out of Copy All and Download. */
  refundedItems?: readonly number[]
  /** Zero-based positions with a refund in progress. */
  pendingItems?: readonly number[]
  refundedLabel?: string
  pendingLabel?: string
}

/** Render delivered redeem codes or text vouchers with one-click copy and optional bulk actions. */
export function DeliveryCodeList({
  items,
  copyLabel = 'Copy',
  copiedLabel = 'Copied',
  copyAllLabel,
  copiedAllLabel,
  downloadLabel,
  downloadFileName = 'codes.txt',
  color,
  refundedItems,
  pendingItems,
  refundedLabel = 'Refunded',
  pendingLabel = 'Refund Pending',
}: DeliveryCodeListProps) {
  if (items.length === 0) return null

  const refunded = new Set(refundedItems)
  const pending = new Set(pendingItems)
  const usable = items.filter((_, idx) => !refunded.has(idx))
  const showBulkActions = usable.length > 1 && Boolean(copyAllLabel || downloadLabel)
  const joined = usable.join('\n')

  function handleDownload() {
    if (typeof window === 'undefined') return
    const blob = new Blob([`${joined}\n`], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = downloadFileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <Stack gap="xs">
      {showBulkActions && (
        <Group justify="flex-end" gap="xs" wrap="wrap">
          {copyAllLabel && (
            <CopyButton value={joined}>
              {({ copied, copy }) => (
                <Button
                  size="xs"
                  variant={copied ? 'filled' : 'default'}
                  color={copied ? color : undefined}
                  leftSection={copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
                  onClick={copy}
                >
                  {copied ? (copiedAllLabel ?? copiedLabel) : copyAllLabel}
                </Button>
              )}
            </CopyButton>
          )}
          {downloadLabel && (
            <Button
              size="xs"
              variant="default"
              leftSection={<Download size={14} aria-hidden />}
              onClick={handleDownload}
            >
              {downloadLabel}
            </Button>
          )}
        </Group>
      )}
      {items.map((entry, idx) => (
        <Paper key={`${idx}-${entry.slice(0, 12)}`} withBorder radius="md" p="sm" data-refunded={refunded.has(idx) || undefined}>
          <Group justify="space-between" wrap="wrap" align="center" gap="sm">
            <Code
              block
              style={{
                flex: '1 1 12rem', minWidth: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all',
                ...(refunded.has(idx) ? { textDecoration: 'line-through', opacity: 0.6 } : undefined),
              }}
            >
              {entry}
            </Code>
            {refunded.has(idx) ? (
              <StatusBadge tone="neutral">{refundedLabel}</StatusBadge>
            ) : (
              <Group gap="xs" wrap="nowrap">
                {pending.has(idx) && <StatusBadge tone="warning">{pendingLabel}</StatusBadge>}
                <CopyButton value={entry}>
                  {({ copied, copy }) => (
                    <>
                      <Button
                        size="xs"
                        radius="xs"
                        variant={copied ? 'filled' : 'light'}
                        color={color}
                        leftSection={copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
                        style={{ flexShrink: 0 }}
                        onClick={copy}
                      >
                        {copied ? copiedLabel : copyLabel}
                      </Button>
                      <VisuallyHidden role="status" aria-live="polite">
                        {copied ? copiedLabel : ''}
                      </VisuallyHidden>
                    </>
                  )}
                </CopyButton>
              </Group>
            )}
          </Group>
        </Paper>
      ))}
    </Stack>
  )
}
