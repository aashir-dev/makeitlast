import { describe, expect, it } from 'vitest'
import { demoData } from '../data/demo'
import { isEssential, latePlan, lateSummary } from './lateMoney'
import type { AppData } from './model'
import { formatMoney } from './money'

const rub = (n: number) => n * 100
const today = '2026-12-05'
const money = (m: number) => formatMoney(m, 'RUB')

// Demo: 25,000 ₽, stipend 27 Dec, Dorm 7th, Metro 16th, Mobile 20th, VPN 25th (monthly), food 300/day
const demo = (): AppData => demoData(today)

describe('isEssential', () => {
  it('guesses from the name', () => {
    expect(isEssential({ name: 'Dorm' })).toBe(true)
    expect(isEssential({ name: 'Medical insurance' })).toBe(true)
    expect(isEssential({ name: 'Mobile' })).toBe(true)
    expect(isEssential({ name: 'Общежитие' })).toBe(true)
    expect(isEssential({ name: 'VPN' })).toBe(false)
    expect(isEssential({ name: 'Metro pass' })).toBe(false)
    expect(isEssential({ name: 'Gym' })).toBe(false)
  })

  it("follows the student's choice", () => {
    expect(isEssential({ name: 'Metro pass', essential: true })).toBe(true)
    expect(isEssential({ name: 'Dorm', essential: false })).toBe(false)
  })
})

describe('latePlan', () => {
  it('is null when no income is expected', () => {
    expect(latePlan({ ...demo(), incomes: [] }, today, 1)).toBeNull()
  })

  it('plans for 1 week late', () => {
    const p = latePlan(demo(), today, 1)!
    expect(p.expectedOn).toBe('2026-12-27')
    expect(p.arrivesOn).toBe('2027-01-03')
    expect(p.days).toBe(29)
    expect(p.mustPay.map((b) => b.name)).toEqual(['Dorm', 'Mobile'])
    expect(p.canWait.map((b) => b.name)).toEqual(['Metro pass', 'VPN'])
    expect(p.mustPayTotal).toBe(rub(2250))
    // (25,000 − 2,250) / 29 = 784.48
    expect(p.survivalDaily).toBe(78448)
    // (25,000 − 2,250 − 1,400) / 29 = 736.20
    expect(p.dailyIfAllPaid).toBe(73620)
    expect(p.foodGap).toBe(0)
  })

  it('counts repeating bills that come round again while waiting', () => {
    const p = latePlan(demo(), today, 4)!
    expect(p.arrivesOn).toBe('2027-01-24')
    expect(p.days).toBe(50)
    // Dorm 7 Dec + 7 Jan, Mobile 20 Dec + 20 Jan
    expect(p.mustPayTotal).toBe(rub(4500))
    expect(p.mustPay.map((b) => b.dueDate)).toEqual(['2026-12-07', '2026-12-20', '2027-01-07', '2027-01-20'])
    // (25,000 − 4,500) / 50 = 410
    expect(p.survivalDaily).toBe(rub(410))
  })

  it('says when the money runs out at the usual daily amount', () => {
    // Usual: 970.45/day. After must-pay bills: 20,500 → lasts 21 days → runs out 26 Dec
    expect(latePlan(demo(), today, 4)!.runsOutOn).toBe('2026-12-26')
  })

  it('reports running out even 1 week late at the usual pace', () => {
    // 22,750 after must-pay bills ÷ 970.45 = 23 days → 28 Dec, before 3 Jan
    expect(latePlan(demo(), today, 1)!.runsOutOn).toBe('2026-12-28')
  })

  it('does not report running out when the money lasts', () => {
    const data = demo()
    // A big buffer keeps the usual daily amount low (288.68), so the money lasts
    data.settings.buffer = rub(15000)
    expect(latePlan(data, today, 1)!.runsOutOn).toBeNull()
  })

  it('counts from today when income is already late', () => {
    const data = demo()
    data.incomes[0].date = '2026-12-01'
    const p = latePlan(data, today, 2)!
    expect(p.arrivesOn).toBe('2026-12-19')
    expect(p.days).toBe(14)
  })

  it('shows the food gap when money is short', () => {
    const data = demo()
    data.settings.startingBalance = rub(5000)
    const p = latePlan(data, today, 2)!
    // 36 days; must pay Dorm 7 Dec, Mobile 20 Dec, Dorm 7 Jan = 4,050 → 950 left;
    // food needs 300 × 36 = 10,800 → gap 9,850
    expect(p.days).toBe(36)
    expect(p.mustPayTotal).toBe(rub(4050))
    expect(p.foodGap).toBe(rub(9850))
    expect(p.runsOutOn).not.toBeNull()
  })

  it('runs out today when must-pay bills take everything', () => {
    const data = demo()
    data.settings.startingBalance = rub(1000)
    const p = latePlan(data, today, 1)!
    expect(p.survivalDaily).toBe(0)
    expect(p.runsOutOn).toBe(today)
  })

  it('keeps savings goals set aside but reports them', () => {
    const data = demo()
    data.goals = [{ id: 'g', name: 'Laptop', target: rub(50000), saved: rub(3000) }]
    const p = latePlan(data, today, 1)!
    expect(p.inGoals).toBe(rub(3000))
    // (25,000 − 3,000 − 2,250) / 29 = 681.03
    expect(p.survivalDaily).toBe(68103)
  })
})

describe('lateSummary', () => {
  it('writes a short polite note with the key numbers', () => {
    const data = demo()
    const text = lateSummary(latePlan(data, today, 1)!, data, money)
    expect(text).toContain('My Stipend, expected on 27 Dec, may arrive about 1 week late (around 3 Jan).')
    expect(text).toContain('Right now I have 25,000 ₽.')
    expect(text).toContain('Before then I must pay: Dorm 1,800 ₽ (7 Dec), Mobile 450 ₽ (20 Dec).')
    expect(text).toContain('about 784.48 ₽ a day for food and essentials for 29 days.')
    expect(text).not.toContain('need about')
    expect(text).toContain('short payment delay')
  })

  it('asks for support when food is not covered', () => {
    const data = demo()
    data.settings.startingBalance = rub(5000)
    const text = lateSummary(latePlan(data, today, 2)!, data, money)
    expect(text).toContain('To cover basic food (300 ₽ a day), I would need about 9,850 ₽ more.')
    expect(text).toContain('any support available')
  })

  it('uses the source name when the income has no own name', () => {
    const data = demo()
    data.incomes[0].name = 'Scholarship / stipend'
    expect(lateSummary(latePlan(data, today, 1)!, data, money)).toContain('My scholarship / stipend,')
  })
})
