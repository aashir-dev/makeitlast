import { daysBetween, type ISODate } from './dates'
import type { Bill } from './model'

export interface BillReminder {
  bill: Bill
  /** Days until due: 0 = today, negative = overdue. */
  daysUntil: number
}

/**
 * Unpaid bills inside their reminder window, plus any overdue unpaid bill
 * (overdue bills show even without a reminder set). Soonest first. Bills with
 * an assumed date are left out: they get a "check the date" note instead
 * (see unsureBills).
 */
export function billReminders(bills: Bill[], today: ISODate): BillReminder[] {
  return bills
    .filter((b) => !b.paid && !b.dateUnsure)
    .map((bill) => ({ bill, daysUntil: daysBetween(today, bill.dueDate) }))
    .filter(({ bill, daysUntil }) =>
      daysUntil < 0 || (bill.remindDaysBefore !== null && daysUntil <= bill.remindDaysBefore),
    )
    .sort((a, b) => a.daysUntil - b.daysUntil)
}

/** Unpaid bills whose due date the app assumed, soonest first. */
export function unsureBills(bills: Bill[]): Bill[] {
  return bills.filter((b) => !b.paid && b.dateUnsure).sort((a, b) => daysBetween(b.dueDate, a.dueDate))
}

/** "10 Dec", or "~10 Dec" when the date is a guess. */
export function billDate(date: ISODate, unsure: boolean | undefined): string {
  return `${unsure ? '~' : ''}${shortDate(date)}`
}

/** "due today", "due tomorrow", "due in 3 days", "was due 2 days ago". */
export function dueText(daysUntil: number): string {
  if (daysUntil === 0) return 'due today'
  if (daysUntil === 1) return 'due tomorrow'
  if (daysUntil > 1) return `due in ${daysUntil} days`
  if (daysUntil === -1) return 'was due yesterday'
  return `was due ${-daysUntil} days ago`
}

/** "Every month", "Every 14 days", "Every year", "One time". */
export function repeatText(repeat: Bill['repeat']): string {
  switch (repeat.kind) {
    case 'once':
      return 'One time'
    case 'monthly':
      return 'Every month'
    case 'yearly':
      return 'Every year'
    case 'everyNDays':
      return repeat.days === 1 ? 'Every day' : `Every ${repeat.days} days`
  }
}

/** "10 Dec" for a YYYY-MM-DD date. */
export function shortDate(date: ISODate): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}
