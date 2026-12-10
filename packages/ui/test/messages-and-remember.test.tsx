import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MantineProvider } from '@mantine/core'
import { zhCN } from '@misebako/i18n/zh-CN'
import { CheckoutAmounts, QuoteSummaryCard } from '../src/checkout/checkout-amounts.js'
import { OriginalRefundCard } from '../src/orders/original-refund.js'
import { AppearanceMenu } from '../src/primitives/appearance-menu.js'
import { MisebakoMessagesProvider } from '../src/primitives/messages.js'
import { RememberDevicePrompt } from '../src/primitives/remember-device.js'
import { HomeHero } from '../src/storefront/home-hero.js'

describe('MisebakoMessagesProvider and shared UI defaults', () => {
  it('supplies localized defaults to shared components and honors partial overrides', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <MisebakoMessagesProvider messages={zhCN} overrides={{ appearance: { title: '主题外观' } }}>
          <AppearanceMenu />
          <CheckoutAmounts total={1200n} currency="USD" locale="zh-CN" reviewed />
          <QuoteSummaryCard
            backorder
            accountMask="a***@example.com"
            expiryText="12:00"
            amounts={{ total: 1200n, currency: 'USD', locale: 'zh-CN', reviewed: true }}
          />
          <OriginalRefundCard
            details={{
              state: 'PENDING',
              caseId: 'case-1',
              currency: 'USD',
              wireCurrency: 'USD',
              available: '1200',
              principal: '1200',
              gross: '1200',
              paid: '0',
            }}
            locale="zh-CN"
            onRequest={() => undefined}
            onWithdraw={() => undefined}
          />
          <RememberDevicePrompt
            storageKey="test:remember"
            onRemember={async () => undefined}
            onDone={() => undefined}
            formatError={() => 'err'}
          />
          <HomeHero
            title="Acme Shop"
            categories={[{ slug: 'games', name: '游戏' }]}
          />
        </MisebakoMessagesProvider>
      </MantineProvider>,
    )

    expect(html).toContain('主题外观')
    expect(html).toContain('合计')
    expect(html).toContain('缺货可预订')
    expect(html).toContain('原路退款')
    expect(html).toContain('待审核')
    expect(html).toContain('保持登录状态？')
    expect(html).toContain('Acme Shop')
    expect(html).toContain('轻松选购，直达交付')
    expect(html).toContain('快速交付')
    expect(html).toContain('分类')
    expect(html).toContain('全部')
  })

  it('applies HeroLocaleConfig overrides, deduplicates subtitle against eyebrow, and hides bullets on empty override', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <MisebakoMessagesProvider messages={zhCN}>
          <HomeHero
            title="Custom Store"
            subtitle="数字商品商店"
            override={{ highlight: '专属标语', bullets: [] }}
          />
        </MisebakoMessagesProvider>
      </MantineProvider>,
    )

    expect(html).toContain('Custom Store')
    expect(html).toContain('专属标语')
    expect(html).toContain(zhCN.homeHero.description)
    expect(html).not.toContain('快速交付')
  })
})
