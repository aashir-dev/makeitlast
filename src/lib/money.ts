/**
 * Showing amounts stored as integers in the smallest unit (kopecks, cents).
 * Whole amounts show without decimals ("25,000 ₽"); others show two ("970.45 ₽").
 */

/** Currencies written after the number, e.g. "25,000 ₽". */
const SYMBOL_AFTER = new Set(['RUB', 'UAH', 'KZT', 'BYN', 'PLN', 'CZK', 'SEK', 'NOK', 'DKK'])

const symbolCache = new Map<string, string>()

export function currencySymbol(currency: string): string {
  let symbol = symbolCache.get(currency)
  if (!symbol) {
    const parts = new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0)
    symbol = parts.find((p) => p.type === 'currency')?.value ?? currency
    symbolCache.set(currency, symbol)
  }
  return symbol
}

/** "25,000" or "970.45", no currency symbol. Uses the absolute value. */
export function formatNumber(minor: number): string {
  const abs = Math.abs(minor)
  const whole = abs % 100 === 0
  return new Intl.NumberFormat('en', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(abs / 100)
}

/** "25,000 ₽", "$970.45", "−650 ₽". */
export function formatMoney(minor: number, currency: string): string {
  const sign = minor < 0 ? '−' : ''
  const number = formatNumber(minor)
  const symbol = currencySymbol(currency)
  return SYMBOL_AFTER.has(currency) ? `${sign}${number} ${symbol}` : `${sign}${symbol}${number}`
}

/**
 * Parses what the user typed ("1 800", "1,800", "970.45", "970,45") into the
 * smallest unit. Returns null if it isn't a valid non-negative amount.
 */
export function parseMoney(text: string): number | null {
  let t = text.trim().replace(/[\s ]/g, '')
  if (!t) return null
  // A comma followed by exactly 1–2 digits at the end is a decimal comma.
  if (/,\d{1,2}$/.test(t) && !t.includes('.')) t = t.replace(/,(\d{1,2})$/, '.$1')
  t = t.replace(/,/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const [whole, frac = ''] = t.split('.')
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'))
}

/**
 * Splits "970.45 ₽" into "970", ".45" and " ₽" so the decimals and the symbol
 * can be dimmed. Amounts without decimals or with the symbol first still work.
 */
export function splitAmount(text: string): { main: string; decimals: string; rest: string } {
  const m = /^(.*?\d)(\.\d+)?(\D*)$/.exec(text)
  if (!m) return { main: text, decimals: '', rest: '' }
  return { main: m[1], decimals: m[2] ?? '', rest: m[3] }
}
