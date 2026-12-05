import { describe, expect, it } from 'vitest'
import { billsDueBy, calculateBudget, daysLeft, type Bill, type BudgetInput } from './budget'

// Amounts are in kopecks: rub(1800) = 1,800 ₽.
const rub = (n: number) => n * 100

const monthly = (id: string, name: string, amount: number, dueDate: string): Bill => ({
  id,
  name,
  amount: rub(amount),
  dueDate,
  repeat: { kind: 'monthly' },
  paid: false,
})

// Sample data from CLAUDE.md: 25,000 ₽, next income in 22 days, four bills.
const sampleBills: Bill[] = [
  monthly('dorm', 'Dorm', 1800, '2026-12-10'),
  monthly('metro', 'Metro pass', 900, '2026-12-16'),
  monthly('mobile', 'Mobile', 450, '2026-12-20'),
  monthly('vpn', 'VPN', 500, '2026-12-25'),
]

function input(overrides: Partial<BudgetInput> = {}): BudgetInput {
  return {
    today: '2026-12-05',
    startingBalance: rub(25000),
    incomes: [],
    expenses: [],
    bills: sampleBills,
    buffer: 0,
    savedInGoals: 0,
    foodMinimum: 0,
    nextIncomeDate: '2026-12-27',
    ...overrides,
  }
}

describe('daysLeft', () => {
  it('counts today as day 1', () => {
    expect(daysLeft('2026-12-05', '2026-12-27')).toBe(22)
  })
  it('is 1 when income is tomorrow', () => {
    expect(daysLeft('2026-12-05', '2026-12-06')).toBe(1)
  })
  it('never goes below 1', () => {
    expect(daysLeft('2026-12-05', '2026-12-05')).toBe(1)
    expect(daysLeft('2026-12-05', '2026-12-01')).toBe(1)
  })
})

describe('calculateBudget: normal case', () => {
  const r = calculateBudget(input())

  it('subtracts bills before income and splits over the days left', () => {
    expect(r.daysLeft).toBe(22)
    expect(r.billsTotal).toBe(rub(3650))
    expect(r.spendable).toBe(rub(21350))
    // 2,135,000 kopecks / 22 = 97,045.45 → rounded down, never up
    expect(r.safeToday).toBe(97045)
    expect(r.leftToday).toBe(97045)
  })

  it('shows left after all bills and the timeline', () => {
    expect(r.leftAfterAllBills).toBe(rub(21350))
    expect(r.timeline.map((t) => [t.dueDate, t.name, t.leftAfter])).toEqual([
      ['2026-12-10', 'Dorm', rub(23200)],
      ['2026-12-16', 'Metro pass', rub(22300)],
      ['2026-12-20', 'Mobile', rub(21850)],
      ['2026-12-25', 'VPN', rub(21350)],
    ])
  })

  it('has no warnings', () => {
    expect(r.incomeLate).toBe(false)
    expect(r.needsPeriod).toBe(false)
    expect(r.belowFoodMinimum).toBe(false)
    expect(r.shortfall).toBe(0)
  })

  it('stores results as whole numbers only', () => {
    for (const v of [r.safeToday, r.spendable, r.leftToday, r.leftAfterAllBills]) {
      expect(Number.isInteger(v)).toBe(true)
    }
  })
})

describe('calculateBudget: income, buffer and goals', () => {
  it('counts received income but not expected income', () => {
    const r = calculateBudget(
      input({
        incomes: [
          { amount: rub(5000), status: 'received' },
          { amount: rub(20000), status: 'expected' },
        ],
      }),
    )
    expect(r.balance).toBe(rub(30000))
    expect(r.spendable).toBe(rub(26350))
  })

  it('subtracts the buffer and savings goals from spendable', () => {
    const r = calculateBudget(input({ buffer: rub(3000), savedInGoals: rub(2000) }))
    expect(r.spendable).toBe(rub(16350))
    // Left after all bills only subtracts bills
    expect(r.leftAfterAllBills).toBe(rub(21350))
  })
})

