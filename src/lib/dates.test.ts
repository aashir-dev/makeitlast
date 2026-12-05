import { describe, expect, it } from 'vitest'
import { addDays, addMonths, daysBetween, localToday } from './dates'

describe('dates', () => {
  it('counts days between dates, across month and year ends', () => {
    expect(daysBetween('2026-12-05', '2026-12-27')).toBe(22)
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
    expect(daysBetween('2026-12-27', '2026-12-05')).toBe(-22)
  })

  it('is not affected by daylight saving changes', () => {
    // EU clocks change on 2026-03-29, US on 2026-03-08
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09')
  })

  it('adds days', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
  })

  it('adds months, clamping to the end of short months', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29')
    expect(addMonths('2026-01-31', 2)).toBe('2026-03-31')
    expect(addMonths('2026-12-16', 1)).toBe('2027-01-16')
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28')
  })

  it('rejects malformed dates', () => {
    expect(() => daysBetween('2026-1-5', '2026-01-06')).toThrow()
  })

  it('formats the local date from a Date', () => {
    expect(localToday(new Date(2026, 11, 5, 23, 59))).toBe('2026-12-05')
  })
})
