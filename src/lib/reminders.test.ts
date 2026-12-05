import { describe, expect, it } from 'vitest'
import type { Bill } from './model'
import { billDate, billReminders, dueText, repeatText, shortDate, unsureBills } from './reminders'

const bill = (id: string, dueDate: string, remindDaysBefore: Bill['remindDaysBefore'], paid = false): Bill => ({
  id,
  name: id,
  amount: 100,
  dueDate,
  repeat: { kind: 'monthly' },
  paid,
  remindDaysBefore,
})

describe('billReminders', () => {
  const today = '2026-12-05'

  it('shows bills inside their reminder window, soonest first', () => {
    const r = billReminders(
      [
        bill('in3-remind3', '2026-12-08', 3),
        bill('in4-remind3', '2026-12-09', 3),
        bill('today-remind1', '2026-12-05', 1),
        bill('in7-remind7', '2026-12-12', 7),
      ],
      today,
    )
    expect(r.map((x) => [x.bill.id, x.daysUntil])).toEqual([
      ['today-remind1', 0],
      ['in3-remind3', 3],
      ['in7-remind7', 7],
    ])
  })

  it('always shows overdue unpaid bills, even without a reminder', () => {
    expect(billReminders([bill('late', '2026-12-01', null)], today)).toHaveLength(1)
  })

  it('skips paid bills and bills without a reminder', () => {
    expect(billReminders([bill('paid', '2026-12-06', 3, true), bill('none', '2026-12-06', null)], today)).toEqual([])
  })
})

describe('dueText', () => {
  it.each([
    [0, 'due today'],
    [1, 'due tomorrow'],
    [3, 'due in 3 days'],
    [-1, 'was due yesterday'],
    [-4, 'was due 4 days ago'],
  ])('%i → %s', (days, text) => {
    expect(dueText(days)).toBe(text)
  })
})

describe('repeatText', () => {
  it.each([
    [{ kind: 'once' }, 'One time'],
    [{ kind: 'monthly' }, 'Every month'],
    [{ kind: 'yearly' }, 'Every year'],
    [{ kind: 'everyNDays', days: 1 }, 'Every day'],
    [{ kind: 'everyNDays', days: 14 }, 'Every 14 days'],
  ] as const)('%o → %s', (repeat, text) => {
    expect(repeatText(repeat)).toBe(text)
  })
})

describe('shortDate', () => {
  it('formats as day and short month', () => {
    expect(shortDate('2026-12-10')).toBe('10 Dec')
    expect(shortDate('2027-01-01')).toBe('1 Jan')
  })
})

describe('bills with an unsure date', () => {
  const today = '2026-12-05'
  const unsure = { ...bill('dorm', '2026-12-12', 7), dateUnsure: true }

  it('get no "due in N days" reminder, but are listed to check', () => {
    expect(billReminders([unsure, bill('vpn', '2026-12-06', 3)], today).map((r) => r.bill.id)).toEqual(['vpn'])
    expect(unsureBills([unsure, bill('vpn', '2026-12-06', 3), { ...unsure, id: 'paid', paid: true }])).toEqual([unsure])
  })

  it('show the date with a ~', () => {
    expect(billDate('2026-12-12', true)).toBe('~12 Dec')
    expect(billDate('2026-12-12', undefined)).toBe('12 Dec')
  })
})
