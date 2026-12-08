import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it } from 'vitest'
import zhCN from '@misebako/i18n/zh-CN'
import type { ResellerRefundOptionsResponse } from '@misebako/sdk/schemas'
import { MisebakoMessagesProvider } from '../src/primitives/messages.js'
import {
  ItemRefundPicker,
  maskRefundItemHint,
  refundSelectionTotal,
  selectableRefundItems,
  type ItemRefundPickerProps,
} from '../src/orders/item-refund.js'
import { DeliveryCodeList } from '../src/orders/delivery-codes.js'
import { misebakoTheme } from '../src/theme/index.js'

const render = (node: ReactNode) => renderToStaticMarkup(createElement(MantineProvider, { theme: misebakoTheme, children: node }))
const noop = () => undefined
const picker = (props: Partial<ItemRefundPickerProps>) =>
  createElement(ItemRefundPicker, { options: undefined, locale: 'en-US', onRefund: noop, onBack: noop, ...props })

const options: ResellerRefundOptionsResponse = {
  mode: 'items', currency: 'USD', quantity: 5, checked: true, lastDeclined: false, refundedMinor: '400',
  items: [
    { index: 0, state: 'available', amountMinor: '400' },
    { index: 1, state: 'used', amountMinor: '400' },
    { index: 2, state: 'available', amountMinor: '400' },
    { index: 3, state: 'refunded', amountMinor: '400' },
    { index: 4, state: 'in_use', amountMinor: '400' },
  ],
}

describe('ItemRefundPicker', () => {
  it('offers only unused items, ticked by default, with a live total', () => {
    expect(selectableRefundItems(options)).toEqual([0, 2])
    expect(refundSelectionTotal(options, [0, 2])).toBe(800n)
    expect(maskRefundItemHint('ABCD-EFGH-7Q2K')).toBe('••••7Q2K')
    expect(maskRefundItemHint('7Q2K')).toBe('7Q2K')

    const html = render(picker({ options, itemHints: ['••••AAAA', '••••BBBB'] }))
    expect(html).toContain('Choose Items to Refund')
    expect(html).toContain('Item 1')
    expect(html).toContain('••••AAAA')
    expect(html).toContain('Used')
    expect(html).toContain('In Use')
    expect(html).toContain('Refunded')
    expect(html).toContain('USD 8.00 will be refunded to your balance.')
    expect(html).not.toContain('Select All')
    expect(html.match(/type="checkbox"[^>]*checked=""/g)).toHaveLength(2)
  })

  it('covers loading, failed lookup, nothing left, closed, decline, and unchecked states', () => {
    expect(render(picker({}))).toContain('Checking your items.')
    const failed = render(picker({ failed: true }))
    expect(failed).toContain('every item not refunded yet will be refunded')
    expect(failed).toContain('>Refund<')
    const none = render(picker({ options: { ...options, mode: 'none', items: [] } }))
    expect(none).toContain('nothing left to refund')
    expect(none).not.toContain('>Refund<')
    expect(render(picker({ options: { ...options, mode: 'none', blocked: 'closed', items: [] } }))).toContain('be refunded again. Contact support')
    const declined = render(picker({ options: { ...options, lastDeclined: true, checked: false } }))
    expect(declined).toContain('nothing was refunded. Try again with the remaining items.')
    expect(declined).toContain('Unable to check which items were used.')
  })

  it('confirms a single item without a picker and shows Select All for longer lists', () => {
    const single = render(picker({ options: { ...options, mode: 'order', quantity: 1, items: [{ index: 0, state: 'available', amountMinor: '900' }] } }))
    expect(single).not.toContain('type="checkbox"')
    expect(single).toContain('USD 9.00 will be refunded to your balance.')
    // Static hints and notices must not take role="alert"; only submission errors do.
    expect(single).not.toContain('role="alert"')
    expect(render(picker({ options: { ...options, mode: 'order', quantity: 1, items: [{ index: 0, state: 'available', amountMinor: '900' }] }, error: 'Try again' }))).toContain('role="alert"')
    const many = { ...options, items: Array.from({ length: 10 }, (_, index) => ({ index, state: 'available' as const, amountMinor: '100' })) }
    const html = render(picker({ options: many }))
    expect(html).toContain('Select All')
    expect(html).toContain('Clear')
    expect(html).toContain('USD 10.00')
  })

  it('uses shared Chinese copy from the messages provider', () => {
    const html = render(createElement(MisebakoMessagesProvider, { messages: zhCN, children: picker({ options, locale: 'zh-CN' }) }))
    expect(html).toContain('选择要退款的内容')
    expect(html).toContain('第 1 项')
    expect(html).toContain('已使用')
  })
})

describe('DeliveryCodeList refund states', () => {
  it('strikes refunded items and leaves them out of bulk copy and download', () => {
    const el = DeliveryCodeList({ items: ['A', 'B', 'C'], copyAllLabel: 'Copy All', downloadLabel: 'Download', refundedItems: [1], pendingItems: [2] })
    const html = render(el)
    expect(html).toContain('line-through')
    expect(html).toContain('Refunded')
    expect(html).toContain('Refund Pending')
    expect(JSON.stringify(el)).toContain('A\\nC')
    const onlyOne = render(DeliveryCodeList({ items: ['A', 'B'], copyAllLabel: 'Copy All', refundedItems: [1] }))
    expect(onlyOne).not.toContain('Copy All')
  })
})
