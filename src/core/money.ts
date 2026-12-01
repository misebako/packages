export function fractionDigits(currency: string) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits!
}

export function scale(currency: string) {
  return 10n ** BigInt(fractionDigits(currency))
}

export const roundingModes = ['half-up', 'half-even', 'floor', 'ceil'] as const
export type Rounding = { digits: number; mode: typeof roundingModes[number] }

export function roundedRatio(numerator: bigint, denominator: bigint, mode: Rounding['mode']) {
  const negative = numerator < 0n
  const magnitude = negative ? -numerator : numerator
  const quotient = magnitude / denominator, remainder = magnitude % denominator
  const up = mode === 'floor' ? negative && remainder > 0n : mode === 'ceil' ? !negative && remainder > 0n :
    remainder * 2n > denominator || (remainder * 2n === denominator && (mode === 'half-up' || quotient % 2n === 1n))
  return (negative ? -1n : 1n) * (quotient + (up ? 1n : 0n))
}

export function decimalAmount(amount: bigint, currency: string) {
  return decimalAtScale(amount, fractionDigits(currency))
}

export function decimalAtScale(amount: bigint, digits: number) {
  const value = amount < 0n ? -amount : amount
  const divisor = 10n ** BigInt(digits)
  return `${amount < 0n ? '-' : ''}${value / divisor}${digits ? `.${(value % divisor).toString().padStart(digits, '0')}` : ''}` as `${number}`
}

const currencySymbols = new Map<string, string>(Object.entries({
  AUD: '$', CAD: '$', CHF: 'CHF', CNY: '¥', EUR: '€', GBP: '£', HKD: '$',
  JPY: '¥', KRW: '₩', MXN: '$', NZD: '$', SGD: '$', TWD: '$', USD: '$',
}))

export function currencySymbol(currency: string) {
  const existing = currencySymbols.get(currency)
  if (existing !== undefined) return existing
  const symbol = new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
    .formatToParts(0).find(part => part.type === 'currency')?.value ?? currency
  currencySymbols.set(currency, symbol)
  return symbol
}

export function formatPrice(amount: bigint, currency: string, locale: string, digits = fractionDigits(currency)) {
  const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits })
  const symbol = currencySymbol(currency)
  return formatter.formatToParts(decimalAtScale(amount, digits)).map(part => part.type === 'currency' ? symbol : part.value).join('')
}

export function formatConversion(amount: bigint, from: string, rate: { currency: string; factorE8: string; rounding: Rounding }, locale: string) {
  const value = roundedRatio(amount * BigInt(rate.factorE8) * 10n ** BigInt(rate.rounding.digits), scale(from) * 100_000_000n, rate.rounding.mode)
  return formatPrice(value, rate.currency, locale, rate.rounding.digits)
}

export function formatMoney(amount: bigint, currency: string, locale = 'en-US') {
  const divisor = scale(currency)
  const value = amount < 0n ? -amount : amount
  const whole = (value / divisor).toLocaleString(locale)
  const digits = fractionDigits(currency)
  const fraction = digits === 0 ? '' : `.${(value % divisor).toString().padStart(digits, '0')}`
  return `${currency} ${amount < 0n ? '-' : ''}${whole}${fraction}`
}

export function exactMinor(decimal: string, currency: string) {
  if (!/^\d{1,18}(\.\d{1,8})?$/.test(decimal)) throw new RangeError('Invalid decimal amount')
  const [whole, fraction = ''] = decimal.split('.')
  const digits = fractionDigits(currency)
  if (/[1-9]/.test(fraction.slice(digits))) throw new RangeError(`Amount exceeds the precision of ${currency}`)
  return BigInt(whole) * scale(currency) + BigInt(fraction.slice(0, digits).padEnd(digits, '0') || '0')
}

export function refundPreview(input: string, details: {
  currency: string; principal: string; gross: string; paid: string; available: string; minimum?: string
}) {
  const principal = BigInt(details.principal), gross = BigInt(details.gross), paid = BigInt(details.paid)
  const available = BigInt(details.available), minimum = BigInt(details.minimum ?? 1)
  let minor = 0n
  try { minor = exactMinor(input, details.currency) } catch {}
  const output = principal > 0n ? (paid + minor) * gross / principal - paid * gross / principal : 0n
  const canRequest = principal > 0n && gross > 0n && available > 0n && available >= minimum
  return { minor, output, canRequest, valid: canRequest && minor > 0n && minor >= minimum && minor <= available && output > 0n }
}
