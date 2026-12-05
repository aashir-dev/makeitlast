/**
 * Calendar export (.ics, RFC 5545) so Google / Apple Calendar remind the student
 * about bills, with no push notifications needed from the app.
 *
 * Each unpaid bill becomes an all-day event on its due date, repeating like the
 * bill, with alarms at 09:00 on the reminder day and on the due day.
 */

import type { ISODate } from './dates'
import type { Bill, Repeat } from './model'

const ALARM_HOUR = 9

/** Escapes text values: backslash, semicolon, comma and newlines. */
export function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Splits lines longer than 75 bytes, continuing with a leading space (RFC 5545 §3.1). */
export function foldLine(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= 75) return line
  const out: string[] = []
  let current = ''
  let size = 0
  for (const char of line) {
    const bytes = encoder.encode(char).length
    const limit = out.length === 0 ? 75 : 74 // continuation lines start with a space
    if (size + bytes > limit) {
      out.push(current)
      current = ''
      size = 0
    }
    current += char
    size += bytes
  }
  out.push(current)
  return out.join('\r\n ')
}

const compactDate = (date: ISODate) => date.replace(/-/g, '')

function nextDay(date: ISODate): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10).replace(/-/g, '')
}

/**
 * RRULE for a bill's repeat. Monthly bills due on the 29th–31st land on the last
 * day of shorter months, matching how the app moves bills forward.
 */
export function rrule(repeat: Repeat, dueDate: ISODate): string | null {
  switch (repeat.kind) {
    case 'once':
      return null
    case 'yearly':
      return 'RRULE:FREQ=YEARLY'
    case 'everyNDays':
      return `RRULE:FREQ=DAILY;INTERVAL=${Math.max(1, repeat.days)}`
    case 'monthly': {
      const day = Number(dueDate.slice(8, 10))
      if (day <= 28) return 'RRULE:FREQ=MONTHLY'
      const days = Array.from({ length: day - 27 }, (_, i) => 28 + i).join(',')
      return `RRULE:FREQ=MONTHLY;BYMONTHDAY=${days};BYSETPOS=-1`
    }
  }
}

function alarm(trigger: string, description: string): string[] {
  return ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(description)}`, `TRIGGER:${trigger}`, 'END:VALARM']
}

/** Trigger at 09:00, `daysBefore` days before an all-day event (which starts at 00:00). */
function triggerDaysBefore(daysBefore: number): string {
  const hours = daysBefore * 24 - ALARM_HOUR
  return hours > 0 ? `-PT${hours}H` : `PT${-hours}H`
}

export interface IcsOptions {
  /** Formats an amount for the event title, e.g. "1,800 ₽". */
  money: (minor: number) => string
  /** Time stamp for DTSTAMP; pass `new Date()` in the app, a fixed date in tests. */
  now: Date
}

export function billsToIcs(bills: Bill[], { money, now }: IcsOptions): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MakeItLast//Bills//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:MakeItLast bills',
  ]

  for (const bill of bills.filter((b) => !b.paid)) {
    const title = `${bill.name}: ${money(bill.amount)}${bill.dateUnsure ? ' (date not sure)' : ''}`
    const rule = rrule(bill.repeat, bill.dueDate)
    lines.push(
      'BEGIN:VEVENT',
      `UID:${bill.id}@makeitlast`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compactDate(bill.dueDate)}`,
      `DTEND;VALUE=DATE:${nextDay(bill.dueDate)}`,
      `SUMMARY:${escapeText(title)}`,
      `DESCRIPTION:${escapeText(
        (rule
          ? 'Bill from MakeItLast. The amount may change each time: check the app.'
          : 'Bill from MakeItLast.') +
          (bill.dateUnsure ? ' The date is a guess: find out the real date and update it in the app.' : ''),
      )}`,
      'TRANSP:TRANSPARENT',
    )
    if (rule) lines.push(rule)
    if (bill.remindDaysBefore) {
      lines.push(...alarm(triggerDaysBefore(bill.remindDaysBefore), `${title} is due soon`))
    }
    lines.push(...alarm(triggerDaysBefore(0), `${title} is due today`), 'END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
