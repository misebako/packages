'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Badge, Button, Divider, Grid, Group, Paper, Stack, Text, TextInput, ThemeIcon, Title } from '@mantine/core'
import { Smartphone, UserRound } from 'lucide-react'
import type { SharedPhoneMessages, SharedProfileMessages } from '@misebako/i18n'

export type AccountProfilePhoneLabels = Pick<
  SharedPhoneMessages,
  | 'sectionTitle'
  | 'verifiedBadge'
  | 'unverifiedBadge'
  | 'currentPhone'
  | 'bindButton'
  | 'rebindButton'
  | 'verifyEmailFirstHint'
  | 'verifyEmailFirstButton'
>

export interface AccountProfilePhoneSection {
  verified: boolean
  mask: string | null
  labels: AccountProfilePhoneLabels
  requireEmailVerification?: boolean
  onRequestEmailVerify?: () => void
  onAction: () => void
}

export interface AccountProfileCardProps {
  currentName: string | null
  fallbackLabel: string
  labels: Pick<
    SharedProfileMessages,
    | 'sectionTitle'
    | 'sectionSubtitle'
    | 'nameLabel'
    | 'nameHint'
    | 'save'
    | 'verifyEmailFirstHint'
    | 'verifyEmailFirstButton'
  >
  disabled?: boolean
  requireEmailVerification?: boolean
  onRequestEmailVerify?: () => void
  onSaveName: (name: string) => Promise<void>
  phone?: AccountProfilePhoneSection | null
}

export function AccountProfileCard({
  currentName,
  fallbackLabel,
  labels,
  disabled = false,
  requireEmailVerification = false,
  onRequestEmailVerify,
  onSaveName,
  phone,
}: AccountProfileCardProps) {
  const savedName = currentName ?? ''
  const [draft, setDraft] = useState(savedName)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setDraft(savedName)
  }, [savedName])

  const trimmed = draft.trim()
  const dirty = trimmed !== savedName

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (disabled || saving || !dirty) return
    setSaving(true)
    try {
      await onSaveName(trimmed)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Paper withBorder radius="md" p={{ base: 'md', sm: 'lg' }}>
      <Grid gap="lg" align="flex-start">
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Stack gap={6}>
            <Group gap="xs">
              <ThemeIcon variant="light" radius="md" size="md" color="gray">
                <UserRound size={16} aria-hidden />
              </ThemeIcon>
              <Title order={2} size="h4">{labels.sectionTitle}</Title>
            </Group>
            <Text size="sm" c="dimmed" lh={1.5}>{labels.sectionSubtitle}</Text>
          </Stack>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 7 }}>
          {requireEmailVerification ? (
            <Stack gap="xs" align="flex-start">
              <Text size="xs" c="dimmed">{labels.verifyEmailFirstHint}</Text>
              <Button
                variant="light"
                size="sm"
                disabled={disabled || saving}
                onClick={onRequestEmailVerify}
              >
                {labels.verifyEmailFirstButton}
              </Button>
            </Stack>
          ) : (
            <form method="post" onSubmit={handleSubmit}>
              <Stack gap="sm" maw={400}>
                <TextInput
                  name="displayName"
                  label={labels.nameLabel}
                  description={labels.nameHint}
                  placeholder={fallbackLabel}
                  value={draft}
                  maxLength={80}
                  autoComplete="name"
                  disabled={disabled || saving}
                  onChange={event => setDraft(event.currentTarget.value)}
                />
                <Group gap="xs" mt={2}>
                  <Button
                    type="submit"
                    variant={dirty ? 'filled' : 'default'}
                    size="sm"
                    loading={saving}
                    disabled={disabled || !dirty}
                  >
                    {labels.save}
                  </Button>
                </Group>
              </Stack>
            </form>
          )}
        </Grid.Col>
      </Grid>

      {phone && (
        <>
          <Divider my="lg" />
          <Grid gap="lg" align="flex-start" id="phone">
            <Grid.Col span={{ base: 12, md: 5 }}>
              <Group gap="xs">
                <ThemeIcon variant="light" radius="md" size="md" color={phone.verified ? 'teal' : 'gray'}>
                  <Smartphone size={16} aria-hidden />
                </ThemeIcon>
                <Title order={2} size="h4">{phone.labels.sectionTitle}</Title>
                <Badge color={phone.verified ? 'teal' : 'gray'} variant="light" size="sm">
                  {phone.verified ? phone.labels.verifiedBadge : phone.labels.unverifiedBadge}
                </Badge>
              </Group>
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 7 }}>
              <Stack gap="sm">
                {phone.verified && phone.mask && (
                  <Group gap="xs">
                    <Text size="sm" c="dimmed">{phone.labels.currentPhone}:</Text>
                    <Text size="sm" fw={600} style={{ fontVariantNumeric: 'tabular-nums' }}>{phone.mask}</Text>
                  </Group>
                )}
                {phone.requireEmailVerification ? (
                  <Stack gap="xs" align="flex-start">
                    <Text size="xs" c="dimmed">{phone.labels.verifyEmailFirstHint}</Text>
                    <Button
                      variant="light"
                      size="sm"
                      disabled={disabled || saving}
                      onClick={phone.onRequestEmailVerify}
                    >
                      {phone.labels.verifyEmailFirstButton}
                    </Button>
                  </Stack>
                ) : (
                  <Group gap="xs">
                    <Button
                      variant="default"
                      size="sm"
                      disabled={disabled || saving}
                      onClick={phone.onAction}
                    >
                      {phone.verified ? phone.labels.rebindButton : phone.labels.bindButton}
                    </Button>
                  </Group>
                )}
              </Stack>
            </Grid.Col>
          </Grid>
        </>
      )}
    </Paper>
  )
}
