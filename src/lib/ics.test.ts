import { describe, expect, it } from 'vitest'
import { billsToIcs, escapeText, foldLine, rrule } from './ics'
import type { Bill } from './model'
import { formatMoney } from './money'

const opts = { money: (m: number) => formatMoney(m, 'RUB'), now: new Date('2026-12-05T10:20:30.000Z') }

const dorm: Bill = {
  id: 'dorm',
  name: 'Dorm',
  amount: 180_000,
  dueDate: '2026-12-10',
  repeat: { kind: 'monthly' },
  paid: false,
  remindDaysBefore: 3,
}

/** Unfolds and splits into lines, to read the file like a calendar app would. */
const lines = (ics: string) => ics.replace(/\r\n /g, '').split('\r\n')

describe('billsToIcs', () => {
  const ics = billsToIcs([dorm], opts)
  const l = lines(ics)

  it('is a valid calendar with CRLF line endings', () => {
    expect(l[0]).toBe('BEGIN:VCALENDAR')
    expect(l).toContain('VERSION:2.0')
    expect(l.at(-2)).toBe('END:VCALENDAR')
    expect(ics.endsWith('\r\n')).toBe(true)
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/\n/)
  })

  it('makes an all-day event on the due date', () => {
    expect(l).toContain('UID:dorm@makeitlast')
    expect(l).toContain('DTSTAMP:20261205T102030Z')
    expect(l).toContain('DTSTART;VALUE=DATE:20261210')
    expect(l).toContain('DTEND;VALUE=DATE:20261211')
    expect(l).toContain('SUMMARY:Dorm: 1\\,800 ₽')
    expect(l).toContain('RRULE:FREQ=MONTHLY')
  })

  it('adds an alarm at 09:00 on the reminder day and on the due day', () => {
    // 3 days before at 09:00 = 63 hours before midnight of the due date
    expect(l).toContain('TRIGGER:-PT63H')
    expect(l).toContain('TRIGGER:PT9H')
    expect(l.filter((x) => x === 'BEGIN:VALARM')).toHaveLength(2)
  })

  it('adds only the due-day alarm when no reminder is set', () => {
    const r = lines(billsToIcs([{ ...dorm, remindDaysBefore: null }], opts))
    expect(r.filter((x) => x.startsWith('TRIGGER:'))).toEqual(['TRIGGER:PT9H'])
  })

  it('handles a 1-day reminder', () => {
    expect(lines(billsToIcs([{ ...dorm, remindDaysBefore: 1 }], opts))).toContain('TRIGGER:-PT15H')
  })

  it('skips paid bills', () => {
    expect(billsToIcs([{ ...dorm, paid: true }], opts)).not.toContain('BEGIN:VEVENT')
  })

  it('has no repeat rule for a one-time bill', () => {
    expect(billsToIcs([{ ...dorm, repeat: { kind: 'once' } }], opts)).not.toContain('RRULE')
  })

  it('crosses year end in DTEND', () => {
    expect(lines(billsToIcs([{ ...dorm, dueDate: '2026-12-31' }], opts))).toContain('DTEND;VALUE=DATE:20270101')
  })
})

describe('billsToIcs with an unsure date', () => {
  it('says the date is a guess', () => {
    const out = lines(billsToIcs([{ ...dorm, dateUnsure: true }], opts))
    expect(out).toContain('SUMMARY:Dorm: 1\\,800 ₽ (date not sure)')
    expect(out.find((l) => l.startsWith('DESCRIPTION:'))).toContain('The date is a guess')
  })
})

describe('rrule', () => {
  it('repeats like the bill', () => {
    expect(rrule({ kind: 'yearly' }, '2026-12-10')).toBe('RRULE:FREQ=YEARLY')
    expect(rrule({ kind: 'everyNDays', days: 14 }, '2026-12-10')).toBe('RRULE:FREQ=DAILY;INTERVAL=14')
    expect(rrule({ kind: 'once' }, '2026-12-10')).toBeNull()
  })

  it('moves end-of-month bills to the last day of short months', () => {
    expect(rrule({ kind: 'monthly' }, '2026-01-28')).toBe('RRULE:FREQ=MONTHLY')
    expect(rrule({ kind: 'monthly' }, '2026-01-30')).toBe('RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1')
    expect(rrule({ kind: 'monthly' }, '2026-01-31')).toBe('RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1')
  })
})

describe('text helpers', () => {
  it('escapes special characters', () => {
    expect(escapeText('Rent; water, gas\\power\nnote')).toBe('Rent\\; water\\, gas\\\\power\\nnote')
  })

  it('folds long lines at 75 bytes without splitting characters', () => {
    const long = 'SUMMARY:' + 'Общежитие '.repeat(10)
    const folded = foldLine(long)
    const enc = new TextEncoder()
    for (const part of folded.split('\r\n')) expect(enc.encode(part).length).toBeLessThanOrEqual(75)
    expect(folded.replace(/\r\n /g, '')).toBe(long)
  })

  it('leaves short lines alone', () => {
    expect(foldLine('VERSION:2.0')).toBe('VERSION:2.0')
  })
})
