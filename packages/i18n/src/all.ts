import { enUS } from './locales/en-US.js'
import { zhCN } from './locales/zh-CN.js'
import { zhHK } from './locales/zh-HK.js'
import type { SharedBuyerMessages, SharedLocale } from './types.js'

export const sharedBuyerMessages: Record<SharedLocale, SharedBuyerMessages> = {
  'en-US': enUS,
  'zh-CN': zhCN,
  'zh-HK': zhHK,
}

export { enUS, zhCN, zhHK }
