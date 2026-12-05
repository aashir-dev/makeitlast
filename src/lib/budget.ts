/**
 * MakeItLast money calculations. Pure functions only: no storage, no clock.
 * All amounts are integers in the smallest currency unit (kopecks, cents).
 *
 * See CLAUDE.md → "Core calculation" for the rules these functions implement.
 */

import { addDays, addMonths, daysBetween, type ISODate } from './dates'

export type Repeat =
  | { kind: 'once' }
  | { kind: 'monthly' }
  | { kind: 'yearly' }
  | { kind: 'everyNDays'; days: number }

export interface Bill {
  id: string
  name: string
  /** Amount of the next payment (editable each cycle). */
  amount: number
  /** Next unpaid due date. Ticking "paid" moves a repeating bill forward. */
  dueDate: ISODate
  repeat: Repeat
  paid: boolean
}

export interface Income {
  amount: number
  status: 'expected' | 'received'
}

export interface Expense {
  amount: number
  date: ISODate
  /**
   * Set when this is a bill payment. Bill money was already set aside, so paying
   * it doesn't count as today's spending: it leaves the balance straight away.
   */
  billId?: string
}

export interface BudgetInput {
  today: ISODate
  /** Money the student had when they started using the app. */
  startingBalance: number
  incomes: Income[]
  /**
   * Everything spent since the starting balance, including bill payments
   * (paying a bill is recorded as an expense, so the balance goes down).
   */
  expenses: Expense[]
  bills: Bill[]
  buffer: number
  /** Sum of money set aside across all savings goals. */
  savedInGoals: number
  /** Daily food amount; 0 means not set. */
  foodMinimum: number
  /** Date the next income is expected, or null if unknown. */
  nextIncomeDate: ISODate | null
  /**
   * Used only when `nextIncomeDate` is null: "make it last N days" counted from
   * `start` (the day the student chose it), so the count goes down each day.
   */
  makeItLast?: { start: ISODate; days: number }
}

export interface BillOccurrence {
  billId: string
  name: string
  amount: number
  dueDate: ISODate
}

export interface TimelineEntry extends BillOccurrence {
  /** Money left after this bill is paid. */
  leftAfter: number
}

