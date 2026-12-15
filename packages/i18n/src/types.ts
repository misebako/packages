import type {
  ResellerCheckoutRecord,
  ResellerRefundStatus,
  ResellerLocale,
  ResellerOrderState,
  ResellerOriginalRefundResponse,
  ResellerShortagePolicy,
} from '@misebako/sdk/schemas'

export type SharedLocale = ResellerLocale

export type SharedOrderItemDisplayState =
  | ResellerOrderState
  | 'ACTION_REQUIRED'
  | 'REFUND_REQUESTED'
  | 'CANCEL_REQUESTED'

export type SharedOriginalRefundState = NonNullable<ResellerOriginalRefundResponse['details']>['state']

export interface SharedAppearanceMessages {
  title: string
  auto: string
  light: string
  dark: string
}

export interface SharedRegionMessages {
  title: string
  ariaLabel: (language: string, currency: string) => string
  language: string
  currency: string
  back: string
  search: string
  clearSearch: string
  searchCurrency: string
  noLanguage: string
  noLanguageFor: (query: string) => string
  noCurrency: string
  noCurrencyFor: (query: string) => string
  missingFx: string
  missingRate: (currency: string, base: string) => string
}

export interface SharedBotCheckMessages {
  failed: string
  unavailable: string
  retry: string
  reload: string
}

export interface SharedStaySignedInMessages {
  title: string
  description: string
  dontAskAgain: string
  remember: string
  notNow: string
}

export interface SharedProfileMessages {
  sectionTitle: string
  sectionSubtitle: string
  nameLabel: string
  nameHint: string
  save: string
  saved: string
  verifyEmailFirstHint: string
  verifyEmailFirstButton: string
  verifyEmailTitle: string
  verifyEmailSubtitle: string
  failedFallback: string
}

export interface SharedPhoneMessages {
  sectionTitle: string
  verifiedBadge: string
  unverifiedBadge: string
  currentPhone: string
  bindButton: string
  rebindButton: string
  changeNumber: string
  verifyEmailFirstHint: string
  verifyEmailFirstButton: string
  verifyEmailTitle: string
  verifyEmailSubtitle: string
  unavailableNotice: string
  modalBindTitle: string
  modalRebindTitle: string
  rebindStep1Title: string
  rebindStep1Desc: (mask: string) => string
  oldPhoneLostHint: string
  rebindStep2Title: string
  rebindStep2Desc: string
  callingCodeLabel: string
  phoneNumberLabel: string
  codeLabel: string
  sendCode: string
  resendIn: (sec: number) => string
  verifyAndBind: string
  verifyOldContinue: string
  verifyAndRebind: string
  codeSentHint: (mask: string) => string
  bindSuccess: string
  rebindSuccess: string
  failedFallback: string
}

export interface SharedOriginalRefundMessages {
  title: string
  request: string
  withdraw: string
  amount: string
  channelAmount: string
  available: string
  hint: string
  closeHint: string
  closeRequest: string
  withdrawHint: string
  unavailable: string
  range: (minimum: string, maximum: string) => string
  states: Record<SharedOriginalRefundState, string>
}

export type SharedRefundItemState = 'used' | 'in_use' | 'refund_pending' | 'refunded'

/** Copy for choosing delivered items to refund, shared by Misebako and Noren. */
export interface SharedItemRefundMessages {
  title: string
  hint: string
  item: (position: number) => string
  states: Record<SharedRefundItemState, string>
  selectAll: string
  clear: string
  refund: string
  back: string
  total: (amount: string) => string
  loading: string
  unchecked: string
  lookupFailed: string
  nothingLeft: string
  requested: (count: number) => string
  progress: (refunded: number, total: number) => string
  declined: string
  closed: string
}

export interface SharedCheckoutAmountsMessages {
  subtotal: string
  savings: string
  holdAmount: string
  total: string
  backorderBadge: string
  targetAccount: string
  eligibility: string
}

