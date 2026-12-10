import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MantineProvider } from '@mantine/core'
import { zhCN } from '@misebako/i18n/zh-CN'
import { AutoRefreshToggle } from '../src/primitives/auto-refresh.js'
import { MisebakoMessagesProvider } from '../src/primitives/messages.js'

describe('AutoRefreshToggle', () => {
  it('uses the shared label, and an explicit label wins', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <MisebakoMessagesProvider messages={zhCN}>
          <AutoRefreshToggle enabled onChange={() => undefined} />
        </MisebakoMessagesProvider>
        <AutoRefreshToggle enabled={false} onChange={() => undefined} label="Live" />
        <AutoRefreshToggle enabled onChange={() => undefined} />
      </MantineProvider>,
    )
    expect(html).toContain('自动刷新')
    expect(html).toContain('Live')
    expect(html).toContain('Auto Refresh')
  })

  it('renders an inline spinner slot only when checking is passed', () => {
    const linked = renderToStaticMarkup(
      <MantineProvider>
        <AutoRefreshToggle enabled onChange={() => undefined} />
      </MantineProvider>,
    )
    const standalone = renderToStaticMarkup(
      <MantineProvider>
        <AutoRefreshToggle enabled checking onChange={() => undefined} />
      </MantineProvider>,
    )
    expect(linked).not.toContain('mantine-Loader-root')
    expect(standalone).toContain('mantine-Loader-root')
  })
})
