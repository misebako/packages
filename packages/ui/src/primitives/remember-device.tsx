'use client'

import { useState } from 'react'
import { Alert, Button, Checkbox, Group, Stack, Text, Title } from '@mantine/core'
import { useOptionalMisebakoMessages } from './messages.js'

export type RememberPreference = 'ask' | 'always' | 'never'

export interface RememberDevicePromptLabels {
  title: string
  description: string
  dontAskAgain: string
  remember: string
  notNow: string
}

export interface RememberDevicePromptProps {
  /** LocalStorage key used to persist the user's "Don't ask again" choice. */
  storageKey: string
  /** Persist a remembered session on the server; throw an error (or code) on failure. */
  onRemember: () => Promise<void>
  /** Called after the user accepts or declines the prompt. */
  onDone: () => void | Promise<void>
  /** Convert an error thrown by `onRemember` into a user-facing message. */
  formatError: (cause: unknown) => string
  /** Optional labels; falls back to `MisebakoMessagesProvider.staySignedIn` when omitted. */
  labels?: Partial<RememberDevicePromptLabels>
  showHeader?: boolean
  headingOrder?: 1 | 2 | 3 | 4
  headingSize?: 'h1' | 'h2' | 'h3' | 'h4'
}

export function readRememberPreference(storageKey: string): RememberPreference {
  if (typeof window === 'undefined') return 'never'
  try {
    const saved = window.localStorage.getItem(storageKey)
    if (saved === 'always' || saved === 'never') return saved
    return 'ask'
  } catch {
    return 'ask'
  }
}

export function saveRememberPreference(storageKey: string, preference: 'always' | 'never'): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKey, preference)
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export async function applyRememberPreference(
  storageKey: string,
  onRemember: () => Promise<unknown>,
): Promise<'prompt' | 'done'> {
  const preference = readRememberPreference(storageKey)
  if (preference === 'ask') return 'prompt'
  if (preference === 'always') {
    await onRemember().catch(() => undefined)
  }
  return 'done'
}

/** Shared "Stay Signed In?" interstitial prompt used across Misebako and Noren. */
export function RememberDevicePrompt({
  storageKey,
  onRemember,
  onDone,
  formatError,
  labels,
  showHeader = true,
  headingOrder = 2,
  headingSize,
}: RememberDevicePromptProps) {
  const shared = useOptionalMisebakoMessages()?.staySignedIn
  const copy: RememberDevicePromptLabels = {
    title: labels?.title ?? shared?.title ?? 'Stay Signed In?',
    description: labels?.description ?? shared?.description ?? '',
    dontAskAgain: labels?.dontAskAgain ?? shared?.dontAskAgain ?? "Don't ask again on this device",
    remember: labels?.remember ?? shared?.remember ?? 'Yes',
    notNow: labels?.notNow ?? shared?.notNow ?? 'No',
  }

  const [dontAskAgain, setDontAskAgain] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function remember() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await onRemember()
      if (dontAskAgain) saveRememberPreference(storageKey, 'always')
      await onDone()
    } catch (cause) {
      setError(formatError(cause))
      setBusy(false)
    }
  }

  async function decline() {
    if (busy) return
    setBusy(true)
    if (dontAskAgain) saveRememberPreference(storageKey, 'never')
    await onDone()
  }

  const resolvedSize = headingSize ?? (headingOrder === 1 ? 'h2' : 'h4')

  return (
    <Stack gap="md">
      <Stack gap={4}>
        {showHeader && <Title order={headingOrder} size={resolvedSize}>{copy.title}</Title>}
        {copy.description && <Text size="sm" c="dimmed">{copy.description}</Text>}
      </Stack>

      {error && <Alert color="red" role="alert">{error}</Alert>}

      <Stack gap="sm">
        <Checkbox
          size="xs"
          label={copy.dontAskAgain}
          checked={dontAskAgain}
          onChange={event => setDontAskAgain(event.currentTarget.checked)}
          disabled={busy}
        />
        <Group grow gap="xs">
          <Button type="button" size="sm" variant="default" disabled={busy} onClick={() => void decline()}>
            {copy.notNow}
          </Button>
          <Button type="button" size="sm" loading={busy} onClick={() => void remember()}>
            {copy.remember}
          </Button>
        </Group>
      </Stack>
    </Stack>
  )
}