export interface BudgetResult {
  /** Balance right now, including today's expenses. */
  balance: number
  /** Balance at the start of today (today's expenses excluded). */
  startOfDayBalance: number
  /** The date the money has to last until (next income or end of chosen period). */
  untilDate: ISODate | null
  daysLeft: number
  /** Unpaid bill payments due on or before `untilDate`, in date order. */
  billsBeforeIncome: BillOccurrence[]
  billsTotal: number
  /** Can be negative when bills, buffer and goals exceed the money. */
  spendable: number
  /** Fixed for the whole day. Never below 0. */
  safeToday: number
  spentToday: number
  /** safeToday − spentToday. Negative means today went over. */
  leftToday: number
  /** Balance now minus all bills before income (buffer and goals not subtracted). */
  leftAfterAllBills: number
  timeline: TimelineEntry[]
  /**
   * Next income date has passed and the money hasn't come. The numbers then assume
   * it arrives LATE_INCOME_ASSUMED_DAYS from today; the UI should point to Late Money Mode.
   */
  incomeLate: boolean
  /** No next income date and no "make it last" period chosen. */
  needsPeriod: boolean
  /** safeToday is below the daily food minimum. */
  belowFoodMinimum: boolean
  /** How much is missing to cover bills, buffer and goals (0 if nothing missing). */
  shortfall: number
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/** When income is late, assume it arrives this many days from today. */
export const LATE_INCOME_ASSUMED_DAYS = 7

/** Income date has passed and the money hasn't come. On the day itself it isn't late yet. */
export function isIncomeLate(today: ISODate, nextIncomeDate: ISODate | null): boolean {
  return nextIncomeDate !== null && daysBetween(nextIncomeDate, today) > 0
}

/**
 * The date the money has to last until, or null if the student hasn't set one.
 * If income is late, assume it comes LATE_INCOME_ASSUMED_DAYS from today, so the
 * app never says "spend everything today" while the student waits.
 */
export function untilDate(
  input: Pick<BudgetInput, 'today' | 'nextIncomeDate' | 'makeItLast'>,
): ISODate | null {
  if (isIncomeLate(input.today, input.nextIncomeDate)) {
    return addDays(input.today, LATE_INCOME_ASSUMED_DAYS)
  }
  if (input.nextIncomeDate) return input.nextIncomeDate
  if (input.makeItLast) return addDays(input.makeItLast.start, input.makeItLast.days)
  return null
}

/**
 * Days the money must cover, today included: today through the day before
 * `until`. Income in 22 days → 22. Income tomorrow → 1. Minimum 1.
 */
export function daysLeft(today: ISODate, until: ISODate | null): number {
  if (!until) return 1
  return Math.max(1, daysBetween(today, until))
}

/**
 * The `step`-th occurrence of a repeating date (step 0 is `dueDate` itself),
 * or null when a one-time item has no further occurrence.
 */
export function nextOccurrence(dueDate: ISODate, repeat: Repeat, step: number): ISODate | null {
  switch (repeat.kind) {
    case 'once':
      return step === 0 ? dueDate : null
    case 'monthly':
      return addMonths(dueDate, step)
    case 'yearly':
      return addMonths(dueDate, step * 12)
    case 'everyNDays':
      return addDays(dueDate, step * Math.max(1, repeat.days))
  }
}

/**
 * All unpaid bill payments due on or before `until` (bills due on the income date
 * itself count). Overdue unpaid bills are included. A repeating bill can appear
 * more than once, e.g. a weekly bill over a 22-day period.
 */
export function billsDueBy(bills: Bill[], until: ISODate): BillOccurrence[] {
  const out: BillOccurrence[] = []
  for (const bill of bills) {
    if (bill.paid) continue
    for (let step = 0; step < 1000; step++) {
      const date = nextOccurrence(bill.dueDate, bill.repeat, step)
      if (!date || daysBetween(date, until) < 0) break
      out.push({ billId: bill.id, name: bill.name, amount: bill.amount, dueDate: date })
    }
  }
  return out.sort((a, b) => daysBetween(b.dueDate, a.dueDate) || a.name.localeCompare(b.name))
}

/** Running "money left" after each bill, e.g. `10 Dec · Dorm 1,800 → 23,200 left`. */
export function billTimeline(balance: number, bills: BillOccurrence[]): TimelineEntry[] {
  let left = balance
  return bills.map((b) => {
    left -= b.amount
    return { ...b, leftAfter: left }
  })
}

export function calculateBudget(input: BudgetInput): BudgetResult {
  const { today } = input

  const received = sum(input.incomes.filter((i) => i.status === 'received').map((i) => i.amount))
  // Today's everyday spending is kept out of the start-of-day balance so safe_today
  // stays fixed. Bill payments are not everyday spending and always count at once.
  const isTodaysSpending = (e: Expense) => !e.billId && daysBetween(e.date, today) <= 0
  const spentBeforeToday = sum(input.expenses.filter((e) => !isTodaysSpending(e)).map((e) => e.amount))
  const spentToday = sum(
    input.expenses.filter((e) => !e.billId && e.date === today).map((e) => e.amount),
  )
  const allSpent = sum(input.expenses.map((e) => e.amount))

  const startOfDayBalance = input.startingBalance + received - spentBeforeToday
  const balance = input.startingBalance + received - allSpent

  const until = untilDate(input)
  const days = daysLeft(today, until)
  const billsBeforeIncome = until ? billsDueBy(input.bills, until) : []
  const billsTotal = sum(billsBeforeIncome.map((b) => b.amount))

  const spendable = startOfDayBalance - billsTotal - input.buffer - input.savedInGoals
  const safeToday = spendable > 0 ? Math.floor(spendable / days) : 0

  return {
    balance,
    startOfDayBalance,
    untilDate: until,
    daysLeft: days,
    billsBeforeIncome,
    billsTotal,
    spendable,
    safeToday,
    spentToday,
    leftToday: safeToday - spentToday,
    leftAfterAllBills: balance - billsTotal,
    timeline: billTimeline(balance, billsBeforeIncome),
    incomeLate: isIncomeLate(today, input.nextIncomeDate),
    needsPeriod: until === null,
    belowFoodMinimum: input.foodMinimum > 0 && safeToday < input.foodMinimum,
    shortfall: spendable < 0 ? -spendable : 0,
  }
}
