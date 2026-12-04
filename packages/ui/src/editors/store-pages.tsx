'use client'

import { useId, useState, type ReactNode } from 'react'
import {
  ActionIcon,
  Alert,
  Box,
  Button,
  Group,
  Modal,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core'
import { ArrowDown, ArrowUp, EyeOff, ExternalLink, FileText, Plus, RotateCcw, Trash2 } from 'lucide-react'
import type { RichText } from '@misebako/sdk/rich-text'
import {
  hasStoreInfoPageContent,
  sectionsToRichText,
  storeFaqLimits,
  storeInfoPageLimits,
  type StoreFaqGroup,
  type StoreInfoPageLocale,
} from '@misebako/sdk/store-pages'
import { StatusBadge } from '../primitives/status-badge.js'

/* ------------------------------------------------------------------ */
/* Language picker                                                    */
/* ------------------------------------------------------------------ */

export interface StorePageLanguageOption<L extends string = string> {
  value: L
  label: string
  /** Shows a dot so editors can see which languages already have their own text. */
  customized?: boolean
}

export interface StorePageLanguagePickerProps<L extends string = string> {
  label: string
  /** Read by screen readers after a customized language, e.g. "has custom text". */
  customizedLabel: string
  options: readonly StorePageLanguageOption<L>[]
  value: L
  onChange: (value: L) => void
  disabled?: boolean
}

/** Language switch for page editors. Marks the languages that have their own content. */
export function StorePageLanguagePicker<L extends string>({
  label,
  customizedLabel,
  options,
  value,
  onChange,
  disabled,
}: StorePageLanguagePickerProps<L>) {
  const labelId = useId()
  return (
    <Stack gap={4}>
      <Text component="span" size="sm" fw={500} id={labelId}>{label}</Text>
      <SegmentedControl
        aria-labelledby={labelId}
        disabled={disabled}
        value={value}
        onChange={next => onChange(next as L)}
        data={options.map(option => ({
          value: option.value,
          label: (
            <Group gap={6} wrap="nowrap" justify="center">
              <span>{option.label}</span>
              {option.customized && (
                <Box
                  component="span"
                  aria-label={customizedLabel}
                  role="img"
                  w={6}
                  h={6}
                  bg="var(--mantine-color-success-filled)"
                  style={{ borderRadius: '50%', flex: 'none' }}
                />
              )}
            </Group>
          ),
        }))}
      />
    </Stack>
  )
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                        */
/* ------------------------------------------------------------------ */

/** Field description with an optional hint on the left and a live character count on the right. */
function countHint(length: number, max: number, hint?: string) {
  return (
    <Group component="span" justify="space-between" gap="xs" wrap="nowrap">
      <span>{hint}</span>
      <Text component="span" inherit style={{ fontVariantNumeric: 'tabular-nums', flex: 'none' }}>{`${length}/${max}`}</Text>
    </Group>
  )
}

interface ConfirmState {
  title: string
  body: string
  confirm: string
  tone: 'danger' | 'primary'
  run: () => void
}

function ConfirmModal({ state, cancel, onClose }: { state: ConfirmState | null; cancel: string; onClose: () => void }) {
  return (
    <Modal opened={state !== null} onClose={onClose} title={state?.title} size="sm" centered>
      <Stack gap="md">
        <Text size="sm">{state?.body}</Text>
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={onClose}>{cancel}</Button>
          <Button
            color={state?.tone === 'danger' ? 'danger' : undefined}
            onClick={() => { state?.run(); onClose() }}
          >
            {state?.confirm}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

function EditorHeader({
  heading,
  status,
  description,
  actions,
}: {
  heading: string
  status: ReactNode
  description?: ReactNode
  actions: ReactNode
}) {
  return (
    <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
      <Stack gap={4} maw="65ch">
        <Group gap="xs" wrap="wrap">
          <Title order={3} size="h4">{heading}</Title>
          {status}
        </Group>
        {description && <Text size="sm" c="dimmed">{description}</Text>}
      </Stack>
      <Group gap="xs" wrap="wrap">{actions}</Group>
    </Group>
  )
}

function PreviewButton({ href, label }: { href?: string; label: string }) {
  if (!href) return null
  return (
    <Button
      component="a"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      size="xs"
      variant="subtle"
      rightSection={<ExternalLink size={14} aria-hidden />}
    >
      {label}
    </Button>
  )
}

/* ------------------------------------------------------------------ */
/* About / Privacy                                                    */
/* ------------------------------------------------------------------ */

export interface StoreInfoPageEditorLabels {
  statusPublished: string
  statusBuiltIn: string
  /** Shown while the page uses the built-in text. */
  builtInNotice: string
  startFromBuiltIn: string
  resetToBuiltIn: string
  preview: string
  titleLabel: string
  introLabel: string
  bodyLabel: string
  /** Shown under the title and intro, e.g. "Leave blank to use the default." */
  blankHint: string
  replaceTitle: string
  replaceBody: string
  replaceConfirm: string
  resetTitle: string
  resetBody: string
  resetConfirm: string
  /** Dismisses a confirmation, e.g. "Back". */
  cancel: string
}

/** The built-in page text, used as placeholders and as the starting template. */
export interface StoreInfoPageDefaults {
  title: string
  intro: string
  sections: ReadonlyArray<{ title: string; body: string }>
}

export interface StoreInfoPageBodyEditorProps {
  /** Changes whenever the editor must reload `value` (language switch, template, reset). Use it as a React key. */
  resetKey: string
  label: string
  value: RichText | null
  onChange: (value: RichText | null) => void
  disabled?: boolean
}

export interface StoreInfoPageEditorProps {
  heading: string
  description?: ReactNode
  /** Language code of the entry being edited; part of the body editor reset key. */
  language: string
  value: StoreInfoPageLocale
  /** Replace the entry. `undefined` removes this language so the built-in text shows again. */
  onChange: (value: StoreInfoPageLocale | undefined) => void
  defaults: StoreInfoPageDefaults
  labels: StoreInfoPageEditorLabels
  /** Rich-text editor for the page body. Kept outside this package so hosts choose their editor. */
  renderBodyEditor: (props: StoreInfoPageBodyEditorProps) => ReactNode
  previewHref?: string
  /** Bump to force the body editor to reload, e.g. after saving or reloading from the server. */
  resetToken?: number | string
  disabled?: boolean
}

/** Editor card for one language of a store's About or Privacy page. */
export function StoreInfoPageEditor({
  heading,
  description,
  language,
  value,
  onChange,
  defaults,
  labels,
  renderBodyEditor,
  previewHref,
  resetToken = 0,
  disabled,
}: StoreInfoPageEditorProps) {
  const [revision, setRevision] = useState(0)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const customized = hasStoreInfoPageContent(value)

  function patch(next: Partial<StoreInfoPageLocale>) {
    const merged: StoreInfoPageLocale = { ...value, ...next }
    for (const key of ['title', 'intro', 'body'] as const) {
      if (merged[key] === undefined) delete merged[key]
    }
    onChange(merged)
  }

  function loadTemplate() {
    onChange({ title: defaults.title, intro: defaults.intro, body: sectionsToRichText(defaults.sections) })
    setRevision(r => r + 1)
  }

  function reset() {
    onChange(undefined)
    setRevision(r => r + 1)
  }

  const title = value.title ?? ''
  const intro = value.intro ?? ''

  return (
    <Paper withBorder p={{ base: 'md', sm: 'lg' }} radius="md">
      <Stack gap="md">
        <EditorHeader
          heading={heading}
          description={description}
          status={(
            <StatusBadge tone={customized ? 'success' : 'neutral'}>
              {customized ? labels.statusPublished : labels.statusBuiltIn}
            </StatusBadge>
          )}
          actions={(
            <>
              <Button
                size="xs"
                variant="light"
                leftSection={<FileText size={14} aria-hidden />}
                disabled={disabled}
                onClick={() => {
                  if (!customized) { loadTemplate(); return }
                  setConfirm({
                    title: labels.replaceTitle,
                    body: labels.replaceBody,
                    confirm: labels.replaceConfirm,
                    tone: 'primary',
                    run: loadTemplate,
                  })
                }}
              >
                {labels.startFromBuiltIn}
              </Button>
              {customized && (
                <Button
                  size="xs"
                  variant="default"
                  leftSection={<RotateCcw size={14} aria-hidden />}
                  disabled={disabled}
                  onClick={() => setConfirm({
                    title: labels.resetTitle,
                    body: labels.resetBody,
                    confirm: labels.resetConfirm,
                    tone: 'danger',
                    run: reset,
                  })}
                >
                  {labels.resetToBuiltIn}
                </Button>
              )}
              <PreviewButton href={previewHref} label={labels.preview} />
            </>
          )}
        />

        {!customized && (
          <Alert variant="light" color="neutral">{labels.builtInNotice}</Alert>
        )}

        <TextInput
          label={labels.titleLabel}
          description={countHint(title.length, storeInfoPageLimits.title, labels.blankHint)}
          placeholder={defaults.title}
          maxLength={storeInfoPageLimits.title}
          disabled={disabled}
          value={title}
          onChange={event => patch({ title: event.currentTarget.value || undefined })}
        />
        <Textarea
          label={labels.introLabel}
          description={countHint(intro.length, storeInfoPageLimits.intro, labels.blankHint)}
          placeholder={defaults.intro}
          maxLength={storeInfoPageLimits.intro}
          autosize
          minRows={2}
          maxRows={8}
          disabled={disabled}
          value={intro}
          onChange={event => patch({ intro: event.currentTarget.value || undefined })}
        />
        {renderBodyEditor({
          resetKey: `${language}:${resetToken}:${revision}`,
          label: labels.bodyLabel,
          value: value.body ?? null,
          onChange: body => patch({ body: body ?? undefined }),
          disabled,
        })}
      </Stack>
      <ConfirmModal state={confirm} cancel={labels.cancel} onClose={() => setConfirm(null)} />
    </Paper>
  )
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                */
/* ------------------------------------------------------------------ */

export interface StoreFaqEditorLabels {
  statusBuiltIn: string
  statusHidden: string
  statusPublished: (groups: number, questions: number) => string
  builtInNotice: string
  hiddenNotice: string
  startFromBuiltIn: string
  addGroup: string
  hideFaq: string
  resetToBuiltIn: string
  preview: string
  groupTitle: string
  /** Label for the question field at a 1-based position, e.g. "Question 2". */
  question: (position: number) => string
  answer: string
  addQuestion: string
  questionRequired: string
  answerRequired: string
  groupTitleRequired: string
  moveGroupUp: string
  moveGroupDown: string
  removeGroup: string
  moveQuestionUp: string
  moveQuestionDown: string
  removeQuestion: string
  replaceTitle: string
  replaceBody: string
  replaceConfirm: string
  hideTitle: string
  hideBody: string
  hideConfirm: string
  resetTitle: string
  resetBody: string
  resetConfirm: string
  removeGroupTitle: string
  removeGroupBody: string
  removeGroupConfirm: string
  /** Dismisses a confirmation, e.g. "Back". */
  cancel: string
}

export interface StoreFaqEditorProps {
  heading: string
  description?: ReactNode
  /** `undefined`: the built-in FAQ shows. `[]`: the FAQ is hidden. Otherwise the store's own FAQ. */
  value: StoreFaqGroup[] | undefined
  onChange: (value: StoreFaqGroup[] | undefined) => void
  defaults: readonly StoreFaqGroup[]
  labels: StoreFaqEditorLabels
  previewHref?: string
  /** Turn on after a save attempt to flag half-filled questions and untitled groups. */
  showErrors?: boolean
  disabled?: boolean
}

function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return [...list]
  const copy = [...list]
  const [item] = copy.splice(from, 1)
  copy.splice(to, 0, item)
  return copy
}

/** True when a group or question is only partly filled in, so saving would silently drop it. */
export function hasIncompleteFaqEntries(groups: readonly StoreFaqGroup[] | undefined): boolean {
  if (!groups) return false
  return groups.some(group => {
    const filledItems = group.items.filter(item => item.question.trim() || item.answer.trim())
    if (filledItems.length > 0 && !group.title.trim()) return true
    return filledItems.some(item => !item.question.trim() || !item.answer.trim())
  })
}

/** Editor card for one language of a store's FAQ. */
export function StoreFaqEditor({
  heading,
  description,
  value,
  onChange,
  defaults,
  labels,
  previewHref,
  showErrors,
  disabled,
}: StoreFaqEditorProps) {
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const customized = value !== undefined
  const groups = value ?? []
  const questionCount = groups.reduce((sum, group) => sum + group.items.length, 0)
  const hasContent = groups.some(group => group.title.trim() || group.items.some(item => item.question.trim() || item.answer.trim()))

  const cloneDefaults = () => defaults.map(group => ({ title: group.title, items: group.items.map(item => ({ ...item })) }))
  const emptyGroup = (): StoreFaqGroup => ({ title: '', items: [{ question: '', answer: '' }] })

  function guarded(state: Omit<ConfirmState, 'run'>, run: () => void) {
    if (!hasContent) { run(); return }
    setConfirm({ ...state, run })
  }

  function setGroup(index: number, next: StoreFaqGroup) {
    onChange(groups.map((group, i) => (i === index ? next : group)))
  }

  const status = !customized
    ? <StatusBadge tone="neutral">{labels.statusBuiltIn}</StatusBadge>
    : groups.length === 0
      ? <StatusBadge tone="warning">{labels.statusHidden}</StatusBadge>
      : <StatusBadge tone="success">{labels.statusPublished(groups.length, questionCount)}</StatusBadge>

  return (
    <Paper withBorder p={{ base: 'md', sm: 'lg' }} radius="md">
      <Stack gap="md">
        <EditorHeader
          heading={heading}
          description={description}
          status={status}
          actions={(
            <>
              <Button
                size="xs"
                variant="light"
                leftSection={<FileText size={14} aria-hidden />}
                disabled={disabled}
                onClick={() => guarded(
                  { title: labels.replaceTitle, body: labels.replaceBody, confirm: labels.replaceConfirm, tone: 'primary' },
                  () => onChange(cloneDefaults()),
                )}
              >
                {labels.startFromBuiltIn}
              </Button>
              {customized && groups.length > 0 && (
                <Button
                  size="xs"
                  variant="subtle"
                  color="warning"
                  leftSection={<EyeOff size={14} aria-hidden />}
                  disabled={disabled}
                  onClick={() => guarded(
                    { title: labels.hideTitle, body: labels.hideBody, confirm: labels.hideConfirm, tone: 'danger' },
                    () => onChange([]),
                  )}
                >
                  {labels.hideFaq}
                </Button>
              )}
              {customized && (
                <Button
                  size="xs"
                  variant="default"
                  leftSection={<RotateCcw size={14} aria-hidden />}
                  disabled={disabled}
                  onClick={() => guarded(
                    { title: labels.resetTitle, body: labels.resetBody, confirm: labels.resetConfirm, tone: 'danger' },
                    () => onChange(undefined),
                  )}
                >
                  {labels.resetToBuiltIn}
                </Button>
              )}
              <PreviewButton href={previewHref} label={labels.preview} />
            </>
          )}
        />

        {!customized && (
          <Alert variant="light" color="neutral">
            <Stack gap="sm" align="flex-start">
              <Text size="sm">{labels.builtInNotice}</Text>
              <Group gap="xs" wrap="wrap">
                <Button size="xs" variant="default" leftSection={<Plus size={14} aria-hidden />} disabled={disabled} onClick={() => onChange([emptyGroup()])}>
                  {labels.addGroup}
                </Button>
                <Button size="xs" variant="subtle" color="warning" leftSection={<EyeOff size={14} aria-hidden />} disabled={disabled} onClick={() => onChange([])}>
                  {labels.hideFaq}
                </Button>
              </Group>
            </Stack>
          </Alert>
        )}

        {customized && groups.length === 0 && (
          <Alert variant="light" color="warning">
            <Stack gap="sm" align="flex-start">
              <Text size="sm">{labels.hiddenNotice}</Text>
              <Button size="xs" variant="default" leftSection={<Plus size={14} aria-hidden />} disabled={disabled} onClick={() => onChange([emptyGroup()])}>
                {labels.addGroup}
              </Button>
            </Stack>
          </Alert>
        )}

        {groups.map((group, gi) => {
          const groupFilled = group.items.some(item => item.question.trim() || item.answer.trim())
          return (
            <Paper key={gi} withBorder radius="md" p="md" bg="var(--mantine-color-body)">
              <Stack gap="sm">
                <Group align="flex-start" wrap="nowrap" gap="xs">
                  <TextInput
                    flex={1}
                    label={labels.groupTitle}
                    maxLength={storeFaqLimits.groupTitle}
                    disabled={disabled}
                    value={group.title}
                    error={showErrors && groupFilled && !group.title.trim() ? labels.groupTitleRequired : undefined}
                    onChange={event => setGroup(gi, { ...group, title: event.currentTarget.value })}
                  />
                  <Group gap={4} wrap="nowrap" mt={25}>
                    <Tooltip label={labels.moveGroupUp} withArrow>
                      <ActionIcon variant="default" disabled={disabled || gi === 0} aria-label={labels.moveGroupUp} onClick={() => onChange(moveItem(groups, gi, gi - 1))}>
                        <ArrowUp size={14} aria-hidden />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label={labels.moveGroupDown} withArrow>
                      <ActionIcon variant="default" disabled={disabled || gi === groups.length - 1} aria-label={labels.moveGroupDown} onClick={() => onChange(moveItem(groups, gi, gi + 1))}>
                        <ArrowDown size={14} aria-hidden />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label={labels.removeGroup} withArrow>
                      <ActionIcon
                        variant="subtle"
                        color="danger"
                        disabled={disabled}
                        aria-label={labels.removeGroup}
                        onClick={() => {
                          const run = () => onChange(groups.filter((_, i) => i !== gi))
                          if (!groupFilled && !group.title.trim()) { run(); return }
                          setConfirm({ title: labels.removeGroupTitle, body: labels.removeGroupBody, confirm: labels.removeGroupConfirm, tone: 'danger', run })
                        }}
                      >
                        <Trash2 size={14} aria-hidden />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                </Group>

                <Stack gap="xs" pl={{ base: 0, sm: 'md' }} style={{ borderInlineStart: '2px solid var(--mantine-color-default-border)' }}>
                  {group.items.map((item, qi) => {
                    const partial = Boolean(item.question.trim() || item.answer.trim())
                    const setItem = (patch: Partial<typeof item>) =>
                      setGroup(gi, { ...group, items: group.items.map((current, i) => (i === qi ? { ...current, ...patch } : current)) })
                    return (
                      <Stack key={qi} gap={6} pl={{ base: 0, sm: 'sm' }}>
                        <Group align="flex-start" wrap="nowrap" gap="xs">
                          <TextInput
                            flex={1}
                            size="sm"
                            label={labels.question(qi + 1)}
                            maxLength={storeFaqLimits.question}
                            disabled={disabled}
                            value={item.question}
                            error={showErrors && partial && !item.question.trim() ? labels.questionRequired : undefined}
                            onChange={event => setItem({ question: event.currentTarget.value })}
                          />
                          <Group gap={4} wrap="nowrap" mt={25}>
                            <ActionIcon variant="default" size="md" disabled={disabled || qi === 0} aria-label={labels.moveQuestionUp} onClick={() => setGroup(gi, { ...group, items: moveItem(group.items, qi, qi - 1) })}>
                              <ArrowUp size={13} aria-hidden />
                            </ActionIcon>
                            <ActionIcon variant="default" size="md" disabled={disabled || qi === group.items.length - 1} aria-label={labels.moveQuestionDown} onClick={() => setGroup(gi, { ...group, items: moveItem(group.items, qi, qi + 1) })}>
                              <ArrowDown size={13} aria-hidden />
                            </ActionIcon>
                            <ActionIcon variant="subtle" color="danger" size="md" disabled={disabled} aria-label={labels.removeQuestion} onClick={() => setGroup(gi, { ...group, items: group.items.filter((_, i) => i !== qi) })}>
                              <Trash2 size={13} aria-hidden />
                            </ActionIcon>
                          </Group>
                        </Group>
                        <Textarea
                          size="sm"
                          label={labels.answer}
                          description={countHint(item.answer.length, storeFaqLimits.answer)}
                          inputWrapperOrder={['label', 'input', 'description', 'error']}
                          maxLength={storeFaqLimits.answer}
                          autosize
                          minRows={2}
                          maxRows={10}
                          disabled={disabled}
                          value={item.answer}
                          error={showErrors && partial && !item.answer.trim() ? labels.answerRequired : undefined}
                          onChange={event => setItem({ answer: event.currentTarget.value })}
                        />
                      </Stack>
                    )
                  })}
                </Stack>

                {group.items.length < storeFaqLimits.items && (
                  <Group>
                    <Button
                      size="compact-sm"
                      variant="subtle"
                      leftSection={<Plus size={14} aria-hidden />}
                      disabled={disabled}
                      onClick={() => setGroup(gi, { ...group, items: [...group.items, { question: '', answer: '' }] })}
                    >
                      {labels.addQuestion}
                    </Button>
                  </Group>
                )}
              </Stack>
            </Paper>
          )
        })}

        {customized && groups.length > 0 && groups.length < storeFaqLimits.groups && (
          <Button
            variant="default"
            leftSection={<Plus size={15} aria-hidden />}
            disabled={disabled}
            onClick={() => onChange([...groups, emptyGroup()])}
            style={{ borderStyle: 'dashed' }}
          >
            {labels.addGroup}
          </Button>
        )}
      </Stack>
      <ConfirmModal state={confirm} cancel={labels.cancel} onClose={() => setConfirm(null)} />
    </Paper>
  )
}