describe('calculateBudget: bill timing', () => {
  it('counts a bill due today', () => {
    const r = calculateBudget(input({ bills: [monthly('b', 'Dorm', 1800, '2026-12-05')] }))
    expect(r.billsTotal).toBe(rub(1800))
  })

  it('counts an overdue unpaid bill', () => {
    const r = calculateBudget(input({ bills: [monthly('b', 'Dorm', 1800, '2026-12-01')] }))
    expect(r.billsTotal).toBe(rub(1800))
  })

  it('counts a bill due on the income date itself', () => {
    const r = calculateBudget(input({ bills: [monthly('b', 'Rent', 1000, '2026-12-27')] }))
    expect(r.billsTotal).toBe(rub(1000))
  })

  it('ignores a bill due after the income date', () => {
    const r = calculateBudget(input({ bills: [monthly('b', 'Rent', 1000, '2026-12-28')] }))
    expect(r.billsTotal).toBe(0)
  })

  it('ignores paid bills', () => {
    const r = calculateBudget(input({ bills: [{ ...sampleBills[0], paid: true }] }))
    expect(r.billsTotal).toBe(0)
  })

  it('counts a repeating bill every time it falls before income', () => {
    const weekly: Bill = {
      id: 'w',
      name: 'Laundry',
      amount: rub(200),
      dueDate: '2026-12-06',
      repeat: { kind: 'everyNDays', days: 7 },
      paid: false,
    }
    // 6, 13, 20, 27 Dec → 4 payments (27th is the income date, so it counts)
    const due = billsDueBy([weekly], '2026-12-27')
    expect(due.map((b) => b.dueDate)).toEqual(['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27'])
  })

  it('counts a one-time bill only once', () => {
    const once: Bill = { ...sampleBills[0], repeat: { kind: 'once' } }
    expect(billsDueBy([once], '2027-06-01')).toHaveLength(1)
  })

  it('handles a long period with monthly and yearly bills', () => {
    const yearly: Bill = { ...sampleBills[0], id: 'ins', name: 'Medical insurance', repeat: { kind: 'yearly' } }
    const due = billsDueBy([sampleBills[0], yearly], '2027-02-15')
    expect(due.filter((b) => b.name === 'Dorm').map((b) => b.dueDate)).toEqual([
      '2026-12-10',
      '2027-01-10',
      '2027-02-10',
    ])
    expect(due.filter((b) => b.name === 'Medical insurance')).toHaveLength(1)
  })
})

describe('calculateBudget: income tomorrow and late income', () => {
  it('gives everything spendable to today when income is tomorrow', () => {
    const r = calculateBudget(input({ nextIncomeDate: '2026-12-06', bills: [] }))
    expect(r.daysLeft).toBe(1)
    expect(r.safeToday).toBe(rub(25000))
    expect(r.incomeLate).toBe(false)
  })

  it('is not late on the income day itself', () => {
    const r = calculateBudget(input({ nextIncomeDate: '2026-12-05', bills: [] }))
    expect(r.incomeLate).toBe(false)
    expect(r.daysLeft).toBe(1)
  })

  it('flags late income and assumes it comes in 7 more days, not today', () => {
    const r = calculateBudget(input({ nextIncomeDate: '2026-12-01', bills: [] }))
    expect(r.incomeLate).toBe(true)
    expect(r.untilDate).toBe('2026-12-12')
    expect(r.daysLeft).toBe(7)
    // 2,500,000 / 7 = 357,142.86 → 357,142, instead of the whole 25,000 ₽ today
    expect(r.safeToday).toBe(357142)
  })

  it('counts bills due within the assumed 7 days while income is late', () => {
    const r = calculateBudget(input({ today: '2026-12-08', nextIncomeDate: '2026-12-01' }))
    // Assumed until 15 Dec: Dorm (10th) counts, Metro (16th) does not
    expect(r.billsBeforeIncome.map((b) => b.name)).toEqual(['Dorm'])
    expect(r.daysLeft).toBe(7)
  })
})

