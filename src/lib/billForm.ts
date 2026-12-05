/** The bill form's text state, and turning it into a Bill (or field errors). */

import type { ISODate } from './dates'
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
}

export type BillErrors = Partial<Record<'name' | 'amount' | 'dueDate' | 'everyDays', string>>

export function emptyDraft(today: ISODate): BillDraft {
  return { name: '', amount: '', dueDate: today, repeat: 'monthly', everyDays: '7', remind: '3' }
}

export function draftFromBill(bill: Bill): BillDraft {
  return {
    name: bill.name,
    amount: formatNumber(bill.amount).replace(/,/g, ''),
    dueDate: bill.dueDate,
    repeat: bill.repeat.kind,
    everyDays: bill.repeat.kind === 'everyNDays' ? String(bill.repeat.days) : '7',
    remind: bill.remindDaysBefore === null ? 'none' : (String(bill.remindDaysBefore) as ReminderChoice),
  }
}

export function billFromDraft(
  draft: BillDraft,
  id: string,
  existing?: Bill,
): { bill: Bill; errors?: undefined } | { bill?: undefined; errors: BillErrors } {
  const errors: BillErrors = {}
  const name = draft.name.trim()
  if (!name) errors.name = 'Give the bill a name, e.g. Dorm or Mobile.'

  const amount = parseMoney(draft.amount)
  if (amount === null || amount === 0) errors.amount = 'Enter an amount, e.g. 1800 or 450.50.'

  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate)) errors.dueDate = 'Pick the date it is due.'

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
      dueDate: draft.dueDate,
      repeat,
      paid: existing && existing.dueDate === draft.dueDate ? existing.paid : false,
      remindDaysBefore: draft.remind === 'none' ? null : (Number(draft.remind) as ReminderDays),
    },
  }
}
