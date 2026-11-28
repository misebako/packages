'use client'

import {
  useEffect,
  useId,
  useRef,
  type ChangeEvent,
  type ClipboardEvent,
  type FocusEvent,
  type KeyboardEvent,
} from 'react'
import { Box, Group, Input } from '@mantine/core'

export interface OtpCodeInputProps {
  value: string
  onChange: (value: string) => void
  onComplete?: (value: string) => void
  length?: number
  label?: string
  digitLabel?: (index: number, length: number) => string
  description?: string
  error?: string
  name?: string
  required?: boolean
  disabled?: boolean
  autoFocus?: boolean
}

/** Accessible segmented numeric OTP code input with paste and one-time-code autofill support. */
export function OtpCodeInput({
  value,
  onChange,
  onComplete,
  length = 6,
  label,
  digitLabel,
  description,
  error,
  name,
  required,
  disabled,
  autoFocus,
}: OtpCodeInputProps) {
  const id = useId()
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const clean = value.replace(/\D/g, '').slice(0, length)
  const chars = Array.from({ length }, (_, index) => clean[index] ?? '')

  useEffect(() => {
    if (autoFocus && !disabled) {
      refs.current[0]?.focus()
    }
  }, [autoFocus, disabled])

  function emit(next: string, focusIndex?: number) {
    const normalized = next.replace(/\D/g, '').slice(0, length)
    onChange(normalized)
    if (typeof focusIndex === 'number') {
      const clamped = Math.max(0, Math.min(length - 1, focusIndex))
      requestAnimationFrame(() => refs.current[clamped]?.focus())
    }
    if (normalized.length === length) onComplete?.(normalized)
  }

  function handleChange(index: number, raw: string) {
    const digits = raw.replace(/\D/g, '')
    if (!digits) {
      const next = chars.slice()
      next[index] = ''
      emit(next.join(''))
      return
    }
    if (digits.length > 1) {
      const next = chars.slice()
      const start = digits.length >= length ? 0 : index
      for (let i = 0; i < digits.length && start + i < length; i++) {
        next[start + i] = digits[i]
      }
      const joined = next.join('')
      emit(joined, Math.min(length - 1, start + digits.length))
      return
    }
    const next = chars.slice()
    next[index] = digits[0]
    emit(next.join(''), index < length - 1 ? index + 1 : index)
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '')
    if (!pasted) return
    event.preventDefault()
    const next = chars.slice()
    const start = pasted.length >= length ? 0 : index
    for (let i = 0; i < pasted.length && start + i < length; i++) {
      next[start + i] = pasted[i]
    }
    emit(next.join(''), Math.min(length - 1, start + pasted.length))
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace') {
      if (chars[index]) {
        event.preventDefault()
        const next = chars.slice()
        next[index] = ''
        emit(next.join(''), index)
      } else if (index > 0) {
        event.preventDefault()
        const next = chars.slice()
        next[index - 1] = ''
        emit(next.join(''), index - 1)
      }
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      refs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowRight' && index < length - 1) {
      event.preventDefault()
      refs.current[index + 1]?.focus()
    }
  }

  return (
    <Input.Wrapper id={id} label={label} description={description} error={error} required={required}>
      {name && <input type="hidden" name={name} value={clean} />}
      <Group gap="xs" wrap="nowrap" mt={4}>
        {chars.map((char, index) => (
          <Box
            key={index}
            component="input"
            ref={(el: HTMLInputElement | null) => { refs.current[index] = el }}
            id={index === 0 ? id : `${id}-${index}`}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={
              index === 0
                ? (label ? undefined : (digitLabel ? digitLabel(1, length) : `1/${length}`))
                : (digitLabel ? digitLabel(index + 1, length) : (label ? `${label} (${index + 1}/${length})` : `${index + 1}/${length}`))
            }
            value={char}
            disabled={disabled}
            required={required && index === 0}
            pattern={required && index === 0 ? '[0-9]' : undefined}
            onChange={(event: ChangeEvent<HTMLInputElement>) => handleChange(index, event.currentTarget.value)}
            onPaste={(event: ClipboardEvent<HTMLInputElement>) => handlePaste(index, event)}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => handleKeyDown(index, event)}
            onFocus={(event: FocusEvent<HTMLInputElement>) => event.currentTarget.select()}
            style={{
              width: '100%',
              minWidth: 0,
              height: '2.75rem',
              flex: '1 1 0',
              maxWidth: '3.75rem',
              textAlign: 'center',
              fontSize: '1.125rem',
              fontWeight: 600,
              fontFamily: 'var(--mantine-font-family-monospace)',
              fontVariantNumeric: 'tabular-nums',
              borderRadius: 'var(--mantine-radius-default)',
              border: `1px solid ${
                error
                  ? 'var(--misebako-error-border, var(--mantine-color-error))'
                  : char
                    ? 'var(--misebako-focus-border, var(--mantine-primary-color-filled))'
                    : 'var(--mantine-color-default-border)'
              }`,
              backgroundColor: disabled ? 'var(--mantine-color-disabled)' : 'var(--mantine-color-body)',
              color: 'var(--mantine-color-text)',
              outlineOffset: '2px',
              transition: 'border-color 120ms ease',
            }}
          />
        ))}
      </Group>
    </Input.Wrapper>
  )
}
