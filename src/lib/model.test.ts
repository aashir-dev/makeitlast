import { describe, expect, it } from 'vitest'
import { calculateBudget } from './budget'
import {
  defaultSettings,
  isAppData,
  nextIncomeDate,
  payBill,
  receiveIncome,
  toBudgetInput,
  type AppData,
  type Bill,
  type Income,
} from './model'

const rub = (n: number) => n * 100

const metro: Bill = {
  id: 'metro',
  name: 'Metro pass',
  amount: rub(900),
  dueDate: '2026-12-16',
  repeat: { kind: 'monthly' },
  paid: false,
  remindDaysBefore: 3,
}

const stipend: Income = {
  id: 'st',
  source: 'stipend',
  name: 'Stipend',
  amount: rub(20000),
  date: '2026-12-27',
  status: 'expected',
  repeat: { kind: 'monthly' },
}

describe('payBill', () => {
  it('records the actual amount as an expense and moves a monthly bill on', () => {
    const { bill, expense } = payBill(metro, rub(906), rub(950), '2026-12-15')
    expect(expense).toMatchObject({
      amount: rub(906),
      date: '2026-12-15',
      category: 'bills',
      billId: 'metro',
      note: 'Metro pass',
    })
    expect(bill.dueDate).toBe('2027-01-16')
    expect(bill.amount).toBe(rub(950))
    expect(bill.paid).toBe(false)
  })

  it('marks a one-time bill as paid without moving it', () => {
    const once: Bill = { ...metro, repeat: { kind: 'once' } }
    const { bill } = payBill(once, rub(900), rub(900), '2026-12-15')
    expect(bill.paid).toBe(true)
    expect(bill.dueDate).toBe('2026-12-16')
  })

  it('moves an every-N-days bill by N days', () => {
    const weekly: Bill = { ...metro, repeat: { kind: 'everyNDays', days: 7 } }
    expect(payBill(weekly, 1, 1, '2026-12-16').bill.dueDate).toBe('2026-12-23')
  })
})

describe('payBill with an unsure date', () => {
  const unsure: Bill = { ...metro, dueDate: '2026-12-12', dateUnsure: true }

  it('counts the next month from the day it was actually paid, and drops the mark', () => {
    const { bill } = payBill(unsure, rub(900), rub(900), '2026-12-09')
    expect(bill.dueDate).toBe('2027-01-09')
    expect(bill.dateUnsure).toBeUndefined()
  })

  it('drops the mark from a paid one-time bill', () => {
    const { bill } = payBill({ ...unsure, repeat: { kind: 'once' } }, rub(900), rub(900), '2026-12-09')
    expect(bill).toMatchObject({ paid: true, dateUnsure: undefined })
  })
})

describe('receiveIncome', () => {
  it('marks income received with the real amount and date, and expects the next one', () => {
    const { received, next } = receiveIncome(stipend, rub(19500), '2026-12-28')
    expect(received).toMatchObject({ id: 'st', amount: rub(19500), date: '2026-12-28', status: 'received' })
    expect(next).toMatchObject({ date: '2027-01-27', status: 'expected', amount: rub(20000) })
    expect(next?.id).not.toBe('st')
  })

  it('does not create a next income for one-time money', () => {
    const gift: Income = { ...stipend, source: 'gift', repeat: { kind: 'once' } }
    expect(receiveIncome(gift, rub(1000), '2026-12-28').next).toBeNull()
  })
})

describe('nextIncomeDate', () => {
  it('is the earliest expected income', () => {
    const later: Income = { ...stipend, id: 'job', date: '2027-01-03' }
    const sooner: Income = { ...stipend, id: 'home', date: '2026-12-20' }
    const got: Income = { ...stipend, id: 'got', date: '2026-12-01', status: 'received' }
    expect(nextIncomeDate([later, got, sooner])).toBe('2026-12-20')
  })

  it('is null when nothing is expected', () => {
    expect(nextIncomeDate([])).toBeNull()
  })
})

describe('toBudgetInput', () => {
  it('feeds stored data into the budget calculation', () => {
    const data: AppData = {
      settings: { ...defaultSettings('2026-12-05'), startingBalance: rub(25000), buffer: rub(1000) },
      incomes: [stipend],
      bills: [metro],
      expenses: [],
      goals: [{ id: 'g', name: 'Laptop', target: rub(50000), saved: rub(2000) }],
    }
    const r = calculateBudget(toBudgetInput(data, '2026-12-05'))
    expect(r.daysLeft).toBe(22)
    // 25,000 − 900 metro − 1,000 buffer − 2,000 goal = 21,100
    expect(r.spendable).toBe(rub(21100))
  })
})

describe('isAppData', () => {
  const valid = {
    settings: defaultSettings('2026-12-05'),
    incomes: [],
    bills: [],
    expenses: [],
    goals: [],
  }

  it('accepts a backup with the right shape', () => {
    expect(isAppData(valid)).toBe(true)
  })

  it('rejects anything else', () => {
    expect(isAppData(null)).toBe(false)
    expect(isAppData('hello')).toBe(false)
    expect(isAppData({ ...valid, bills: 'nope' })).toBe(false)
    expect(isAppData({ ...valid, settings: { currency: 'RUB', startingBalance: 1.5 } })).toBe(false)
  })
})
