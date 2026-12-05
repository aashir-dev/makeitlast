import { describe, expect, it } from 'vitest'
import { assumedDueDate, billFromDraft, draftFromBill, emptyDraft, type BillDraft } from './billForm'
import type { Bill } from './model'

const draft = (o: Partial<BillDraft> = {}): BillDraft => ({
  ...emptyDraft('2026-12-05'),
  name: 'Dorm',
  amount: '1 800',
  dueDate: '2026-12-10',
  ...o,
})

describe('billFromDraft', () => {
  it('builds a bill from valid input', () => {
    expect(billFromDraft(draft(), 'b1').bill).toEqual({
      id: 'b1',
      name: 'Dorm',
      amount: 180_000,
      dueDate: '2026-12-10',
      repeat: { kind: 'monthly' },
      paid: false,
      remindDaysBefore: 3,
    })
  })

  it('reads every-N-days and no reminder', () => {
    const r = billFromDraft(draft({ repeat: 'everyNDays', everyDays: '14', remind: 'none' }), 'b')
    expect(r.bill?.repeat).toEqual({ kind: 'everyNDays', days: 14 })
    expect(r.bill?.remindDaysBefore).toBeNull()
  })

  it('explains every problem at once', () => {
    const r = billFromDraft(draft({ name: ' ', amount: 'abc', dueDate: '', repeat: 'everyNDays', everyDays: '0' }), 'b')
    expect(Object.keys(r.errors ?? {}).sort()).toEqual(['amount', 'dueDate', 'everyDays', 'name'])
  })

  it('rejects a zero amount', () => {
    expect(billFromDraft(draft({ amount: '0' }), 'b').errors?.amount).toBeTruthy()
  })

  it('un-pays a paid one-time bill when its date is changed', () => {
    const paid: Bill = { ...billFromDraft(draft({ repeat: 'once' }), 'b').bill!, paid: true }
    expect(billFromDraft(draft({ repeat: 'once' }), 'b', paid).bill?.paid).toBe(true)
    expect(billFromDraft(draft({ repeat: 'once', dueDate: '2027-01-10' }), 'b', paid).bill?.paid).toBe(false)
  })
})

describe('draftFromBill', () => {
  it('round-trips a bill through the form', () => {
    const bill: Bill = {
      id: 'x',
      name: 'Gym',
      amount: 123_450,
      dueDate: '2026-12-20',
      repeat: { kind: 'everyNDays', days: 30 },
      paid: false,
      remindDaysBefore: 7,
    }
    const d = draftFromBill(bill)
    expect(d.amount).toBe('1234.50')
    expect(billFromDraft(d, 'x').bill).toEqual(bill)
  })
})

describe('assumedDueDate', () => {
  const today = '2026-12-05'

  it('is 7 days from today when the next income is further away', () => {
    expect(assumedDueDate(today, '2026-12-27')).toBe('2026-12-12')
  })

  it('is the next income date when income comes sooner, so the money is still set aside', () => {
    expect(assumedDueDate(today, '2026-12-08')).toBe('2026-12-08')
    expect(assumedDueDate(today, today)).toBe(today)
  })

  it('is 7 days from today with no income date', () => {
    expect(assumedDueDate(today, null)).toBe('2026-12-12')
  })

  it('is never before today', () => {
    expect(assumedDueDate(today, '2026-12-01')).toBe(today)
  })
})

describe('billFromDraft with an unsure date', () => {
  it('uses the assumed date and marks the bill', () => {
    const r = billFromDraft(draft({ dateUnsure: true, dueDate: '' }), 'b', undefined, '2026-12-12')
    expect(r.bill).toMatchObject({ dueDate: '2026-12-12', dateUnsure: true })
  })

  it('needs an assumed date', () => {
    expect(billFromDraft(draft({ dateUnsure: true }), 'b').errors?.dueDate).toBeTruthy()
  })

  it('keeps the assumed date when an unsure bill is edited', () => {
    const existing = billFromDraft(draft({ dateUnsure: true }), 'b', undefined, '2026-12-12').bill!
    const edited = billFromDraft({ ...draftFromBill(existing), amount: '2000' }, 'b', existing, '2026-12-20').bill
    expect(edited).toMatchObject({ dueDate: '2026-12-12', amount: 200000, dateUnsure: true })
  })

  it('drops the mark once a real date is set', () => {
    const existing = billFromDraft(draft({ dateUnsure: true }), 'b', undefined, '2026-12-12').bill!
    const edited = billFromDraft({ ...draftFromBill(existing), dateUnsure: false, dueDate: '2026-12-09' }, 'b', existing).bill!
    expect(edited.dueDate).toBe('2026-12-09')
    expect(edited.dateUnsure).toBeUndefined()
  })

  it('keeps the must-pay choice from Late Money Mode when editing', () => {
    const existing: Bill = { ...billFromDraft(draft(), 'b').bill!, essential: false }
    expect(billFromDraft(draftFromBill(existing), 'b', existing).bill?.essential).toBe(false)
  })
})
