import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it } from 'vitest'
import enUS from '@misebako/i18n/en-US'
import zhHK from '@misebako/i18n/zh-HK'
import {
  NotificationSettings,
  notificationRow,
  type NotificationSettingsProps,
} from '../src/primitives/notification-settings.js'
import { misebakoTheme } from '../src/theme/index.js'

const render = (node: ReactNode) => renderToStaticMarkup(createElement(MantineProvider, { theme: misebakoTheme, children: node }))
const labels = enUS.notifications
const settings = (props: Partial<NotificationSettingsProps>) => createElement(NotificationSettings, {
  labels,
  email: 'buyer@example.com',
  mailEnabled: true,
  preferences: {},
  onChange: async (key, enabled) => ({ [key]: enabled }),
  ...props,
})

describe('NotificationSettings', () => {
  it('builds switch rows for preferences and lock rows for emails that are always sent', () => {
    expect(notificationRow(labels, 'order_updates')).toMatchObject({ title: 'Order Updates', preference: 'order_updates' })
    expect(notificationRow(labels, 'withdrawal_resolved')).toMatchObject({ title: 'Withdrawal Updates', locked: true })
    expect(notificationRow(labels, 'withdrawal_resolved').preference).toBeUndefined()
    expect(notificationRow(zhHK.notifications, 'gift_card_redeemed').title).toBe('禮品卡兌換')
  })

  it('shows where emails go and each switch with its state', () => {
    const html = render(settings({ preferences: { order_updates: false } }))
    expect(html).toContain('Sent to buyer@example.com')
    expect(html).toContain('Order Confirmations')
    expect(html).toContain('When an item needs your action, is delivered, closed, or refunded.')
    expect(html.match(/type="checkbox"/g)).toHaveLength(2)
    expect(html.match(/checked=""/g)).toHaveLength(1)
    expect(html).not.toContain(labels.mailDisabledNotice)
  })

  it('marks always-on emails and says when email is unavailable', () => {
    const html = render(settings({
      mailEnabled: false,
      additionalGroups: [{ key: 'balance', title: labels.groups.balance, rows: [notificationRow(labels, 'wallet_adjusted')] }],
    }))
    expect(html).toContain('Always On')
    expect(html.match(/type="checkbox"/g)).toHaveLength(2)
    expect(html).toContain(labels.mailDisabledNotice)
  })

  it('asks for a verified email before showing switches', () => {
    const html = render(settings({ requireEmailVerification: true }))
    expect(html).toContain('Verify Email')
    expect(html).not.toContain('Order Confirmations')
  })
})
