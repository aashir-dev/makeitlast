/**
 * Late Money Mode: "what if my income is 1, 2 or 4 weeks late?"
 * Pure functions; see CLAUDE.md → Version 1 features → Late Money Mode.
 */

import { billsDueBy, calculateBudget, type BillOccurrence } from './budget'
import { addDays, daysBetween, type ISODate } from './dates'
import { nextIncomeDate, toBudgetInput, type AppData, type Bill } from './model'
import { sourceLabel } from './moneyForms'
import { shortDate } from './reminders'

export const LATE_WEEKS = [1, 2, 4] as const
export type LateWeeks = (typeof LATE_WEEKS)[number]

/** Names that usually can't wait: a roof, health, staying reachable. */
const ESSENTIAL = /dorm|rent|hostel|housing|room|общежит|аренд|medical|insurance|health|страх|mobile|phone|sim|связь|electric|water|gas|utilit|tuition/i

/** Must this bill be paid even if money is late? The student's choice wins. */
export function isEssential(bill: Pick<Bill, 'name' | 'essential'>): boolean {
  return bill.essential ?? ESSENTIAL.test(bill.name)
}

export interface LatePlan {
  weeksLate: LateWeeks
  /** When the income was expected. */
  expectedOn: ISODate
  /** When it would arrive if this late (counted from today if already late). */
  arrivesOn: ISODate
  /** Days to cover, today included. */
  days: number
  /** Money now (balance). */
  money: number
  /** Money in savings goals (not counted, but could be used in an emergency). */
  inGoals: number
  mustPay: BillOccurrence[]
  canWait: BillOccurrence[]
  mustPayTotal: number
  canWaitTotal: number
  /**
   * (money − savings goals − must-pay bills) ÷ days, never below 0.
   * The buffer counts: this is what it's for.
   */
  survivalDaily: number
  /** Survival daily if the can-wait bills are paid too. */
  dailyIfAllPaid: number
  /** At today's normal daily amount, the date the money would run out (null if it lasts). */
  runsOutOn: ISODate | null
  foodMinimum: number
  /** How much more is needed to cover the food minimum every day (0 if enough). */
  foodGap: number
}

/**
 * Plans for income arriving `weeksLate` weeks late. Returns null when no
 * income is expected (nothing to be late).
 */
export function latePlan(data: AppData, today: ISODate, weeksLate: LateWeeks): LatePlan | null {
  const expectedOn = nextIncomeDate(data.incomes)
  if (!expectedOn) return null

  const start = daysBetween(today, expectedOn) > 0 ? expectedOn : today
  const arrivesOn = addDays(start, weeksLate * 7)
  const days = Math.max(1, daysBetween(today, arrivesOn))

  const normal = calculateBudget(toBudgetInput(data, today))
  const money = normal.balance
  const inGoals = data.goals.reduce((s, g) => s + g.saved, 0)

  const byId = new Map(data.bills.map((b) => [b.id, b]))
  // Bills due on the arrival day count, as in the normal plan.
  const due = billsDueBy(data.bills, arrivesOn)
  const mustPay = due.filter((o) => isEssential(byId.get(o.billId)!))
  const canWait = due.filter((o) => !isEssential(byId.get(o.billId)!))
  const mustPayTotal = mustPay.reduce((s, o) => s + o.amount, 0)
  const canWaitTotal = canWait.reduce((s, o) => s + o.amount, 0)

  // Money in savings goals stays set aside; the screen mentions it as a backup.
  const left = money - inGoals - mustPayTotal
  const perDay = (x: number) => (x > 0 ? Math.floor(x / days) : 0)
  const survivalDaily = perDay(left)
  const dailyIfAllPaid = perDay(left - canWaitTotal)

  // Keep spending today's normal amount: when does the money (after must-pay bills) run out?
  let runsOutOn: ISODate | null = null
  const usual = normal.safeToday
  if (left <= 0) runsOutOn = today
  else if (usual > 0) {
    const lastsDays = Math.floor(left / usual)
    if (lastsDays < days) runsOutOn = addDays(today, lastsDays)
  }

  const foodMinimum = data.settings.foodMinimum
  const foodGap = foodMinimum > 0 ? Math.max(0, foodMinimum * days - Math.max(0, left)) : 0

  return {
    weeksLate,
    expectedOn,
    arrivesOn,
    days,
    money,
    inGoals,
    mustPay,
    canWait,
    mustPayTotal,
    canWaitTotal,
    survivalDaily,
    dailyIfAllPaid,
    runsOutOn,
    foodMinimum,
    foodGap,
  }
}

/**
 * A short, polite text the student can show a dorm office or coordinator.
 * No personal details: they add their own name if they want.
 */
export function lateSummary(plan: LatePlan, data: AppData, money: (m: number) => string): string {
  const expected = data.incomes
    .filter((i) => i.status === 'expected' && i.date === plan.expectedOn)
    .map((i) => (i.name === sourceLabel(i.source) ? sourceLabel(i.source).toLowerCase() : i.name))
  const what = expected.length ? expected.join(' and ') : 'income'
  const weeks = `${plan.weeksLate} ${plan.weeksLate === 1 ? 'week' : 'weeks'}`

  const lines = [
    'Hello,',
    '',
    `My ${what}, expected on ${shortDate(plan.expectedOn)}, may arrive about ${weeks} late (around ${shortDate(plan.arrivesOn)}).`,
    `Right now I have ${money(plan.money)}.`,
  ]
  if (plan.mustPay.length) {
    lines.push(
      `Before then I must pay: ${plan.mustPay.map((b) => `${b.name} ${money(b.amount)} (${shortDate(b.dueDate)})`).join(', ')}.`,
    )
  }
  lines.push(`That leaves about ${money(plan.survivalDaily)} a day for food and essentials for ${plan.days} days.`)
  if (plan.foodGap > 0) {
    lines.push(`To cover basic food (${money(plan.foodMinimum)} a day), I would need about ${money(plan.foodGap)} more.`)
  }
  lines.push(
    '',
    plan.foodGap > 0 || plan.survivalDaily === 0
      ? 'Could you help me with a payment delay or any support available until my money arrives?'
      : 'Could we agree on a short payment delay until my money arrives, if needed?',
    '',
    'Thank you.',
  )
  return lines.join('\n')
}
