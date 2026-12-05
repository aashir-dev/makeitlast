/**
 * Local calendar dates as `YYYY-MM-DD` strings.
 *
 * Internally a date is turned into a "day number" (days since 1970-01-01, computed
 * in UTC), so adding days and taking differences never trips over time zones or
 * daylight saving changes.
 */

export type ISODate = string

const DAY_MS = 86_400_000
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/

function parts(date: ISODate): [number, number, number] {
  const m = ISO_RE.exec(date)
  if (!m) throw new Error(`Invalid date "${date}", expected YYYY-MM-DD`)
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

function toDayNumber(date: ISODate): number {
  const [y, mo, d] = parts(date)
  return Date.UTC(y, mo - 1, d) / DAY_MS
}

function fromDayNumber(n: number): ISODate {
  return new Date(n * DAY_MS).toISOString().slice(0, 10)
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: ISODate, to: ISODate): number {
  return toDayNumber(to) - toDayNumber(from)
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromDayNumber(toDayNumber(date) + days)
}

function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate()
}

/**
 * Adds calendar months, keeping the day of month where possible and clamping to
 * the last day otherwise: 31 Jan + 1 month = 28/29 Feb, 31 Jan + 2 months = 31 Mar.
 */
export function addMonths(date: ISODate, months: number): ISODate {
  const [y, mo, d] = parts(date)
  const total = y * 12 + (mo - 1) + months
  const year = Math.floor(total / 12)
  const month1 = (total % 12) + 1
  const day = Math.min(d, daysInMonth(year, month1))
  return `${String(year).padStart(4, '0')}-${String(month1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Today's local date (from the device clock). Not used by pure functions. */
export function localToday(now: Date = new Date()): ISODate {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** The first day of the date's month: 2026-12-05 → 2026-12-01. */
export function startOfMonth(date: ISODate): ISODate {
  return `${date.slice(0, 8)}01`
}

/** The last day of the date's month: 2026-02-10 → 2026-02-28. */
export function endOfMonth(date: ISODate): ISODate {
  return addDays(addMonths(startOfMonth(date), 1), -1)
}

/** The Monday on or before the date (weeks run Monday to Sunday). */
export function startOfWeek(date: ISODate): ISODate {
  // Day 0 (1970-01-01) was a Thursday, so Monday is day 4 mod 7.
  const weekday = (((toDayNumber(date) - 4) % 7) + 7) % 7
  return addDays(date, -weekday)
}
