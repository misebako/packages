# Misebako / Noren Copy Glossary

Shared by admin pages, buyer pages (misebako storefront and workspace) and the Noren reseller storefront.
One term, one meaning, everywhere. When a screen needs a term not listed, reuse the closest existing term rather than inventing a synonym.

## Rules

1. **English capitalization.** Chicago Title Case for headings, email subjects, buttons, tabs, menu items, field labels, column headers, badges and status names (lowercase articles, coordinating conjunctions, and all prepositions regardless of length—e.g. `with`, `from`, `into`, `after`, `under`, `above`, `on`—unless first or last word; keep phrasal-verb particles capitalized, e.g. `Sign In with Passkey`, `Start Over`, `Top Up`). In email subjects, preserve the original casing of inserted names, codes and identifiers. Sentence case for sentences (email body text, help text, errors, notices, descriptions, toasts). A sentence ends with a period.
2. **Buttons are short verbs, usually one word**: Save, Cancel, View, Copy, Reveal, Hide, Refund, Retry, Refresh, Export, Filter, Pay, Delete, Edit, Add, Remove, Confirm, Send, Close, Back.
   Add a noun only when two buttons in view would otherwise read the same, or when the verb alone is unclear (Add to Cart, Mark Paid, Sign Out, Top Up).
3. **Don't repeat what the context already says.** Inside an order, "Total" not "Order Total". In an order dialog, "Cancel" not "Cancel Order". In a Payments table, the column is "Status", not "Payment Status".
4. **Destructive confirmations.** The confirm button is the action ("Cancel", "Delete", "Refund"). The dismiss button is then **Back** (返回 / 返回), never a second "Cancel".
5. **Errors** say what happened and how to fix it: "Unable to save. Check your connection and try again." No "Oops", no exclamation marks, no blame. Avoid "we" in errors.
6. **Address the buyer as "you"**, never "the user". Admin copy refers to the buyer as **Buyer**.
7. **Empty states**: what this place is plus one next action. A filter empty state offers "Clear Filters".
8. Never build sentences by concatenating fragments around a variable. Use full templated strings.
9. Chinese: keep it short, no trailing 。 on buttons, labels or badges. zh-CN and zh-HK use the same structure. zh-HK uses Hong Kong vocabulary (帳戶, 結帳, 電郵, 餘額, 增值).
10. In My Orders, expand the order to reveal its items. The header describes payment; each item describes delivery and its own refund status. Never label a submitted request “Refunded” or imply that it applies to sibling items.
11. **Avoid middle dots (`·`).** Never join phrases in i18n copy with `·`—use natural punctuation (English `, ` or parentheses; Chinese `，` or full-width parentheses) or full templated sentences. In UI layouts, prefer spacing (`Group`, separate lines, `DescriptionList`, badges) over hand-typed `·` separators, and use `-` in page titles. Reserve `·` strictly for rare, single-line compact metadata where layout separation is impractical.

## Terms