describe('calculateBudget: expenses', () => {
  it('keeps safe today fixed and lowers left today when spending today', () => {
    const before = calculateBudget(input())
    const after = calculateBudget(input({ expenses: [{ amount: rub(300), date: '2026-12-05' }] }))
    expect(after.safeToday).toBe(before.safeToday)
    expect(after.spentToday).toBe(rub(300))
    expect(after.leftToday).toBe(before.safeToday - rub(300))
    expect(after.balance).toBe(rub(24700))
  })

  it('does not count paying a bill early as spending today', () => {
    // Metro pass (900, due 16 Dec) paid today at 906 and moved to January
    const bills = sampleBills.filter((b) => b.id !== 'metro')
    const r = calculateBudget(
      input({ bills, expenses: [{ amount: rub(906), date: '2026-12-05', billId: 'metro' }] }),
    )
    expect(r.spentToday).toBe(0)
    expect(r.balance).toBe(rub(24094))
    // (24,094 − 2,750 remaining bills) / 22 = 970.18 ₽: down slightly, since it cost 6 ₽ more
    expect(r.spendable).toBe(rub(21344))
    expect(r.safeToday).toBe(97018)
    expect(r.leftToday).toBe(97018)
  })

  it('ignores future-dated everyday spending until that day', () => {
    const r = calculateBudget(input({ expenses: [{ amount: rub(500), date: '2026-12-09' }] }))
    expect(r.spentToday).toBe(0)
    expect(r.spendable).toBe(rub(21350))
  })

  it('goes negative on left today when overspending, and spreads it from tomorrow', () => {
    const today = calculateBudget(input({ expenses: [{ amount: rub(2000), date: '2026-12-05' }] }))
    expect(today.leftToday).toBeLessThan(0)

    const tomorrow = calculateBudget(
      input({ today: '2026-12-06', expenses: [{ amount: rub(2000), date: '2026-12-05' }] }),
    )
    // 2,135,000 − 200,000 = 1,935,000 over 21 days = 92,142.86 → 92,142
    expect(tomorrow.daysLeft).toBe(21)
    expect(tomorrow.safeToday).toBe(92142)
    expect(tomorrow.leftToday).toBe(92142)
  })
})

describe('calculateBudget: zero or negative money', () => {
  it('gives 0 with no money at all', () => {
    const r = calculateBudget(input({ startingBalance: 0, bills: [] }))
    expect(r.safeToday).toBe(0)
    expect(r.shortfall).toBe(0)
  })

  it('never shows a negative safe today and reports the shortfall', () => {
    const r = calculateBudget(input({ startingBalance: rub(3000) }))
    expect(r.spendable).toBe(rub(-650))
    expect(r.safeToday).toBe(0)
    expect(r.shortfall).toBe(rub(650))
    expect(r.leftAfterAllBills).toBe(rub(-650))
  })

  it('handles a negative balance (spent more than recorded)', () => {
    const r = calculateBudget(
      input({ startingBalance: rub(100), bills: [], expenses: [{ amount: rub(500), date: '2026-12-01' }] }),
    )
    expect(r.balance).toBe(rub(-400))
    expect(r.safeToday).toBe(0)
    expect(r.shortfall).toBe(rub(400))
  })
})

describe('calculateBudget: no income date', () => {
  it('asks for a period when there is no income date', () => {
    const r = calculateBudget(input({ nextIncomeDate: null }))
    expect(r.needsPeriod).toBe(true)
    expect(r.untilDate).toBeNull()
  })

  it('uses "make it last N days", counting down from the day it was chosen', () => {
    const chosen = { start: '2026-12-05', days: 30 }
    const day1 = calculateBudget(input({ nextIncomeDate: null, makeItLast: chosen, bills: [] }))
    expect(day1.daysLeft).toBe(30)
    expect(day1.safeToday).toBe(Math.floor(rub(25000) / 30))

    const day11 = calculateBudget(input({ today: '2026-12-15', nextIncomeDate: null, makeItLast: chosen, bills: [] }))
    expect(day11.daysLeft).toBe(20)
    expect(day11.needsPeriod).toBe(false)
  })

  it('counts bills due within the chosen period', () => {
    const r = calculateBudget(input({ nextIncomeDate: null, makeItLast: { start: '2026-12-05', days: 12 } }))
    // Period ends 17 Dec: Dorm (10th) and Metro (16th)
    expect(r.billsTotal).toBe(rub(2700))
  })
})

describe('calculateBudget: food minimum', () => {
  it('warns when safe today is below the daily food minimum', () => {
    const r = calculateBudget(input({ startingBalance: rub(5000), foodMinimum: rub(300) }))
    // (5,000 − 3,650) / 22 = 61.36 ₽ < 300 ₽
    expect(r.belowFoodMinimum).toBe(true)
  })

  it('does not warn when safe today covers food', () => {
    expect(calculateBudget(input({ foodMinimum: rub(300) })).belowFoodMinimum).toBe(false)
  })

  it('does not warn when no food minimum is set', () => {
    expect(calculateBudget(input({ startingBalance: 0, foodMinimum: 0 })).belowFoodMinimum).toBe(false)
  })
})
