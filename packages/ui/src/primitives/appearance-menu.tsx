'use client'

import { ActionIcon, Box, isMantineColorScheme, Menu, useMantineColorScheme } from '@mantine/core'
import { Moon, Sun } from 'lucide-react'
import { useOptionalMisebakoMessages } from './messages.js'

export interface AppearanceMenuLabels {
  title: string
  auto: string
  light: string
  dark: string
}

export interface AppearanceMenuProps {
  labels?: Partial<AppearanceMenuLabels>
}

/** Shared color-scheme switcher backed by the Mantine provider. */
export function AppearanceMenu({ labels }: AppearanceMenuProps = {}) {
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  const shared = useOptionalMisebakoMessages()?.appearance
  const resolved: AppearanceMenuLabels = {
    title: labels?.title ?? shared?.title ?? 'Appearance',
    auto: labels?.auto ?? shared?.auto ?? 'System',
    light: labels?.light ?? shared?.light ?? 'Light',
    dark: labels?.dark ?? shared?.dark ?? 'Dark',
  }

  return (
    <Menu position="bottom-end" width="max-content" styles={{ dropdown: { minWidth: 160 } }} returnFocus>
      <Menu.Target>
        <ActionIcon
          size="input-sm"
          variant="subtle"
          color="gray"
          aria-label={resolved.title}
          title={resolved.title}
        >
          <Box component={Sun} size={20} darkHidden aria-hidden="true" />
          <Box component={Moon} size={20} lightHidden aria-hidden="true" />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.RadioGroup
          value={colorScheme}
          onChange={value => {
            if (isMantineColorScheme(value)) setColorScheme(value)
          }}
        >
          {(['auto', 'light', 'dark'] as const).map(value => (
            <Menu.RadioItem key={value} value={value} closeMenuOnClick>
              {resolved[value]}
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      </Menu.Dropdown>
    </Menu>
  )
}
