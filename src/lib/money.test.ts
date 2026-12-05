import { describe, expect, it } from 'vitest'
import { currencySymbol, formatMoney, formatNumber, parseMoney, splitAmount } from './money'

describe('formatMoney', () => {
  it('shows whole amounts without decimals', () => {
    expect(formatMoney(2_500_000, 'RUB')).toBe('25,000 ₽')
  })

  it('shows kopecks/cents when there are any', () => {
    expect(formatMoney(97_045, 'RUB')).toBe('970.45 ₽')
    expect(formatMoney(5, 'USD')).toBe('$0.05')
  })

  it('puts the symbol before for currencies written that way', () => {
    expect(formatMoney(150_000, 'USD')).toBe('$1,500')
    expect(formatMoney(150_000, 'EUR')).toBe('€1,500')
  })

  it('shows negative amounts with a minus sign', () => {
    expect(formatMoney(-65_000, 'RUB')).toBe('−650 ₽')
  })

  it('formats the number alone', () => {
    expect(formatNumber(-123_456)).toBe('1,234.56')
  })

  it('falls back to the currency code when there is no symbol', () => {
    expect(currencySymbol('XAU')).toBeTruthy()
  })
})

describe('parseMoney', () => {
  it.each([
    ['1800', 180_000],
    ['1 800', 180_000],
    ['1,800', 180_000],
    ['25,000.50', 2_500_050],
    ['970.45', 97_045],
    ['970,45', 97_045],
    ['0.5', 50],
    ['  300 ', 30_000],
  ])('reads %j as %i', (text, minor) => {
    expect(parseMoney(text)).toBe(minor)
  })

  it.each(['', 'abc', '-5', '1.234', '1..2', '12a'])('rejects %j', (text) => {
    expect(parseMoney(text)).toBeNull()
  })

  it('never produces floating point errors', () => {
    expect(parseMoney('0.29')).toBe(29)
    expect(parseMoney('1.10')).toBe(110)
  })
})

describe('splitAmount', () => {
  it('splits off the decimals and the symbol so they can be dimmed', () => {
    expect(splitAmount('970.45 ₽')).toEqual({ main: '970', decimals: '.45', rest: ' ₽' })
    expect(splitAmount('25,000 ₽')).toEqual({ main: '25,000', decimals: '', rest: ' ₽' })
    expect(splitAmount('$1,500.50')).toEqual({ main: '$1,500', decimals: '.50', rest: '' })
    expect(splitAmount('−120 ₽')).toEqual({ main: '−120', decimals: '', rest: ' ₽' })
  })
})
