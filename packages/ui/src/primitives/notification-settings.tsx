'use client'

import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Affix,
  Alert,
  Badge,
  Button,
  Divider,
  Group,
  Notification,
  Paper,
  Stack,
  Switch,
  Text,
  Tooltip,
  Transition,
} from '@mantine/core'
import { Lock, Mail } from 'lucide-react'
import type { SharedNotificationItemKey, SharedNotificationMessages } from '@misebako/i18n'
import {
  buyerNotificationKeys,
  notificationEnabled,
  notificationKeys,
  type NotificationKey,
  type NotificationPreferences,
} from '@misebako/sdk/schemas'

/** One email in the list. Give it a `preference` to show a switch, `locked` for an email that is always sent. */
export interface NotificationSettingsRow {
  id: string
  title: string
  description: string
  preference?: NotificationKey
  locked?: boolean
  /** A control of the row's own (a switch with its own saving), shown in place of the preference switch. */
  control?: ReactNode
  /** Beside the title, e.g. a status badge. */
  badge?: ReactNode
  /** Under the row, e.g. a threshold form. */
  children?: ReactNode
}

export interface NotificationSettingsGroup {
  key: string
  title: string
  rows: NotificationSettingsRow[]
}

export interface NotificationSettingsProps {
  labels: SharedNotificationMessages
  email: string | null
  mailEnabled: boolean
  preferences: NotificationPreferences
  /** Groups following the shared order preferences. */
  additionalGroups?: NotificationSettingsGroup[]
  /** Saves one change and resolves to the saved preferences. A rejection puts the switch back. */
  onChange: (key: NotificationKey, enabled: boolean) => Promise<NotificationPreferences>
  disabled?: boolean
  /** Shown instead of the switches until the email is verified. */
  requireEmailVerification?: boolean
  onRequestEmailVerify?: () => void
}

/** A row for one of the shared emails, with its title and description. */
export function notificationRow(
  labels: SharedNotificationMessages,
  key: SharedNotificationItemKey,
): NotificationSettingsRow {
  const item = labels.items[key]
  return !isPreference(key)
    ? { id: key, title: item.title, description: item.description, locked: true }
    : { id: key, title: item.title, description: item.description, preference: key }
}

function isPreference(key: SharedNotificationItemKey): key is NotificationKey & SharedNotificationItemKey {
  return notificationKeys.some(item => item === key)
}

type Toast = { id: number; message: string; undo?: { key: NotificationKey; enabled: boolean } }

const TOAST_MS = 5000

/**
 * Email settings grouped by topic. Each switch saves as soon as it changes, then offers Undo for a few seconds.
 */
