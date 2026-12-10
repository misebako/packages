import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MantineProvider } from '@mantine/core'
import { enUS } from '@misebako/i18n/en-US'
import { OrderFilterChips, OrderFilters, orderFilterCount } from '../src/orders/order-filters.js'

describe('OrderFilters', () => {
  it('counts active filters with a custom range counted once', () => {
    expect(orderFilterCount({})).toBe(0)
    expect(orderFilterCount({ date: 'custom', from: '2026-04-01', to: '2026-04-05' })).toBe(1)
    expect(orderFilterCount({ date: '30d', category: 'cards', delivery: 'code', by: 'me' })).toBe(4)
  })

  it('renders trigger and chips without native date inputs', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <OrderFilters
          value={{ date: 'custom', from: '2026-04-01', to: '2026-04-05' }}
          choices={{ categories: [], deliveries: [], placedBy: false }}
          labels={enUS.orders.filters}
          today="2026-04-15"
          locale="en-US"
          onApply={() => undefined}
        />
        <OrderFilterChips
          value={{ date: 'custom', from: '2026-04-01', to: '2026-04-05' }}
          choices={{ categories: [], deliveries: [], placedBy: false }}
          labels={enUS.orders.filters}
          href={() => '/workspace/orders'}
        />
      </MantineProvider>,
    )
    expect(html).not.toContain('type="date"')
    expect(html).toContain('Filter')
    expect(html).toContain('2026-04-01 – 2026-04-05')
  })
})
