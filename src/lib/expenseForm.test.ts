import { describe, expect, it } from 'vitest'
import {
  categoryLabel,
  emptyExpenseDraft,
  expenseFromDraft,
  quickButtonDrafts,
  quickButtonsFromDrafts,
  quickExpense,
} from './expenseForm'
import { defaultSettings } from './model'

const today = '2026-12-05'

describe('expenseFromDraft', () => {
  it('builds an expense', () => {
    const r = expenseFromDraft({ ...emptyExpenseDraft(today), amount: '120,50', category: 'medicine', note: ' Pharmacy ' }, 'e', today)
    expect(r.expense).toEqual({ id: 'e', amount: 12_050, date: today, category: 'medicine', note: 'Pharmacy' })
  })

  it('allows earlier dates but not future ones', () => {
    expect(expenseFromDraft({ ...emptyExpenseDraft(today), amount: '5', date: '2026-12-01' }, 'e', today).expense).toBeTruthy()
    expect(expenseFromDraft({ ...emptyExpenseDraft(today), amount: '5', date: '2026-12-06' }, 'e', today).errors?.date).toMatch(/future/)
  })

  it('needs an amount and a date', () => {
    const r = expenseFromDraft({ ...emptyExpenseDraft(today), amount: '0', date: '' }, 'e', today)
    expect(Object.keys(r.errors ?? {}).sort()).toEqual(['amount', 'date'])
  })
})

describe('quickExpense', () => {
  it('logs the button with the confirmed amount today', () => {
    const [canteen] = defaultSettings(today).quickButtons
    expect(quickExpense(canteen, 30_000, 'e', today)).toEqual({
      id: 'e',
      amount: 30_000,
      date: today,
      category: 'food',
      note: 'Canteen',
    })
  })
})

describe('quick button editing', () => {
  const defaults = defaultSettings(today).quickButtons

  it('round-trips the default buttons', () => {
    expect(quickButtonsFromDrafts(quickButtonDrafts(defaults)).buttons).toEqual(defaults)
  })

  it('reports problems per row', () => {
    const drafts = quickButtonDrafts(defaults)
    drafts[0].label = ''
    drafts[1].amount = 'x'
    drafts[2].label = 'A very long button name here'
    expect(quickButtonsFromDrafts(drafts).errors).toEqual({
      0: 'Give this button a name.',
      1: 'Enter a default amount.',
      2: 'Keep the name short (20 letters max).',
    })
  })

  it('turns a bills-category button into other', () => {
    expect(quickButtonDrafts([{ id: 'x', label: 'X', amount: 100, category: 'bills' }])[0].category).toBe('other')
  })
})

describe('categoryLabel', () => {
  it('names categories', () => {
    expect(categoryLabel('medicine')).toBe('Medicine & doctor')
    expect(categoryLabel('bills')).toBe('Bill')
    expect(categoryLabel('nope' as never)).toBe('Other')
  })
})
