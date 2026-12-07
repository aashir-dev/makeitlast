/** Form state ↔ records for income and savings goals. */

import { daysBetween, type ISODate } from './dates'
import type { Goal, Income, IncomeSource, Repeat } from './model'
import { formatNumber, parseMoney } from './money'

export const SOURCES: { value: IncomeSource; label: string }[] = [
  { value: 'stipend', label: 'Scholarship / stipend' },
  { value: 'job', label: 'Part-time job' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'parents', label: 'Parents / family' },
  { value: 'gift', label: 'Gift' },
  { value: 'other', label: 'Other' },
]

export const sourceLabel = (s: IncomeSource) => SOURCES.find((x) => x.value === s)?.label ?? 'Other'

/** Amount as plain text for editing: 123450 → "1234.50", 180000 → "1800". */
export const amountText = (minor: number) => formatNumber(minor).replace(/,/g, '')

// ---- Income --------------------------------------------------------------

export type IncomeRepeatChoice = 'once' | 'monthly' | 'everyNDays'

export interface IncomeDraft {
  source: IncomeSource
  name: string
  amount: string
  date: ISODate
  status: Income['status']
  repeat: IncomeRepeatChoice
  everyDays: string
}

export type IncomeErrors = Partial<Record<'amount' | 'date' | 'everyDays', string>>

export function emptyIncomeDraft(today: ISODate): IncomeDraft {
  return { source: 'stipend', name: '', amount: '', date: today, status: 'expected', repeat: 'monthly', everyDays: '14' }
}

export function draftFromIncome(income: Income): IncomeDraft {
  const repeat: IncomeRepeatChoice = income.repeat.kind === 'yearly' ? 'once' : income.repeat.kind
  return {
    source: income.source,
    name: income.name === sourceLabel(income.source) ? '' : income.name,
    amount: amountText(income.amount),
    date: income.date,
    status: income.status,
    repeat,
    everyDays: income.repeat.kind === 'everyNDays' ? String(income.repeat.days) : '14',
  }
}

export function incomeFromDraft(
  d: IncomeDraft,
  id: string,
): { income: Income; errors?: undefined } | { income?: undefined; errors: IncomeErrors } {
  const errors: IncomeErrors = {}
  const amount = parseMoney(d.amount)
  if (amount === null || amount === 0) errors.amount = 'Enter an amount, e.g. 20000.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) errors.date = 'Pick a date.'

  let repeat: Repeat = { kind: d.repeat } as Repeat
  if (d.repeat === 'everyNDays') {
    const days = Number(d.everyDays)
    if (!Number.isInteger(days) || days < 1 || days > 366) errors.everyDays = 'Enter a number of days from 1 to 366.'
    else repeat = { kind: 'everyNDays', days }
  }

  if (Object.keys(errors).length) return { errors }
  return {
    income: {
      id,
      source: d.source,
      name: d.name.trim() || sourceLabel(d.source),
      amount: amount!,
      date: d.date,
      status: d.status,
      repeat,
    },
  }
}

// ---- Savings goals -------------------------------------------------------

export interface GoalDraft {
  name: string
  target: string
}

export type GoalErrors = Partial<Record<'name' | 'target', string>>

export function goalFromDraft(
  d: GoalDraft,
  id: string,
  saved = 0,
): { goal: Goal; errors?: undefined } | { goal?: undefined; errors: GoalErrors } {
  const errors: GoalErrors = {}
  const name = d.name.trim()
  if (!name) errors.name = 'Give the goal a name, e.g. Winter jacket or Emergency fund.'
  const target = parseMoney(d.target)
  if (target === null || target === 0) errors.target = 'Enter how much you want to save.'
  if (Object.keys(errors).length) return { errors }
  return { goal: { id, name, target: target!, saved } }
}

/**
 * Moves money into (+) or out of (−) a goal. You can't take out more than is in
 * it. Returns the updated goal, or an error message.
 */
export function moveGoalMoney(goal: Goal, amountText: string, direction: 'in' | 'out'): Goal | string {
  const amount = parseMoney(amountText)
  if (amount === null || amount === 0) return 'Enter an amount.'
  if (direction === 'out' && amount > goal.saved) {
    return `There's only ${formatNumber(goal.saved)} in this goal.`
  }
  return { ...goal, saved: goal.saved + (direction === 'in' ? amount : -amount) }
}

/** 0–100, for the progress bar. */
export function goalProgress(goal: Goal): number {
  if (goal.target <= 0) return 0
  return Math.min(100, Math.round((goal.saved / goal.target) * 100))
}

// ---- Got money -----------------------------------------------------------

/** How many days ahead an expected payment is offered as "did it arrive?". */
export const SUGGEST_DAYS_AHEAD = 3

/**
 * The expected income to ask about when money comes in: the earliest one that
 * is late or due within SUGGEST_DAYS_AHEAD days. Null if none is close.
 */
export function suggestedIncome(incomes: Income[], today: ISODate): Income | null {
  const soon = incomes
    .filter((i) => i.status === 'expected' && daysBetween(today, i.date) <= SUGGEST_DAYS_AHEAD)
    .sort((a, b) => a.date.localeCompare(b.date))
  return soon[0] ?? null
}

/**
 * Money that just came in and wasn't expected (or the student didn't pick the
 * expected one): a one-time received income dated today, named after its source.
 */
export function receivedToday(source: IncomeSource, amount: number, id: string, today: ISODate): Income {
  return { id, source, name: sourceLabel(source), amount, date: today, status: 'received', repeat: { kind: 'once' } }
}
