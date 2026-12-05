/**
 * Insights: spending per month or week, by category, compared with the period
 * before, and how many days stayed within the safe amount.
 *
 * "Spent" means everyday spending. Bill payments (expenses with a billId) are
 * counted separately as `bills`, since that money was set aside in advance.
 * All amounts are integers in the smallest currency unit.
 */

import { addDays, addMonths, daysBetween, endOfMonth, startOfMonth, startOfWeek, type ISODate } from './dates'
import type { ExpenseCategory } from './model'

export interface SpendRecord {
  amount: number
  date: ISODate
  category: ExpenseCategory
  billId?: string
}

/** The safe amount the app showed on a day, recorded when the app was opened. */
export interface DayRecord {
  date: ISODate
  safe: number
}

export interface Period {
  start: ISODate
  /** Last day, inclusive. */
  end: ISODate
  /** Days counted: the whole period, or up to today for the current one. */
  days: number
  /** The period hasn't finished yet (it contains today). */
  current: boolean
  /** "DEC" for a month, "1 DEC" for a week. */
  short: string
  /** "December" or "1–7 December". */
  long: string
  spent: number
  bills: number
  perDay: number
  topCategory: ExpenseCategory | null
}

export type PeriodKind = 'month' | 'week'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function monthName(date: ISODate): string {
  return MONTHS[Number(date.slice(5, 7)) - 1]
}

function dayOf(date: ISODate): number {
  return Number(date.slice(8, 10))
}

function inRange(date: ISODate, start: ISODate, end: ISODate): boolean {
  return date >= start && date <= end
}

/** Everyday spending per category between two dates (inclusive), largest first. */
export function categoryTotals(expenses: SpendRecord[], start: ISODate, end: ISODate): { category: ExpenseCategory; amount: number }[] {
  const totals = new Map<ExpenseCategory, number>()
  for (const e of expenses) {
    if (e.billId || !inRange(e.date, start, end)) continue
    totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount)
  }
  return [...totals]
    .map(([category, amount]) => ({ category, amount }))
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category))
}

/** Everyday spending between two dates (inclusive). */
export function spentBetween(expenses: SpendRecord[], start: ISODate, end: ISODate): number {
  return expenses.reduce((sum, e) => (!e.billId && inRange(e.date, start, end) ? sum + e.amount : sum), 0)
}

function period(expenses: SpendRecord[], today: ISODate, start: ISODate, end: ISODate, short: string, long: string): Period {
  const current = inRange(today, start, end)
  const last = current ? today : end
  const days = daysBetween(start, last) + 1
  const spent = spentBetween(expenses, start, last)
  const bills = expenses.reduce((sum, e) => (e.billId && inRange(e.date, start, last) ? sum + e.amount : sum), 0)
  return {
    start,
    end,
    days,
    current,
    short,
    long,
    spent,
    bills,
    perDay: Math.round(spent / days),
    topCategory: categoryTotals(expenses, start, last)[0]?.category ?? null,
  }
}

/** The last `count` months, oldest first; the last one is the current month so far. */
export function monthPeriods(expenses: SpendRecord[], today: ISODate, count = 6): Period[] {
  const thisMonth = startOfMonth(today)
  return Array.from({ length: count }, (_, i) => {
    const start = addMonths(thisMonth, i - count + 1)
    const name = monthName(start)
    return period(expenses, today, start, endOfMonth(start), name.slice(0, 3).toUpperCase(), name)
  })
}

/** The last `count` weeks (Monday to Sunday), oldest first; the last one is this week so far. */
export function weekPeriods(expenses: SpendRecord[], today: ISODate, count = 6): Period[] {
  const thisWeek = startOfWeek(today)
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(thisWeek, (i - count + 1) * 7)
    const end = addDays(start, 6)
    const startMonth = monthName(start)
    const long =
      start.slice(0, 7) === end.slice(0, 7)
        ? `${dayOf(start)}–${dayOf(end)} ${startMonth}`
        : `${dayOf(start)} ${startMonth.slice(0, 3)} – ${dayOf(end)} ${monthName(end).slice(0, 3)}`
    return period(expenses, today, start, end, `${dayOf(start)} ${startMonth.slice(0, 3).toUpperCase()}`, long)
  })
}

export function periods(kind: PeriodKind, expenses: SpendRecord[], today: ISODate, count = 6): Period[] {
  return kind === 'month' ? monthPeriods(expenses, today, count) : weekPeriods(expenses, today, count)
}

/**
 * Compares a period with the one before. For a period that isn't finished, it
 * compares the same number of days (1–5 Dec with 1–5 Nov), so it's fair.
 * `saved` is positive when less was spent this time.
 */
export function compareWithPrevious(
  expenses: SpendRecord[],
  p: Period,
  kind: PeriodKind,
): { previousLabel: string; previous: number; current: number; saved: number; sameDays: boolean } {
  const prevStart = kind === 'month' ? addMonths(p.start, -1) : addDays(p.start, -7)
  const prevEnd = kind === 'month' ? endOfMonth(prevStart) : addDays(prevStart, 6)
  const sameDays = p.current
  const comparedEnd = sameDays ? addDays(prevStart, Math.min(p.days, daysBetween(prevStart, prevEnd) + 1) - 1) : prevEnd
  const previous = spentBetween(expenses, prevStart, comparedEnd)
  const previousLabel = kind === 'month' ? monthName(prevStart) : 'last week'
  return { previousLabel, previous, current: p.spent, saved: previous - p.spent, sameDays }
}

/**
 * Days in a period where everyday spending stayed within that day's safe amount.
 * Only finished days with a record count (the app records the amount when
 * it's opened), so today isn't judged before it's over.
 */
export function daysWithinSafe(days: DayRecord[], expenses: SpendRecord[], p: Period): { within: number; counted: number } {
  const last = p.current ? addDays(p.start, p.days - 2) : p.end
  let within = 0
  let counted = 0
  for (const d of days) {
    if (!inRange(d.date, p.start, last)) continue
    counted++
    if (spentBetween(expenses, d.date, d.date) <= d.safe) within++
  }
  return { within, counted }
}
