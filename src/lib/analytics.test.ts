import { describe, expect, it } from 'vitest'
import { categoryTotals, compareWithPrevious, daysWithinSafe, monthPeriods, weekPeriods, type SpendRecord } from './analytics'
import { endOfMonth, startOfMonth, startOfWeek } from './dates'

const rub = (n: number) => n * 100
const today = '2026-12-05' // a Saturday
const e = (date: string, amount: number, category: SpendRecord['category'] = 'food', billId?: string): SpendRecord => ({
  date,
  amount: rub(amount),
  category,
  billId,
})

const expenses: SpendRecord[] = [
  e('2026-10-03', 1000),
  e('2026-10-20', 500, 'transport'),
  e('2026-11-02', 300),
  e('2026-11-04', 900, 'groceries'),
  e('2026-11-10', 1800, 'bills', 'dorm'),
  e('2026-11-28', 200),
  e('2026-12-01', 250),
  e('2026-12-05', 100, 'transport'),
  e('2026-12-06', 999), // after today: future-dated data still sorts into December
]

describe('date helpers for insights', () => {
  it('finds month and week boundaries', () => {
    expect(startOfMonth('2026-12-05')).toBe('2026-12-01')
    expect(endOfMonth('2027-02-10')).toBe('2027-02-28')
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29')
    expect(startOfWeek('2026-12-05')).toBe('2026-11-30') // Saturday → Monday
    expect(startOfWeek('2026-11-30')).toBe('2026-11-30') // Monday stays
    expect(startOfWeek('2026-12-06')).toBe('2026-11-30') // Sunday ends the week
  })
})

describe('monthPeriods', () => {
  const months = monthPeriods(expenses, today, 3)

  it('gives the last months oldest first, with labels', () => {
    expect(months.map((m) => [m.short, m.long, m.start, m.end])).toEqual([
      ['OCT', 'October', '2026-10-01', '2026-10-31'],
      ['NOV', 'November', '2026-11-01', '2026-11-30'],
      ['DEC', 'December', '2026-12-01', '2026-12-31'],
    ])
  })

  it('counts everyday spending, keeps bill payments apart', () => {
    expect(months[1]).toMatchObject({ spent: rub(1400), bills: rub(1800), days: 30, current: false, topCategory: 'groceries' })
    expect(months[1].perDay).toBe(Math.round(rub(1400) / 30))
  })

  it('counts the current month up to today only', () => {
    expect(months[2]).toMatchObject({ spent: rub(350), days: 5, current: true, perDay: rub(70), topCategory: 'food' })
  })

  it('handles months with no spending', () => {
    expect(monthPeriods([], today, 1)[0]).toMatchObject({ spent: 0, perDay: 0, topCategory: null })
  })

  it('crosses the year boundary', () => {
    expect(monthPeriods([], '2027-01-15', 2).map((m) => m.start)).toEqual(['2026-12-01', '2027-01-01'])
  })
})

describe('weekPeriods', () => {
  it('runs Monday to Sunday, oldest first', () => {
    const weeks = weekPeriods(expenses, today, 2)
    expect(weeks.map((w) => [w.start, w.end, w.short, w.long])).toEqual([
      ['2026-11-23', '2026-11-29', '23 NOV', '23–29 November'],
      ['2026-11-30', '2026-12-06', '30 NOV', '30 Nov – 6 Dec'],
    ])
    expect(weeks[0].spent).toBe(rub(200))
    expect(weeks[1]).toMatchObject({ spent: rub(350), days: 6, current: true })
  })
})

describe('categoryTotals', () => {
  it('sums everyday spending per category, largest first, without bills', () => {
    expect(categoryTotals(expenses, '2026-11-01', '2026-11-30')).toEqual([
      { category: 'groceries', amount: rub(900) },
      { category: 'food', amount: rub(500) },
    ])
  })
})

describe('compareWithPrevious', () => {
  it('compares a finished month with the whole month before', () => {
    const nov = monthPeriods(expenses, today, 2)[0]
    expect(compareWithPrevious(expenses, nov, 'month')).toEqual({
      previousLabel: 'October',
      previous: rub(1500),
      current: rub(1400),
      saved: rub(100),
      sameDays: false,
    })
  })

  it('compares the current month with the same days of the month before', () => {
    const dec = monthPeriods(expenses, today, 1)[0]
    // 1–5 Dec (350) vs 1–5 Nov (300 + 900 on the 4th = 1,200)
    expect(compareWithPrevious(expenses, dec, 'month')).toMatchObject({ previous: rub(1200), current: rub(350), saved: rub(850), sameDays: true })
  })

  it('shows spending more as a negative saving', () => {
    const r = compareWithPrevious([e('2026-11-01', 100), e('2026-12-01', 400)], monthPeriods([e('2026-12-01', 400)], today, 1)[0], 'month')
    expect(r.saved).toBe(rub(-300))
  })

  it('compares weeks with the week before', () => {
    const w = weekPeriods(expenses, today, 1)[0]
    expect(compareWithPrevious(expenses, w, 'week')).toMatchObject({ previousLabel: 'last week', previous: rub(200) })
  })
})

describe('daysWithinSafe', () => {
  const days = [
    { date: '2026-11-02', safe: rub(400) }, // spent 300: within
    { date: '2026-11-04', safe: rub(500) }, // spent 900: over
    { date: '2026-11-10', safe: rub(500) }, // only a bill payment: within
  ]

  it('counts recorded days where everyday spending stayed within the safe amount', () => {
    const nov = monthPeriods(expenses, today, 2)[0]
    expect(daysWithinSafe(days, expenses, nov)).toEqual({ within: 2, counted: 3 })
  })

  it('leaves out today, which is not over yet', () => {
    const dec = monthPeriods(expenses, today, 1)[0]
    const r = daysWithinSafe([{ date: '2026-12-01', safe: rub(300) }, { date: today, safe: rub(10) }], expenses, dec)
    expect(r).toEqual({ within: 1, counted: 1 })
  })
})
