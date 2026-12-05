/**
 * Demo data for trying the app and for screenshots. Made-up numbers only
 * (see CLAUDE.md → Sample data). Dates are relative to today.
 */

import type { DayRecord } from '../lib/analytics'
import { addDays, addMonths, daysBetween, startOfMonth, startOfWeek, type ISODate } from '../lib/dates'
import { defaultSettings, type AppData, type Expense, type Income } from '../lib/model'

const rub = (n: number) => n * 100

/**
 * The demo. With `history`, it also has about five months of made-up past
 * spending, received stipends and bill payments, so Insights has something to
 * show. The balance today is 25,000 ₽ either way.
 */
export function demoData(today: ISODate, { history = false } = {}): AppData {
  const data = baseDemo(today)
  return history ? withHistory(data, today) : data
}

function baseDemo(today: ISODate): AppData {
  return {
    settings: {
      ...defaultSettings(today),
      startingBalance: rub(25000),
      foodMinimum: rub(300),
      onboarded: true,
    },
    incomes: [
      {
        id: 'demo-stipend',
        source: 'stipend',
        name: 'Stipend',
        amount: rub(20000),
        date: addDays(today, 22),
        status: 'expected',
        repeat: { kind: 'monthly' },
      },
    ],
    bills: [
      { id: 'demo-dorm', name: 'Dorm', amount: rub(1800), dueDate: addDays(today, 2), repeat: { kind: 'monthly' }, paid: false, remindDaysBefore: 3 },
      { id: 'demo-metro', name: 'Metro pass', amount: rub(900), dueDate: addDays(today, 11), repeat: { kind: 'monthly' }, paid: false, remindDaysBefore: 3 },
      { id: 'demo-mobile', name: 'Mobile', amount: rub(450), dueDate: addDays(today, 15), repeat: { kind: 'monthly' }, paid: false, remindDaysBefore: 1 },
      { id: 'demo-vpn', name: 'VPN', amount: rub(500), dueDate: addDays(today, 20), repeat: { kind: 'monthly' }, paid: false, remindDaysBefore: 1 },
    ],
    expenses: [],
    goals: [],
  }
}

/** A repeatable "random" number in [0, 1) for a day and a slot. */
function chance(day: number, slot: number): number {
  const x = Math.sin(day * 12.9898 + slot * 78.233) * 43758.5453
  return x - Math.floor(x)
}

function withHistory(data: AppData, today: ISODate): AppData {
  const from = startOfMonth(addMonths(today, -5))
  const expenses: Expense[] = []
  const days: DayRecord[] = []
  const add = (date: ISODate, amount: number, category: Expense['category'], note: string, billId?: string) =>
    expenses.push({ id: `demo-${date}-${expenses.length}`, date, amount: rub(amount), category, note, billId })

  for (let date = from; date < today; date = addDays(date, 1)) {
    const n = daysBetween('2000-01-01', date)
    const weekday = daysBetween(startOfWeek(date), date) // 0 = Monday
    const weekend = weekday >= 5
    // Each month spends a little differently.
    const mood = 0.85 + chance(Number(date.slice(5, 7)), 9) * 0.35
    const spend = (amount: number, category: Expense['category'], note: string) => {
      const a = Math.round(amount * mood)
      add(date, a, category, note)
    }
    if (chance(n, 1) < (weekend ? 0.4 : 0.8)) spend(250, 'food', 'Canteen')
    if (!weekend && chance(n, 2) < 0.75) spend(130, 'transport', 'Metro')
    if (weekday === 5 || chance(n, 3) < 0.06) spend(650 + Math.round(chance(n, 4) * 400), 'groceries', 'Groceries')
    if (chance(n, 5) < 0.08) spend(300 + Math.round(chance(n, 6) * 1200), 'other', '')
    if (chance(n, 7) < 0.025) spend(450, 'medicine', 'Pharmacy')
    days.push({ date, safe: rub(Math.round(850 + chance(n, 8) * 300)) })
  }

  // Bills paid each month on their due day, and the stipend that arrived.
  const incomes: Income[] = [...data.incomes]
  for (let k = 1; k <= 6; k++) {
    for (const bill of data.bills) {
      const due = addMonths(bill.dueDate, -k)
      if (due >= from && due < today) add(due, bill.amount / 100, 'bills', bill.name, bill.id)
    }
    const arrived = addMonths(data.incomes[0].date, -k)
    if (arrived >= from && arrived < today) {
      incomes.push({ ...data.incomes[0], id: `demo-stipend-${k}`, date: arrived, status: 'received', repeat: { kind: 'once' } })
    }
  }

  const received = incomes.filter((i) => i.status === 'received').reduce((s, i) => s + i.amount, 0)
  const spentTotal = expenses.reduce((s, e) => s + e.amount, 0)
  expenses.sort((a, b) => a.date.localeCompare(b.date))
  return {
    ...data,
    // Keeps today's balance at 25,000 ₽.
    settings: { ...data.settings, startingBalance: data.settings.startingBalance - received + spentTotal },
    incomes,
    expenses,
    days,
  }
}
