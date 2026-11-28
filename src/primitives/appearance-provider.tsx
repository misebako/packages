'use client'

import { localStorageColorSchemeManager, MantineProvider, type MantineColorSchemeManager, type MantineProviderProps } from '@mantine/core'
import { useEffect, useState } from 'react'
import { misebakoTheme } from '../theme/index.js'

const storageKey = 'mantine-color-scheme-value'

function createAppearanceManager(): MantineColorSchemeManager {
  const storage = localStorageColorSchemeManager({ key: storageKey })
  let applyingExternalChange = false
  let onStorage: ((event: StorageEvent) => void) | undefined
  return {
    ...storage,
    set(value) {
      if (!applyingExternalChange) storage.set(value)
    },
    subscribe(update) {
      const readCurrentPreference = () => {
        applyingExternalChange = true
        try { update(storage.get('auto')) } finally { applyingExternalChange = false }
      }
      onStorage = event => {
        if ((event.key === storageKey || event.key === null) && event.storageArea === window.localStorage) readCurrentPreference()
      }
      window.addEventListener('storage', onStorage)
      readCurrentPreference()
    },
    unsubscribe() {
      if (onStorage) window.removeEventListener('storage', onStorage)
    },
  }
}

export interface AppearanceProviderProps extends Pick<MantineProviderProps, 'children' | 'theme'> {
  legacyCookieName?: string
}

export function AppearanceProvider({ children, theme = misebakoTheme, legacyCookieName }: AppearanceProviderProps) {
  const [manager] = useState(createAppearanceManager)
  useEffect(() => {
    if (legacyCookieName) document.cookie = `${encodeURIComponent(legacyCookieName)}=; Max-Age=0; Path=/; SameSite=Lax`
  }, [legacyCookieName])
  return <MantineProvider theme={theme} defaultColorScheme="auto" colorSchemeManager={manager}>{children}</MantineProvider>
}