/** Product checkout page: progress, summary, price hold and the actions that open it. */
export interface SharedCheckoutFlowMessages {
  pageTitle: string
  summary: string
  progress: string
  completed: string
  steps: { details: string; payment: string; done: string }
  /** Button that opens checkout for a fixed-price item. */
  buy: string
  /** Button that opens checkout for an item priced from the buyer's answers. */
  getQuote: string
  /** Returns from a quote to the form to change the answers or quantity. */
  edit: string
  unitPrice: string
  priceAtQuote: string
  priceHeld: (remaining: string) => string
  priceHoldEnded: string
  unavailable: string
}

export interface SharedGalleryMessages {
  title: string
  view: (index: number) => string
  previous: string
  next: string
}

export interface SharedDeliveryMessages {
  fulfillmentMode: {
    REDEEM_CODE: string
    DIRECT: string
    MANUAL: string
  }
  delivery: {
    instant: string
    manual: string
    supplier: string
    backorder: string
  }
}

export interface SharedOrderMessages {
  orderRef: (ref: string) => string
  paid: string
  awaitingPayment: string
  checkoutOpen: string
  checkoutRecordState: Record<ResellerCheckoutRecord['state'], string>
  resellerRefundStatus: Record<ResellerRefundStatus, string>
  resellerSettleFailedNote: string
  productColumn: string
  amountColumn: string
  statusColumn: string
  actionsColumn: string
  statusLabel: Record<SharedOrderItemDisplayState, string>
  policyValue: Record<ResellerShortagePolicy, string>
  itemId: string
  copy: string
  copied: string
  reveal: string
  hide: string
  copyAllCodes: string
  copiedAllCodes: string
  downloadCodes: string
  deliveriesTitle: string
  deliveriesEmpty: string
  reasonLabels: Record<string, string>
  unknownReason: string
  /** Order list tab for checkouts not paid yet. */
  toPayTab: string
  /** An order waiting on the buyer rather than the supplier: what to do, its buttons and the time it leaves. */
  actionRequired: SharedActionRequiredMessages
  /** After the first product's name when an order has more, such as "+ 2 more". */
  moreItems: (count: number) => string
  showItems: (count: number) => string
  hideItems: string
  /** Order status while only some items are delivered. */
  deliveredOf: (done: number, total: number) => string
  reorder: string
  /** Names the Previous/Next bar under the order list. */
  pagination: string
  page: (current: number, total: number) => string
  previous: string
  next: string
  /** Names the search box over the order list. */
  searchLabel: string
  searchPlaceholder: string
  /** Read out while a search runs. */
  searching: string
  clearSearch: string
  /** Over the results, such as "2 orders match “spotify”". */
  searchMatches: (count: number, q: string) => string
  searchNoMatchTitle: string
  /** `everywhere` when the search covers every tab, not only the one shown. */
  searchNoMatch: (q: string, everywhere: boolean) => string
  searchAll: string
  /** The switch that keeps an order page checking for updates by itself. */
  autoRefresh: string
  filters: SharedOrderFilterMessages
}

/** Copy for an order that waits on the buyer. Hints say what to do and why the order is waiting. */
export interface SharedActionRequiredMessages {
  /** Order list tab, and the status label. */
  tab: string
  hint: {
    /** The supplier needs the buyer to verify the payment on its page. */
    payment_verification: string
    /** The supplier needs details only the buyer has, such as a new sign-in code. */
    input: string
    /** Any other step on the supplier's page. */
    other: string
  }
  /** Opens the supplier's verification page in a new tab. */
  verify: string
  /** Opens the order to send the requested details. */
  update: string
  /** Opens the supplier's page for any other step. */
  continue: string
  /** Read after a link that opens in a new tab. */
  newTab: string
  /** Details row label for the time the step must be done by. */
  completeBy: string
  /** Such as "Expires in 25 minutes", from a relative time like "in 25 minutes". */
  expiresIn: (relative: string) => string
  /** Over the optional replacement, so it does not read as required. */
  optional: string
}

