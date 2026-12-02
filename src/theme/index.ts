import { DEFAULT_THEME, type MantineColorsTuple, type MantineThemeComponents, type MantineThemeOverride } from '@mantine/core'

/** Accessible high-contrast color palettes shared across Misebako and Noren stores. */
export const misebakoColors: Record<'teal' | 'orange' | 'green', MantineColorsTuple> = {
  teal: ['#e6fcf5', '#c3fae8', '#96f2d7', '#63e6be', '#38d9a9', '#20c997', '#12b886', '#0ca678', '#077353', '#055c42'],
  orange: ['#fff4e6', '#ffe8cc', '#ffd8a8', '#ffc078', '#ffa94d', '#ff922b', '#fd7e14', '#f76707', '#c2410c', '#9a3412'],
  green: ['#ebfbee', '#d3f9d8', '#b2f2bb', '#8ce99a', '#69db7c', '#51cf66', '#40c057', '#37b24d', '#217a32', '#195f27'],
}

/**
 * The brand (accent) color. It means "you can act on this": filled buttons, links,
 * focus rings, the selected option. Static content and status never use it.
 */
export const misebakoAccent = 'blue'

/**
 * What a color means. Each tone is registered as a theme color, so every Mantine
 * component takes it by name: `<Alert color="warning">`, `<Badge color="success">`,
 * `<Text c="danger">`. Pick the tone for what the UI says, never a hue for how it looks.
 *
 * - `success`: finished well (delivered, credited, active, in stock)
 * - `progress`: moving forward, nothing to do yet (processing, awaiting payment)
 * - `warning`: needs attention or a decision (expired, needs input, irreversible step)
 * - `danger`: failed, blocked, or destructive (errors, declined, delete)
 * - `neutral`: closed or inactive (released, archived, sold out)
 * - `info`: neutral guidance or a descriptive tag (a tip, a source, a channel)
 * - `promo`: a price advantage (sale, exclusive or member price)
 */
export type MisebakoTone = 'success' | 'progress' | 'warning' | 'danger' | 'neutral' | 'info' | 'promo'

/** The hue behind each tone. Every hue is at least 20° from the others and from the accent. */
export const misebakoToneHues: Record<MisebakoTone, string> = {
  success: 'teal',
  progress: 'violet',
  warning: 'orange',
  danger: 'red',
  neutral: 'gray',
  info: 'cyan',
  promo: 'grape',
}

const palette: Record<string, MantineColorsTuple> = { ...DEFAULT_THEME.colors, ...misebakoColors }

/**
 * Tones as plain color tuples (not `virtualColor`), so the theme survives being
 * serialized from a server layout into the client `MantineProvider`.
 */
export const misebakoToneColors = Object.fromEntries(
  Object.entries(misebakoToneHues).map(([tone, hue]) => [tone, palette[hue]]),
) as Record<MisebakoTone, MantineColorsTuple>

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

/**
 * Build a Mantine theme override preconfigured with Misebako accessibility, palette, tone and dialog defaults.
 *
 * Size and shape rules: one corner radius (`md`) for controls and cards, `lg` for dialogs; controls keep
 * Mantine's size scale, and `styles.css` lifts every control to a 44px touch target on coarse pointers.
 */
export function createMisebakoTheme(overrides?: MantineThemeOverride): MantineThemeOverride {
  return {
    respectReducedMotion: true,
    primaryColor: misebakoAccent,
    defaultRadius: 'md',
    primaryShade: { light: 8, dark: 8 },
    ...overrides,
    colors: {
      ...misebakoColors,
      ...misebakoToneColors,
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
