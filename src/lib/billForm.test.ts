import { describe, expect, it } from 'vitest'
import { billFromDraft, draftFromBill, emptyDraft, type BillDraft } from './billForm'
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
