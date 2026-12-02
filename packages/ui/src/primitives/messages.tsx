'use client'

import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { SharedBuyerMessages, TranslationPatch } from '@misebako/i18n'
import { overlayMessages } from '@misebako/i18n/overlay'

const MisebakoMessagesContext = createContext<SharedBuyerMessages | null>(null)

export interface MisebakoMessagesProviderProps {
  /** Locale bundle imported from `@misebako/i18n/en-US`, `@misebako/i18n/zh-CN`, or `@misebako/i18n/zh-HK`. */
  messages: SharedBuyerMessages
  /** Optional partial overrides merged over `messages` without mutating it. */
  overrides?: TranslationPatch<SharedBuyerMessages> | null
  children: ReactNode
}

/**
 * Provides default localized labels to shared `@misebako/ui` components.
 * Components still accept explicit `labels` props to override individual fields or work without a provider.
 */
export function MisebakoMessagesProvider({ messages, overrides, children }: MisebakoMessagesProviderProps) {
  const value = useMemo(
    () => (overrides ? overlayMessages(messages, overrides) : messages),
    [messages, overrides],
  )
  return (
    <MisebakoMessagesContext.Provider value={value}>
      {children}
    </MisebakoMessagesContext.Provider>
  )
}

/** Read the active shared messages, or `null` when rendered outside `MisebakoMessagesProvider`. */
export function useOptionalMisebakoMessages(): SharedBuyerMessages | null {
  return useContext(MisebakoMessagesContext)
}

/** Read the active shared messages; throws when rendered outside `MisebakoMessagesProvider`. */
export function useMisebakoMessages(): SharedBuyerMessages {
  const ctx = useContext(MisebakoMessagesContext)
  if (!ctx) throw new Error('MisebakoMessagesProvider is required')
  return ctx
}
