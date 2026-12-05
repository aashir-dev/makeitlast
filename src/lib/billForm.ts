/** The bill form's text state, and turning it into a Bill (or field errors). */

import { addDays, daysBetween, type ISODate } from './dates'
import type { Bill, ReminderDays, Repeat } from './model'
import { formatNumber, parseMoney } from './money'

export type RepeatChoice = Repeat['kind']
export type ReminderChoice = 'none' | `${ReminderDays}`

export interface BillDraft {
  name: string
  amount: string
  dueDate: ISODate
  repeat: RepeatChoice
  everyDays: string
  remind: ReminderChoice
  /** "Not sure of the date": the app picks one with assumedDueDate. */
  dateUnsure: boolean
}

export type BillErrors = Partial<Record<'name' | 'amount' | 'dueDate' | 'everyDays', string>>

/** Days ahead the app assumes when the student doesn't know a bill's due date. */
export const UNSURE_DUE_DAYS = 7

/**
 * The date used when the student doesn't know when a bill is due: 7 days from
 * today, or the date the money must last until if that is sooner (pass
 * BudgetResult.untilDate). Capping it there keeps the bill counted before the
 * next income, so its money is set aside even if it's really due tomorrow.
 */
export function assumedDueDate(today: ISODate, until: ISODate | null): ISODate {
  const week = addDays(today, UNSURE_DUE_DAYS)
  if (!until) return week
  if (daysBetween(today, until) < 0) return today
  return daysBetween(until, week) > 0 ? until : week
}

export function emptyDraft(today: ISODate): BillDraft {
  return { name: '', amount: '', dueDate: today, repeat: 'monthly', everyDays: '7', remind: '3', dateUnsure: false }
}

export function draftFromBill(bill: Bill): BillDraft {
  return {
    name: bill.name,
    amount: formatNumber(bill.amount).replace(/,/g, ''),
    dueDate: bill.dueDate,
    repeat: bill.repeat.kind,
    everyDays: bill.repeat.kind === 'everyNDays' ? String(bill.repeat.days) : '7',
    remind: bill.remindDaysBefore === null ? 'none' : (String(bill.remindDaysBefore) as ReminderChoice),
    dateUnsure: bill.dateUnsure === true,
  }
}

/**
 * `assumedDate` is the date to use when the draft says "not sure of the date"
 * (from assumedDueDate). Editing a bill that already has an assumed date keeps it.
 */
export function billFromDraft(
  draft: BillDraft,
  id: string,
  existing?: Bill,
  assumedDate?: ISODate,
): { bill: Bill; errors?: undefined } | { bill?: undefined; errors: BillErrors } {
  const errors: BillErrors = {}
  const name = draft.name.trim()
  if (!name) errors.name = 'Give the bill a name, e.g. Dorm or Mobile.'

  const amount = parseMoney(draft.amount)
  if (amount === null || amount === 0) errors.amount = 'Enter an amount, e.g. 1800 or 450.50.'

  const dueDate = draft.dateUnsure ? (existing?.dateUnsure ? existing.dueDate : assumedDate) : draft.dueDate
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) errors.dueDate = 'Pick the date it is due.'

  let repeat: Repeat = { kind: draft.repeat } as Repeat
  if (draft.repeat === 'everyNDays') {
    const days = Number(draft.everyDays)
    if (!Number.isInteger(days) || days < 1 || days > 366) {
      errors.everyDays = 'Enter a number of days from 1 to 366.'
    } else {
      repeat = { kind: 'everyNDays', days }
    }
  }

  if (Object.keys(errors).length) return { errors }
  return {
    bill: {
      id,
      name,
      amount: amount!,
      dueDate: dueDate!,
      repeat,
      paid: existing && existing.dueDate === dueDate ? existing.paid : false,
      remindDaysBefore: draft.remind === 'none' ? null : (Number(draft.remind) as ReminderDays),
      ...(existing?.essential !== undefined && { essential: existing.essential }),
      ...(draft.dateUnsure && { dateUnsure: true }),
    },
  }
}
