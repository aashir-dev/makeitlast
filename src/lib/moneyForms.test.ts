import { describe, expect, it } from 'vitest'
import type { Goal, Income } from './model'
import {
  draftFromIncome,
  emptyIncomeDraft,
  goalFromDraft,
  goalProgress,
  incomeFromDraft,
  moveGoalMoney,
  receivedToday,
  sourceLabel,
  suggestedIncome,
  type IncomeDraft,
} from './moneyForms'

const draft = (o: Partial<IncomeDraft> = {}): IncomeDraft => ({
  ...emptyIncomeDraft('2026-12-05'),
  amount: '20 000',
  date: '2026-12-27',
  ...o,
})

describe('incomeFromDraft', () => {
  it('builds a monthly expected stipend, naming it after the source', () => {
    expect(incomeFromDraft(draft(), 'i1').income).toEqual({
      id: 'i1',
      source: 'stipend',
      name: 'Scholarship / stipend',
      amount: 2_000_000,
      date: '2026-12-27',
      status: 'expected',
      repeat: { kind: 'monthly' },
    })
  })

  it('keeps a custom name and reads every-N-days', () => {
    const r = incomeFromDraft(draft({ source: 'job', name: ' Café shifts ', repeat: 'everyNDays', everyDays: '14' }), 'i')
    expect(r.income?.name).toBe('Café shifts')
    expect(r.income?.repeat).toEqual({ kind: 'everyNDays', days: 14 })
  })

  it('reports all problems', () => {
    const r = incomeFromDraft(draft({ amount: '', date: '', repeat: 'everyNDays', everyDays: 'x' }), 'i')
    expect(Object.keys(r.errors ?? {}).sort()).toEqual(['amount', 'date', 'everyDays'])
  })

  it('round-trips through the form', () => {
    const income: Income = {
      id: 'i',
      source: 'parents',
      name: 'Mum',
      amount: 500_050,
      date: '2026-12-10',
      status: 'received',
      repeat: { kind: 'once' },
    }
    expect(incomeFromDraft(draftFromIncome(income), 'i').income).toEqual(income)
  })

  it('leaves the name field empty when it is just the source label', () => {
    const income = incomeFromDraft(draft(), 'i').income!
    expect(draftFromIncome(income).name).toBe('')
  })

  it('treats a yearly income as one-time in the form', () => {
    const income: Income = { ...incomeFromDraft(draft(), 'i').income!, repeat: { kind: 'yearly' } }
    expect(draftFromIncome(income).repeat).toBe('once')
  })

  it('labels unknown sources as Other', () => {
    expect(sourceLabel('nope' as never)).toBe('Other')
  })
})

describe('goals', () => {
  const laptop: Goal = { id: 'g', name: 'Laptop', target: 5_000_000, saved: 1_000_000 }

  it('builds a goal', () => {
    expect(goalFromDraft({ name: ' Laptop ', target: '50000' }, 'g').goal).toEqual({ ...laptop, saved: 0 })
  })

  it('keeps the saved amount when editing', () => {
    expect(goalFromDraft({ name: 'Laptop', target: '60000' }, 'g', 1_000_000).goal?.saved).toBe(1_000_000)
  })

  it('needs a name and target', () => {
    expect(Object.keys(goalFromDraft({ name: '', target: '0' }, 'g').errors ?? {}).sort()).toEqual(['name', 'target'])
  })

  it('moves money in and out', () => {
    expect(moveGoalMoney(laptop, '2500', 'in')).toMatchObject({ saved: 1_250_000 })
    expect(moveGoalMoney(laptop, '10000', 'out')).toMatchObject({ saved: 0 })
  })

  it("won't take out more than is saved", () => {
    expect(moveGoalMoney(laptop, '10001', 'out')).toBe("There's only 10,000 in this goal.")
    expect(moveGoalMoney(laptop, 'abc', 'in')).toBe('Enter an amount.')
  })

  it('shows progress, capped at 100%', () => {
    expect(goalProgress(laptop)).toBe(20)
    expect(goalProgress({ ...laptop, saved: 9_000_000 })).toBe(100)
    expect(goalProgress({ ...laptop, target: 0 })).toBe(0)
  })
})

describe('suggestedIncome', () => {
  const income = (id: string, date: string, status: Income['status'] = 'expected'): Income => ({
    id,
    source: 'stipend',
    name: 'Stipend',
    amount: 1_500_000,
    date,
    status,
    repeat: { kind: 'monthly' },
  })
  const today = '2026-12-08'

  it('offers expected money due within 3 days', () => {
    expect(suggestedIncome([income('a', '2026-12-11')], today)?.id).toBe('a')
  })
  it('offers late money, earliest first', () => {
    expect(suggestedIncome([income('soon', '2026-12-09'), income('late', '2026-12-01')], today)?.id).toBe('late')
  })
  it('ignores money further away and money already received', () => {
    expect(suggestedIncome([income('far', '2026-12-12'), income('got', '2026-12-08', 'received')], today)).toBeNull()
  })
})

describe('receivedToday', () => {
  it('is a one-time received income dated today, named after its source', () => {
    expect(receivedToday('parents', 500_000, 'x', '2026-12-08')).toEqual({
      id: 'x',
      source: 'parents',
      name: 'Parents / family',
      amount: 500_000,
      date: '2026-12-08',
      status: 'received',
      repeat: { kind: 'once' },
    })
  })
})