| Concept | English | zh-CN | zh-HK | Notes |
| --- | --- | --- | --- | --- |
| The whole purchase a buyer pays for once; holds one or more items (`Order` model) | **Order** | 订单 | 訂單 | Reference shown as `Order #ABCD1234` / `订单 #…` / `訂單 #…`. Never use "Order" for a single line item or for a payment record. |
| One product line inside an order (`Purchase` row) | **Item** | 商品 | 商品 | Its id is **Item ID** / 商品编号 / 商品編號. The old buyer label "Order ID: <purchase id>" becomes "Item ID". Plural "Items" / 商品. |
| Order identifier label | **Order No.** | 订单号 | 訂單編號 | Use for the order reference. Don't use "Order ID", "Checkout ID" or "Public Order No." for it. |
| A payment through a payment channel (`TopUp` row) | **Payment** | 支付 | 付款 | Admin section "Payments". Its id is **Payment ID** / 支付单号 / 付款編號. |
| Adding funds to balance | **Top-Up** (noun), **Top Up** (verb/button) | 充值 | 增值 | `Top-Up #REF`. |
| Funds a buyer can spend | **Balance** | 余额 | 餘額 | Drop "Wallet Balance", "Store Credit", "結餘". Use "Available Balance" only where held funds are shown beside it. |
| The page/step where the buyer pays | **Checkout** | 结算 | 結帳 | Only the step or page ("Continue to Checkout"). Not a record: an unpaid checkout is an **Order** awaiting payment. Replace "Checkout ID" with "Order No.". |
| Person buying | **Buyer** (admin); "you" (buyer-facing) | 买家 | 買家 | Replace "Customer", "Customer Account", 顾客, 下单账户, 落單帳戶. |
| The shop owner / operator | **Store** | 商店 | 商店 | Minimize appearances of "store" / 商店 in buyer-facing copy—omit it whenever context already makes the subject clear (e.g. "Your payment was received." / 已收到款项。 rather than "The store received your payment." / 商店已收到款项。). Where an entity name is still needed, prefer "Store" over "Merchant"; admin may keep "Merchant" only where it contrasts with "Supplier". |
| Help / assistance channel | **Support** | 支持服务 | 支援服務 | Never use 客服, 客服支持, or 客戶支援. Always write "contact support" / 联系支持服务 / 聯絡支援服務 (never "contact the store", "contact store support", "Store Support", "Customer Support", 联系商店, 联系商店支持服务, 商店支持, 聯絡商店, 聯絡商店支援服務, or 商店支援). Email field is **Support Email** / 支持服务邮箱 / 支援服務電郵. |
| The management area at `/admin` (menu link, page title, role scope, API key type) | **Dashboard** | 控制台 | 控制台 | Never "Store Admin", "Store Administration", "Admin Console" or 商店后台 / 店铺后台. Its roles are **Dashboard Roles** / 控制台角色. The person who runs it is **Administrator** / 管理员 / 管理員, never "store administrator", "site administrator" or 商店管理员. Another service's dashboard (a payment gateway's) keeps 后台. |
| Delivering straight to the buyer's account instead of issuing a code | **Direct Delivery** | 直接交付 | 直接交付 | Pairs with **Redeem Code** / 兑换码 / 兌換碼. Never "Direct Top-Up", "Direct Redemption" or "Direct Recharge", and never 直充 or 直接充值; **Top-Up** means adding funds to the balance. |
| Delivered codes and content | **Delivered Items** (heading), **Reveal** / **Hide** (buttons) | 交付内容 / 查看 / 隐藏 | 交付內容 / 檢視 / 隱藏 | Admin item page heading "Order Items" / 订单商品 / 訂單商品 stays (it lists what the order delivered). |
| The integration an administrator configures | **Payment Channel** | 支付渠道 | 付款渠道 | Use for channel setup, configuration, and filters by configured channel. |
| The option a buyer chooses to pay | **Payment Method** | 支付方式 | 付款方式 | Use at checkout and when showing how a buyer paid. It is not the channel configuration. |
| A reseller's own payment gateway: the buyer pays the reseller, not the main site (`RESELLER_PREPAID`) | **Own Channel** | 自有渠道 | 自有渠道 | Pairs with **Main Site** / 主站 / 主站 for payments the main site collects (e.g. "Collected By: Main Site / Own Channel"). Reseller-facing setup is **Own Payment Channels** / 自有支付渠道 / 自有付款渠道. Where the page is not already about resellers, say **Reseller Own Channel** / 分销商自有渠道 / 分銷商自有渠道. Never "BYO", "Bring Your Own" or "Direct" (Direct means Direct Delivery). |
| Amount sum | **Total** | 合计 | 合計 | "Subtotal" / 小计 / 小計 before discounts. |
| Payment action | **Pay** | 支付 | 付款 | Show the amount due beside the button, not in its label. |
| Free-text notes an administrator keeps on a record | **Notes** | 备注 | 備註 | Always plural, never prefixed: no "Admin Note", "Internal Note", "Operator Note", "Review Note" or 内部备注 / 管理员备注. Where a buyer's note sits beside it, label the buyer's by source: **From Buyer** / 买家留言 / 買家留言. |
| Field not required | (none) | (none) | (none) | Labels name the field only. Never add "(Optional)" / （可选） / （可選）; a hint may say what happens when the field is left blank. |
| Blockchain networks | **TRC-20**, **ERC-20**, **BEP-20**, **Polygon**, **Arbitrum**, **Optimism**, **Base**, **Solana** | Same as English | Same as English | Use one canonical name everywhere (`TRC-20`, `ERC-20`, `BEP-20` with hyphens; Title Case for `Polygon`, `Arbitrum`, `Optimism`, `Base`, `Solana`). Never use `BSC`, `TRON`, `Ethereum`, all-caps raw enum keys, or mixed forms like `BEP20 / BSC` or `ERC20 (Ethereum)`. |

## Statuses

Order (payment) states, `Order.state`:

| Key | English | zh-CN | zh-HK |
| --- | --- | --- | --- |
| AWAITING_PAYMENT | Awaiting Payment | 待支付 | 待付款 |
| COMPLETED | Paid | 已支付 | 已付款 |
| EXPIRED | Expired | 已过期 | 已過期 |
| CANCELLED | Cancelled | 已取消 | 已取消 |
| FALLBACK_WALLET | Credited to Balance | 已转入余额 | 已轉入餘額 |

Item states, `Purchase.status` (same on admin and buyer side):

| Key | English | zh-CN | zh-HK |
| --- | --- | --- | --- |
| PENDING | Processing | 处理中 | 處理中 |
| WAITING | Awaiting Stock | 等待补货 | 等候補貨 |
| DELIVERED | Delivered | 已交付 | 已交付 |
| RELEASED | Closed | 已关闭 | 已關閉 |
| REFUNDED | Refunded | 已退款 | 已退款 |

When a supplier needs information from the buyer, show **Action Needed** to the buyer and **Awaiting Buyer Input** to staff, not **Awaiting Stock**. A pending refund or cancellation takes precedence over that delivery state.

"Release" as a verb/noun for items becomes **Close** (Close Reason / 关闭原因 / 關閉原因). Buyer tab for unfinished items: **Processing**.

Payment states (admin Payments, buyer Top-Ups):

| Meaning | English | zh-CN | zh-HK |
| --- | --- | --- | --- |
| Waiting for the buyer to pay | Awaiting Payment | 待支付 | 待付款 |
| Money received and credited/applied | Paid (payment) / Credited (top-up) | 已支付 / 已到账 | 已付款 / 已到賬 |
| Payment window passed | Expired | 已过期 | 已過期 |
| Gateway result unknown | Unconfirmed | 待确认 | 待確認 |
| Flagged for staff | Needs Review | 待审核 | 待審核 |
