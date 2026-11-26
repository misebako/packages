'use client'

import { ActionIcon, Box, isMantineColorScheme, Menu, useMantineColorScheme } from '@mantine/core'
import { Moon, Sun } from 'lucide-react'

export interface AppearanceMenuProps {
  cookieName: string
  labels: {
    title: string
    auto: string
    light: string
    dark: string
  }
}

/** Shared color-scheme switcher with instant transition suppression and cookie persistence. */
export function AppearanceMenu({ cookieName, labels }: AppearanceMenuProps) {
  const { colorScheme, setColorScheme } = useMantineColorScheme()

  return (
    <Menu position="bottom-end" width={160} returnFocus>
      <Menu.Target>
        <ActionIcon
          size="input-sm"
          variant="subtle"
          color="gray"
          aria-label={labels.title}
          title={labels.title}
        >
          <Box component={Sun} size={20} darkHidden aria-hidden="true" />
          <Box component={Moon} size={20} lightHidden aria-hidden="true" />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.RadioGroup
          value={colorScheme}
          onChange={value => {
            if (!isMantineColorScheme(value)) return
            document.cookie = `${cookieName}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`
            const root = document.documentElement
            root.classList.add('theme-switching')
            void root.offsetHeight
            setColorScheme(value)
            requestAnimationFrame(() => {
              requestAnimationFrame(() => root.classList.remove('theme-switching'))
            })
          }}
        >
          {(['auto', 'light', 'dark'] as const).map(value => (
            <Menu.RadioItem key={value} value={value} closeMenuOnClick>
              {labels[value]}
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      </Menu.Dropdown>
    </Menu>
  )
}
