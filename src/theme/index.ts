import type { MantineColorsTuple, MantineThemeOverride } from '@mantine/core'

/** Accessible high-contrast color palettes shared across Misebako and Noren stores. */
export const misebakoColors: Record<'teal' | 'orange' | 'green', MantineColorsTuple> = {
  teal: ['#e6fcf5', '#c3fae8', '#96f2d7', '#63e6be', '#38d9a9', '#20c997', '#12b886', '#0ca678', '#077353', '#055c42'],
  orange: ['#fff4e6', '#ffe8cc', '#ffd8a8', '#ffc078', '#ffa94d', '#ff922b', '#fd7e14', '#f76707', '#c2410c', '#9a3412'],
  green: ['#ebfbee', '#d3f9d8', '#b2f2bb', '#8ce99a', '#69db7c', '#51cf66', '#40c057', '#37b24d', '#217a32', '#195f27'],
}

/** Build a Mantine theme override preconfigured with Misebako accessibility and palette defaults. */
export function createMisebakoTheme(overrides?: MantineThemeOverride): MantineThemeOverride {
  return {
    respectReducedMotion: true,
    defaultRadius: 'md',
    primaryShade: { light: 8, dark: 8 },
    ...overrides,
    colors: {
      ...misebakoColors,
      ...overrides?.colors,
    },
  }
}

/** Default Mantine theme preset for Misebako main stores. */
export const misebakoTheme: MantineThemeOverride = createMisebakoTheme()

/** Mantine theme preset for Noren reseller stores (teal primary accent). */
export const norenTheme: MantineThemeOverride = createMisebakoTheme({
  primaryColor: 'teal',
})
