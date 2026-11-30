import type { MantineColorsTuple, MantineThemeComponents, MantineThemeOverride } from '@mantine/core'

/** Accessible high-contrast color palettes shared across Misebako and Noren stores. */
export const misebakoColors: Record<'teal' | 'orange' | 'green', MantineColorsTuple> = {
  teal: ['#e6fcf5', '#c3fae8', '#96f2d7', '#63e6be', '#38d9a9', '#20c997', '#12b886', '#0ca678', '#077353', '#055c42'],
  orange: ['#fff4e6', '#ffe8cc', '#ffd8a8', '#ffc078', '#ffa94d', '#ff922b', '#fd7e14', '#f76707', '#c2410c', '#9a3412'],
  green: ['#ebfbee', '#d3f9d8', '#b2f2bb', '#8ce99a', '#69db7c', '#51cf66', '#40c057', '#37b24d', '#217a32', '#195f27'],
}

const overlayProps = { backgroundOpacity: 0.48, blur: 3 }

/**
 * Shared dialog and tooltip chrome, styled by the `misebako-modal-*` rules in `styles.css`.
 * Plain objects instead of `Component.extend()` so the theme stays importable from server components.
 */
export const misebakoComponents: MantineThemeComponents = {
  Modal: {
    defaultProps: {
      centered: true,
      radius: 'lg',
      padding: 'lg',
      overlayProps,
      transitionProps: { transition: 'pop', duration: 160 },
    },
    classNames: {
      content: 'misebako-modal-content',
      header: 'misebako-modal-header',
      title: 'misebako-modal-title',
      body: 'misebako-modal-body',
    },
  },
  Drawer: {
    defaultProps: { overlayProps },
    classNames: { title: 'misebako-modal-title' },
  },
  Tooltip: { defaultProps: { withArrow: true, arrowSize: 6 } },
}

/** Build a Mantine theme override preconfigured with Misebako accessibility, palette and dialog defaults. */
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
    components: {
      ...misebakoComponents,
      ...overrides?.components,
    },
  }
}

/** Default Mantine theme preset shared by Misebako main stores and Noren reseller stores. */
export const misebakoTheme: MantineThemeOverride = createMisebakoTheme()

/**
 * Theme preset for Noren reseller stores. Identical to `misebakoTheme` so reseller storefronts
 * match the main store; kept as a separate export for existing imports.
 */
export const norenTheme: MantineThemeOverride = misebakoTheme
