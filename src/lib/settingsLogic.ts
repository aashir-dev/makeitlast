/** Settings helpers: currencies, buffer suggestion, balance fix and medical insurance. */

import { calculateBudget } from './budget'
import { daysBetween, type ISODate } from './dates'
import { nextIncomeDate, toBudgetInput, type AppData, type Bill, type Goal, type MedicalCoverage } from './model'

export const CURRENCIES: { value: string; label: string }[] = [
  { value: 'RUB', label: 'RUB · Russian ruble' },
  { value: 'USD', label: 'USD · US dollar' },
  { value: 'EUR', label: 'EUR · Euro' },
  { value: 'GBP', label: 'GBP · British pound' },
  { value: 'INR', label: 'INR · Indian rupee' },
  { value: 'CNY', label: 'CNY · Chinese yuan' },
  { value: 'KZT', label: 'KZT · Kazakh tenge' },
  { value: 'UZS', label: 'UZS · Uzbek som' },
  { value: 'TJS', label: 'TJS · Tajik somoni' },
  { value: 'KGS', label: 'KGS · Kyrgyz som' },
  { value: 'TRY', label: 'TRY · Turkish lira' },
  { value: 'EGP', label: 'EGP · Egyptian pound' },
  { value: 'NGN', label: 'NGN · Nigerian naira' },
  { value: 'PKR', label: 'PKR · Pakistani rupee' },
]

/** What a bill costs per month on average (one-time bills: 0). */
export function monthlyCost(bill: Pick<Bill, 'amount' | 'repeat'>): number {
  switch (bill.repeat.kind) {
    case 'monthly':
      return bill.amount
    case 'yearly':
      return Math.round(bill.amount / 12)
    case 'everyNDays':
      return Math.round((bill.amount * 30) / Math.max(1, bill.repeat.days))
    case 'once':
      return 0
  }
}

/** Suggested buffer: one month of repeating bills + 7 days of food. */
export function suggestedBuffer(data: AppData): number {
  const bills = data.bills.filter((b) => !b.paid).reduce((s, b) => s + monthlyCost(b), 0)
  return bills + 7 * data.settings.foodMinimum
}

/**
 * "I actually have X": changes the starting balance so the current balance
 * becomes X, without touching the income and spending history.
 */
export function startingBalanceFor(data: AppData, today: ISODate, actualBalance: number): number {
  const current = calculateBudget(toBudgetInput(data, today)).balance
  return data.settings.startingBalance + (actualBalance - current)
}

// ---- Medical insurance ---------------------------------------------------

export const MEDICAL_BILL_ID = 'medical-insurance'
export const MEDICAL_GOAL_ID = 'medical-insurance-goal'

export interface MedicalInput {
  coverage: MedicalCoverage
  /** Your share (partly) or full amount (self); ignored when covered. */
  amount: number
  dueDate: ISODate
  repeat: 'monthly' | 'yearly'
}

export interface MedicalPlan {
  /** Bill to save, or null to remove it (fully covered). */
  bill: Bill | null
  /**
   * Savings goal for a payment due after the next income, or null to remove it.
   * Keeps money already saved towards it.
   */
  goal: Goal | null
  /** Suggested amount to set aside each month, if there's a goal. */
  monthlySetAside: number
}

/**
 * Turns the medical question into a normal bill, plus a savings goal when the
 * payment is due after the next income (so a big yearly payment isn't a surprise).
 */
export function medicalPlan(input: MedicalInput, data: AppData, today: ISODate): MedicalPlan {
  const existingGoal = data.goals.find((g) => g.id === MEDICAL_GOAL_ID)
  if (input.coverage === 'covered' || input.amount <= 0) {
    // Keep a goal that already has money in it; the student decides what to do with it.
    return { bill: null, goal: existingGoal && existingGoal.saved > 0 ? existingGoal : null, monthlySetAside: 0 }
  }

  const existingBill = data.bills.find((b) => b.id === MEDICAL_BILL_ID)
  const bill: Bill = {
    id: MEDICAL_BILL_ID,
    name: 'Medical insurance',
    amount: input.amount,
    dueDate: input.dueDate,
    repeat: { kind: input.repeat },
    paid: false,
    remindDaysBefore: existingBill?.remindDaysBefore ?? 7,
    essential: true,
  }

  const income = nextIncomeDate(data.incomes)
  const dueAfterIncome = income === null || daysBetween(income, input.dueDate) > 0
  if (!dueAfterIncome) {
    return { bill, goal: existingGoal && existingGoal.saved > 0 ? existingGoal : null, monthlySetAside: 0 }
  }

  const saved = existingGoal?.saved ?? 0
  const months = Math.max(1, Math.floor(daysBetween(today, input.dueDate) / 30))
  return {
    bill,
    goal: { id: MEDICAL_GOAL_ID, name: 'Medical insurance', target: input.amount, saved },
    monthlySetAside: Math.ceil(Math.max(0, input.amount - saved) / months),
  }
}