export function NotificationSettings({
  labels,
  email,
  mailEnabled,
  preferences,
  additionalGroups = [],
  onChange,
  disabled = false,
  requireEmailVerification = false,
  onRequestEmailVerify,
}: NotificationSettingsProps) {
  const groups: NotificationSettingsGroup[] = [
    { key: 'orders', title: labels.groups.orders, rows: buyerNotificationKeys.map(key => notificationRow(labels, key)) },
    ...additionalGroups,
  ]
  const [current, setCurrent] = useState(preferences)
  const [pending, setPending] = useState<ReadonlySet<NotificationKey>>(() => new Set())
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const toastSeq = useRef(0)

  useEffect(() => setCurrent(preferences), [preferences])
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }, [])

  const titleOf = (key: NotificationKey) =>
    groups.flatMap(group => group.rows).find(row => row.preference === key)?.title ?? key

  function showToast(next: Omit<Toast, 'id'>) {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    const id = ++toastSeq.current
    setToast({ ...next, id })
    toastTimer.current = setTimeout(() => setToast(shown => (shown?.id === id ? null : shown)), TOAST_MS)
  }

  async function change(key: NotificationKey, enabled: boolean, undoing = false) {
    if (disabled || pending.has(key)) return
    const before = notificationEnabled(current, key)
    setError(null)
    // Independent saves may finish out of order. Each response owns only the switch it changed.
    const update = (value: boolean) => setCurrent(previous => ({ ...previous, [key]: value }))
    update(enabled)
    setToast(null)
    setPending(keys => new Set(keys).add(key))
    try {
      const saved = await onChange(key, enabled)
      update(notificationEnabled(saved, key))
      showToast(undoing
        ? { message: labels.undone }
        : {
            message: enabled ? labels.turnedOn(titleOf(key)) : labels.turnedOff(titleOf(key)),
            undo: { key, enabled: !enabled },
          })
    } catch {
      update(before)
      setError(labels.saveFailed)
    } finally {
      setPending(keys => {
        const next = new Set(keys)
        next.delete(key)
        return next
      })
    }
  }

  function undo() {
    if (!toast?.undo) return
    const { key, enabled } = toast.undo
    setToast(null)
    void change(key, enabled, true)
  }

  return (
    <Stack gap="lg">
      {email && (
        <Paper withBorder radius="md" p="md">
          <Group gap="sm" wrap="nowrap">
            <Mail size={18} aria-hidden style={{ flexShrink: 0, color: 'var(--mantine-color-dimmed)' }} />
            <Stack gap={0} miw={0}>
              <Text size="sm" fw={600}>{labels.emailTitle}</Text>
              <Text size="sm" c="dimmed" style={{ overflowWrap: 'anywhere' }}>{labels.sentTo(email)}</Text>
            </Stack>
          </Group>
        </Paper>
      )}

      {!mailEnabled && <Alert color="gray" variant="light">{labels.mailDisabledNotice}</Alert>}
      {error && (
        <Alert color="red" variant="light" withCloseButton onClose={() => setError(null)}>{error}</Alert>
      )}

      {requireEmailVerification ? (
        <Stack gap="xs" align="flex-start">
          <Text size="sm" c="dimmed">{labels.verifyEmailFirstHint}</Text>
          <Button variant="light" size="sm" disabled={disabled} onClick={onRequestEmailVerify}>
            {labels.verifyEmailFirstButton}
          </Button>
        </Stack>
      ) : groups.filter(group => group.rows.length > 0).map(group => (
        <Stack key={group.key} gap="xs" component="section" aria-labelledby={`notifications-${group.key}`}>
          <Text
            id={`notifications-${group.key}`}
            size="xs"
            fw={600}
            tt="uppercase"
            c="dimmed"
            style={{ letterSpacing: '0.06em' }}
          >
            {group.title}
          </Text>
          <Paper withBorder radius="md">
            {group.rows.map((row, index) => (
              <Fragment key={row.id}>
                {index > 0 && <Divider />}
                <NotificationRow
                  row={row}
                  labels={labels}
                  enabled={row.preference ? notificationEnabled(current, row.preference) : true}
                  busy={row.preference ? pending.has(row.preference) : false}
                  disabled={disabled}
                  onToggle={enabled => row.preference && void change(row.preference, enabled)}
                />
              </Fragment>
            ))}
          </Paper>
        </Stack>
      ))}

      <Affix position={{ bottom: 24, left: 0, right: 0 }} style={{ pointerEvents: 'none' }}>
        <Transition mounted={toast !== null} transition="slide-up" duration={160}>
          {styles => (
            <Group justify="center" px="md" style={styles}>
              <Notification
                role="status"
                withCloseButton={false}
                withBorder
                style={{ pointerEvents: 'auto', minWidth: 280, maxWidth: 440 }}
              >
                <Group justify="space-between" gap="md" wrap="nowrap">
                  <Text size="sm">{toast?.message}</Text>
                  {toast?.undo && (
                    <Button variant="subtle" size="compact-sm" onClick={undo}>{labels.undo}</Button>
                  )}
                </Group>
              </Notification>
            </Group>
          )}
        </Transition>
      </Affix>
    </Stack>
  )
}

function NotificationRow({ row, labels, enabled, busy, disabled, onToggle }: {
  row: NotificationSettingsRow
  labels: SharedNotificationMessages
  enabled: boolean
  busy: boolean
  disabled: boolean
  onToggle: (enabled: boolean) => void
}) {
  const titleId = `notification-${row.id}`
  const descriptionId = `notification-${row.id}-description`
  let control: ReactNode = null
  if (row.control) {
    control = row.control
  } else if (row.preference) {
    control = (
      <Switch
        checked={enabled}
        disabled={disabled || busy}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onChange={event => onToggle(event.currentTarget.checked)}
      />
    )
  } else if (row.locked) {
    control = (
      <Tooltip label={labels.alwaysOnHint} multiline w={240} withArrow events={{ hover: true, focus: true, touch: true }}>
        <Badge
          variant="light"
          color="gray"
          leftSection={<Lock size={12} aria-hidden />}
          tabIndex={0}
          style={{ flexShrink: 0, cursor: 'help' }}
        >
          {labels.alwaysOn}
        </Badge>
      </Tooltip>
    )
  }

  return (
    <Stack gap="sm" p="md" id={row.id}>
      <Group justify="space-between" align="center" gap="md" wrap="nowrap">
        <Stack gap={2} miw={0}>
          <Group gap="xs">
            <Text id={titleId} size="sm" fw={600}>{row.title}</Text>
            {row.badge}
          </Group>
          <Text id={descriptionId} size="sm" c="dimmed" lh={1.45}>{row.description}</Text>
        </Stack>
        {control}
      </Group>
      {row.children}
    </Stack>
  )
}