/** The filter panel beside the order search, and the chips that show what it applied. */
export interface SharedOrderFilterMessages {
  /** The button that opens the panel, and the panel's heading. */
  button: string
  title: string
  date: string
  /** The choice that leaves a field unfiltered. */
  all: string
  last30Days: string
  last3Months: string
  lastYear: string
  custom: string
  from: string
  to: string
  category: string
  delivery: string
  code: string
  direct: string
  manual: string
  placedBy: string
  me: string
  apply: string
  clear: string
  /** In the panel's footer: how many orders the choices would leave. */
  count: (count: number) => string
  counting: string
  /** Chips over the list, one per applied filter. */
  chipLast30Days: string
  chipLast3Months: string
  chipLastYear: string
  chipRange: (from?: string, to?: string) => string
  chipCategory: (name: string) => string
  chipDelivery: (kind: string) => string
  chipPlacedByMe: string
  /** Names a chip's remove button. */
  remove: (label: string) => string
  /** Names the row of chips. */
  applied: string
  noMatch: string
}

export type SharedBuyerErrors = Record<string, string>

export interface SharedStorePageSection {
  title: string
  body: string
}

/** Built-in text a storefront shows for About or Privacy when the store has not published its own. */
export interface SharedStorePageDefaults {
  title: string
  intro: string
  sections: SharedStorePageSection[]
}

export interface SharedStoreFaqGroup {
  title: string
  items: Array<{ question: string; answer: string }>
}

/** Built-in About, Privacy and FAQ content for reseller storefronts, also used as editor templates. */
export interface SharedStorePagesMessages {
  about: SharedStorePageDefaults
  privacy: SharedStorePageDefaults
  faq: SharedStoreFaqGroup[]
}

export interface SharedHomeHeroBullet {
  strong: string
  detail: string
}

/** Default copy for the storefront homepage hero, also used as editor fallbacks. */
export interface SharedHomeHeroMessages {
  eyebrow: string
  /** Fallback main title when a store has not set its own name. */
  fallbackTitle: string
  highlight: string
  description: string
  bulletsHeading: string
  bullets: SharedHomeHeroBullet[]
  primaryCta: string
  secondaryCta: string
  panelTitle: string
  searchPlaceholder: string
  searchAction: string
  categoriesHeading: string
  allProductsChip: string
}

export type SharedNotificationItemKey =
  | 'order_placed'
  | 'order_updates'
  | 'gift_card_redeemed'
  | 'wallet_adjusted'
  | 'withdrawal_resolved'
  | 'member_level_upgraded'
  | 'api_access_approved'
  | 'guest_claimed'

export interface SharedNotificationItemMessages {
  title: string
  description: string
}

export interface SharedNotificationMessages {
  title: string
  subtitle: string
  emailTitle: string
  sentTo: (email: string) => string
  groups: { orders: string; balance: string; account: string }
  items: Record<SharedNotificationItemKey, SharedNotificationItemMessages>
  alwaysOn: string
  alwaysOnHint: string
  turnedOn: (title: string) => string
  turnedOff: (title: string) => string
  undo: string
  undone: string
  mailDisabledNotice: string
  saveFailed: string
  loadFailed: string
  retry: string
  verifyEmailFirstHint: string
  verifyEmailFirstButton: string
  verifyEmailTitle: string
  verifyEmailSubtitle: string
}

export interface SharedBuyerMessages {
  appearance: SharedAppearanceMessages
  region: SharedRegionMessages
  botCheck: SharedBotCheckMessages
  staySignedIn: SharedStaySignedInMessages
  profile: SharedProfileMessages
  phone: SharedPhoneMessages
  notifications: SharedNotificationMessages
  originalRefund: SharedOriginalRefundMessages
  itemRefund: SharedItemRefundMessages
  checkoutAmounts: SharedCheckoutAmountsMessages
  checkoutFlow: SharedCheckoutFlowMessages
  gallery: SharedGalleryMessages
  delivery: SharedDeliveryMessages
  orders: SharedOrderMessages
  storePages: SharedStorePagesMessages
  homeHero: SharedHomeHeroMessages
  errors: SharedBuyerErrors
}
