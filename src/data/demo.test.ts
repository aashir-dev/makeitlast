import { describe, expect, it } from 'vitest'
import { monthPeriods } from '../lib/analytics'
import { calculateBudget } from '../lib/budget'
import { toBudgetInput } from '../lib/model'
import { demoData } from './demo'

const today = '2026-12-05'

describe('demoData with history', () => {
  const plain = calculateBudget(toBudgetInput(demoData(today), today))
  const data = demoData(today, { history: true })
  const withHistory = calculateBudget(toBudgetInput(data, today))

  it('keeps the same balance and safe amount as the plain demo', () => {
    expect(withHistory.balance).toBe(2_500_000)
    expect(withHistory.safeToday).toBe(plain.safeToday)
    expect(withHistory.spentToday).toBe(0)
  })

  it('has spending in each of the last months, nothing from today on', () => {
    const months = monthPeriods(data.expenses, today)
    expect(months.slice(0, 5).every((m) => m.spent > 0 && m.bills > 0)).toBe(true)
    expect(data.expenses.every((e) => e.date < today)).toBe(true)
    expect(data.days?.length).toBeGreaterThan(100)
  })

  it('is the same every time', () => {
    expect(demoData(today, { history: true })).toEqual(data)
  })
})
