/** Logging spending: categories, the full form, and the editable quick buttons. */

import type { ISODate } from './dates'
import type { Expense, ExpenseCategory, QuickButton } from './model'
import { formatNumber, parseMoney } from './money'

/** Categories the student can pick. "bills" is only used for bill payments. */
export const CATEGORIES: { value: Exclude<ExpenseCategory, 'bills'>; label: string }[] = [
  { value: 'food', label: 'Food & canteen' },
  { value: 'groceries', label: 'Groceries' },
  { value: 'transport', label: 'Transport' },
  { value: 'medicine', label: 'Medicine & doctor' },
  { value: 'other', label: 'Other' },
]

export function categoryLabel(c: ExpenseCategory): string {
  if (c === 'bills') return 'Bill'
  return CATEGORIES.find((x) => x.value === c)?.label ?? 'Other'
}

export interface ExpenseDraft {
  amount: string
  category: Exclude<ExpenseCategory, 'bills'>
  note: string
  date: ISODate
}

export type ExpenseErrors = Partial<Record<'amount' | 'date', string>>

export function emptyExpenseDraft(today: ISODate): ExpenseDraft {
  return { amount: '', category: 'food', note: '', date: today }
}

export function expenseFromDraft(
  d: ExpenseDraft,
  id: string,
  today: ISODate,
): { expense: Expense; errors?: undefined } | { expense?: undefined; errors: ExpenseErrors } {
  const errors: ExpenseErrors = {}
  const amount = parseMoney(d.amount)
  if (amount === null || amount === 0) errors.amount = 'Enter how much you spent.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) errors.date = 'Pick a date.'
  else if (d.date > today) errors.date = "Spending can't be in the future."
  if (Object.keys(errors).length) return { errors }
  return { expense: { id, amount: amount!, date: d.date, category: d.category, note: d.note.trim() } }
}

/** The expense a quick button logs, with the amount the student confirmed. */
export function quickExpense(button: QuickButton, amount: number, id: string, today: ISODate): Expense {
  return { id, amount, date: today, category: button.category, note: button.label }
}

// ---- Editing the quick buttons -------------------------------------------

export interface QuickButtonDraft {
  id: string
  label: string
  amount: string
  category: Exclude<ExpenseCategory, 'bills'>
}

export const MAX_QUICK_BUTTONS = 6

export function quickButtonDrafts(buttons: QuickButton[]): QuickButtonDraft[] {
  return buttons.map((b) => ({
    id: b.id,
    label: b.label,
    amount: formatNumber(b.amount).replace(/,/g, ''),
    category: b.category === 'bills' ? 'other' : b.category,
  }))
}

/** Validates all rows; returns the buttons, or an error message per row index. */
export function quickButtonsFromDrafts(
  drafts: QuickButtonDraft[],
): { buttons: QuickButton[]; errors?: undefined } | { buttons?: undefined; errors: Record<number, string> } {
  const errors: Record<number, string> = {}
  const buttons: QuickButton[] = []
  drafts.forEach((d, i) => {
    const label = d.label.trim()
    const amount = parseMoney(d.amount)
    if (!label) errors[i] = 'Give this button a name.'
    else if (label.length > 20) errors[i] = 'Keep the name short (20 letters max).'
    else if (amount === null || amount === 0) errors[i] = 'Enter a default amount.'
    else buttons.push({ id: d.id, label, amount, category: d.category })
  })
  return Object.keys(errors).length ? { errors } : { buttons }
}
