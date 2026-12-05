/**
 * The app's stored data, and pure helpers that change it.
 * All amounts are integers in the smallest currency unit (kopecks, cents).
 * No storage code here: see src/data/db.ts.
 */

import type { DayRecord } from './analytics'
import {
  nextOccurrence,
  type Bill as BudgetBill,
  type BudgetInput,
  type Repeat,
} from './budget'
import type { ISODate } from './dates'

export type { Repeat } from './budget'

export type IncomeSource = 'stipend' | 'job' | 'freelance' | 'parents' | 'gift' | 'other'

export interface Income {
  id: string
  source: IncomeSource
  name: string
  amount: number
  /** Expected: when it should arrive. Received: when it arrived. */
  date: ISODate
  status: 'expected' | 'received'
  /** Once, monthly or every N days. */
  repeat: Repeat
}

export type ReminderDays = 1 | 3 | 7

export interface Bill extends BudgetBill {
  /** Show a banner and set a calendar alarm this many days before; null = no reminder. */
  remindDaysBefore: ReminderDays | null
  /**
   * Late Money Mode: must this be paid even if income is late? Unset means
   * guessed from the name (see isEssential in lateMoney.ts).
   */
  essential?: boolean
  /**
   * The student didn't know the due date, so the app picked one (see
   * assumedDueDate in billForm.ts). Shown as "date not sure" until a real date
   * is set or the bill is paid.
   */
  dateUnsure?: boolean
}

export type ExpenseCategory =
  | 'food'
  | 'groceries'
  | 'transport'
  | 'medicine'
  | 'bills'
  | 'other'

export interface Expense {
  id: string
  amount: number
  date: ISODate
  category: ExpenseCategory
  note: string
  /** Set when this expense is a bill payment. */
  billId?: string
}

export interface Goal {
  id: string
  name: string
  target: number
  /** Money set aside so far (not spendable). */
  saved: number
}

export interface QuickButton {
  id: string
  label: string
  category: ExpenseCategory
  amount: number
}

export type MedicalCoverage = 'covered' | 'partly' | 'self'

export interface Settings {
  /** ISO 4217 code, e.g. RUB, USD, EUR. */
  currency: string
  startingBalance: number
  /** Day the starting balance was entered. */
  startDate: ISODate
  buffer: number
  foodMinimum: number
  /** Used only when there is no expected income: "make it last N days". */
  makeItLast: { start: ISODate; days: number } | null
  medicalCoverage: MedicalCoverage | null
  quickButtons: QuickButton[]
  onboarded: boolean
}

export function defaultSettings(today: ISODate): Settings {
  return {
    currency: 'RUB',
    startingBalance: 0,
    startDate: today,
    buffer: 0,
    foodMinimum: 0,
    makeItLast: null,
    medicalCoverage: null,
    quickButtons: [
      { id: 'canteen', label: 'Canteen', category: 'food', amount: 25000 },
      { id: 'groceries', label: 'Groceries', category: 'groceries', amount: 80000 },
      { id: 'transport', label: 'Transport', category: 'transport', amount: 6500 },
    ],
    onboarded: false,
  }
}

/** Everything the app stores. Also the shape of the JSON backup file. */
export interface AppData {
  settings: Settings
  incomes: Income[]
  bills: Bill[]
  expenses: Expense[]
  goals: Goal[]
  /** Each day's safe amount, recorded when the app is opened (for Insights). */
  days?: DayRecord[]
}

export function newId(): string {
  return crypto.randomUUID()
}

/** The earliest expected income date, or null if no income is expected. */
export function nextIncomeDate(incomes: Income[]): ISODate | null {
  const dates = incomes.filter((i) => i.status === 'expected').map((i) => i.date)
  return dates.length ? dates.sort()[0] : null
}

/** Turns stored data into the input for calculateBudget. */
export function toBudgetInput(data: AppData, today: ISODate): BudgetInput {
  const s = data.settings
  return {
    today,
    startingBalance: s.startingBalance,
    incomes: data.incomes,
    expenses: data.expenses,
    bills: data.bills,
    buffer: s.buffer,
    savedInGoals: data.goals.reduce((sum, g) => sum + g.saved, 0),
    foodMinimum: s.foodMinimum,
    nextIncomeDate: nextIncomeDate(data.incomes),
    makeItLast: s.makeItLast ?? undefined,
  }
}

/**
 * Paying a bill: records the amount actually paid as an expense (so the balance
 * goes down), then moves a repeating bill to its next due date with the next
 * amount (prefilled in the UI with the last one). A one-time bill is marked paid.
 */
export function payBill(
  bill: Bill,
  paidAmount: number,
  nextAmount: number,
  today: ISODate,
): { bill: Bill; expense: Expense } {
  const expense: Expense = {
    id: newId(),
    amount: paidAmount,
    date: today,
    category: 'bills',
    note: bill.name,
    billId: bill.id,
  }
  const next = nextDueAfterPaying(bill, today)
  const updated: Bill = next
    ? { ...bill, dueDate: next, amount: nextAmount, paid: false, dateUnsure: undefined }
    : { ...bill, paid: true, dateUnsure: undefined }
  return { bill: updated, expense }
}

/**
 * The next due date after paying, or null for a one-time bill. If the date was
 * a guess, the day it was actually paid is the real date, so repeats count from
 * there: an unsure monthly bill paid on 9 Dec is next due on 9 Jan.
 */
export function nextDueAfterPaying(bill: Bill, today: ISODate): ISODate | null {
  return nextOccurrence(bill.dateUnsure ? today : bill.dueDate, bill.repeat, 1)
}

/**
 * Money arrived: marks the income received with the actual amount and today's
 * date. For repeating income, also returns the next expected one.
 */
export function receiveIncome(
  income: Income,
  actualAmount: number,
  today: ISODate,
): { received: Income; next: Income | null } {
  const received: Income = { ...income, amount: actualAmount, date: today, status: 'received' }
  const nextDate = nextOccurrence(income.date, income.repeat, 1)
  const next: Income | null = nextDate
    ? { ...income, id: newId(), date: nextDate, status: 'expected' }
    : null
  return { received, next }
}

/** Checks that a parsed backup file has the right shape before importing it. */
export function isAppData(value: unknown): value is AppData {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  const isList = (x: unknown) => Array.isArray(x)
  const s = v.settings as Record<string, unknown> | undefined
  return (
    typeof s === 'object' &&
    s !== null &&
    typeof s.currency === 'string' &&
    Number.isInteger(s.startingBalance) &&
    isList(v.incomes) &&
    isList(v.bills) &&
    isList(v.expenses) &&
    isList(v.goals)
  )
}
