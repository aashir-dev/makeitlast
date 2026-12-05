import { describe, expect, it } from 'vitest'
import { demoData } from '../data/demo'
import { formatMoney } from './money'
import {
  CURRENCIES,
  medicalPlan,
  MEDICAL_GOAL_ID,
  monthlyCost,
  startingBalanceFor,
  suggestedBuffer,
} from './settingsLogic'

const rub = (n: number) => n * 100
const today = '2026-12-05'

describe('monthlyCost', () => {
  it('spreads bills over a month', () => {
    expect(monthlyCost({ amount: rub(900), repeat: { kind: 'monthly' } })).toBe(rub(900))
    expect(monthlyCost({ amount: rub(12000), repeat: { kind: 'yearly' } })).toBe(rub(1000))
    expect(monthlyCost({ amount: rub(200), repeat: { kind: 'everyNDays', days: 7 } })).toBe(85714)
    expect(monthlyCost({ amount: rub(500), repeat: { kind: 'once' } })).toBe(0)
  })
})

describe('suggestedBuffer', () => {
  it('is one month of bills plus 7 days of food', () => {
    // Demo: bills 3,650 + food 300 × 7 = 2,100 → 5,750
    expect(suggestedBuffer(demoData(today))).toBe(rub(5750))
  })
})

describe('startingBalanceFor', () => {
  it('adjusts the starting balance so the balance matches what the student has', () => {
    const data = demoData(today)
    data.expenses = [{ id: 'e', amount: rub(500), date: today, category: 'food', note: '' }]
    // Balance is 24,500; the student actually has 24,000 → starting balance 24,500
    expect(startingBalanceFor(data, today, rub(24000))).toBe(rub(24500))
  })
})

describe('medicalPlan', () => {
  const data = demoData(today) // next income 27 Dec

  it('tracks nothing when fully covered', () => {
    expect(medicalPlan({ coverage: 'covered', amount: rub(5000), dueDate: '2027-03-01', repeat: 'yearly' }, data, today)).toEqual({
      bill: null,
      goal: null,
      monthlySetAside: 0,
    })
  })

  it('makes a must-pay bill when it is due before the next income', () => {
    const p = medicalPlan({ coverage: 'self', amount: rub(1500), dueDate: '2026-12-15', repeat: 'monthly' }, data, today)
    expect(p.bill).toMatchObject({ name: 'Medical insurance', amount: rub(1500), dueDate: '2026-12-15', repeat: { kind: 'monthly' }, essential: true, remindDaysBefore: 7 })
    expect(p.goal).toBeNull()
  })

  it('adds a savings goal with a monthly set-aside for a later yearly payment', () => {
    const p = medicalPlan({ coverage: 'partly', amount: rub(6000), dueDate: '2027-06-05', repeat: 'yearly' }, data, today)
    expect(p.bill?.repeat).toEqual({ kind: 'yearly' })
    expect(p.goal).toEqual({ id: MEDICAL_GOAL_ID, name: 'Medical insurance', target: rub(6000), saved: 0 })
    // 182 days → 6 months → 1,000 a month
    expect(p.monthlySetAside).toBe(rub(1000))
  })

  it('keeps money already saved in the goal', () => {
    const withGoal = { ...data, goals: [{ id: MEDICAL_GOAL_ID, name: 'Medical insurance', target: rub(6000), saved: rub(2000) }] }
    const p = medicalPlan({ coverage: 'self', amount: rub(6000), dueDate: '2027-06-05', repeat: 'yearly' }, withGoal, today)
    expect(p.goal?.saved).toBe(rub(2000))
    expect(p.monthlySetAside).toBe(66667)
    // Switching to covered keeps the goal with money in it
    expect(medicalPlan({ coverage: 'covered', amount: 0, dueDate: today, repeat: 'yearly' }, withGoal, today).goal?.saved).toBe(rub(2000))
  })

  it('creates a goal when no income is expected', () => {
    const noIncome = { ...data, incomes: [] }
    expect(medicalPlan({ coverage: 'self', amount: rub(900), dueDate: '2026-12-20', repeat: 'monthly' }, noIncome, today).goal).not.toBeNull()
  })
})

describe('CURRENCIES', () => {
  it('all format without errors', () => {
    for (const c of CURRENCIES) expect(formatMoney(12345, c.value)).toBeTruthy()
  })
})

describe('medical form', async () => {
  const { medicalDraft, medicalInput } = await import('./medicalForm')

  it('starts as covered with no bill', () => {
    expect(medicalDraft(demoData(today), today).coverage).toBe('covered')
  })

  it('reads an existing medical bill back into the form', () => {
    const data = demoData(today)
    data.settings.medicalCoverage = 'self'
    data.bills.push({ id: 'medical-insurance', name: 'Medical insurance', amount: rub(6000), dueDate: '2027-06-05', repeat: { kind: 'yearly' }, paid: false, remindDaysBefore: 7 })
    expect(medicalDraft(data, today)).toEqual({ coverage: 'self', amount: '6000', dueDate: '2027-06-05', repeat: 'yearly' })
  })

  it('validates the amount and date', () => {
    expect(medicalInput({ coverage: 'partly', amount: '', dueDate: today, repeat: 'yearly' })).toEqual({ error: 'Enter your share of the cost.' })
    expect(medicalInput({ coverage: 'self', amount: '5', dueDate: '', repeat: 'yearly' })).toEqual({ error: 'Pick when the next payment is due.' })
    expect(medicalInput({ coverage: 'covered', amount: '', dueDate: today, repeat: 'yearly' })).toMatchObject({ coverage: 'covered' })
  })
})
