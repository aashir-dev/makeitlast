import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultSettings, type Bill, type Income } from '../lib/model'
import {
  addIncome,
  clearAll,
  db,
  deleteBill,
  exportData,
  importData,
  saveDayRecord,
  loadAll,
  loadSettings,
  openDatabase,
  payBill,
  receiveIncome,
  saveBill,
  saveIncome,
  saveSettings,
  saveSetup,
} from './db'

const today = '2026-12-05'
const rub = (n: number) => n * 100

const dorm: Bill = {
  id: 'dorm',
  name: 'Dorm',
  amount: rub(1800),
  dueDate: '2026-12-10',
  repeat: { kind: 'monthly' },
  paid: false,
  remindDaysBefore: 3,
}

const stipend: Income = {
  id: 'st',
  source: 'stipend',
  name: 'Stipend',
  amount: rub(20000),
  date: '2026-12-27',
  status: 'expected',
  repeat: { kind: 'monthly' },
}

let n = 0
beforeEach(() => {
  openDatabase(`test-${n++}`)
})

describe('settings', () => {
  it('returns defaults before anything is saved', async () => {
    const r = await loadSettings(today)
    expect(r).toEqual({ ok: true, value: defaultSettings(today) })
  })

  it('saves and loads settings', async () => {
    const settings = { ...defaultSettings(today), startingBalance: rub(25000), currency: 'USD' }
    expect((await saveSettings(settings)).ok).toBe(true)
    expect(await loadSettings(today)).toEqual({ ok: true, value: settings })
  })
})

describe('saving, loading and deleting', () => {
  it('stores bills sorted by due date', async () => {
    await saveBill({ ...dorm, id: 'later', dueDate: '2026-12-20' })
    await saveBill(dorm)
    const r = await loadAll(today)
    if (!r.ok) throw new Error(r.error)
    expect(r.value.bills.map((b) => b.id)).toEqual(['dorm', 'later'])
  })

  it('updates an item with the same id instead of duplicating it', async () => {
    await saveBill(dorm)
    await saveBill({ ...dorm, amount: rub(1900) })
    const r = await loadAll(today)
    if (!r.ok) throw new Error(r.error)
    expect(r.value.bills).toHaveLength(1)
    expect(r.value.bills[0].amount).toBe(rub(1900))
  })

  it('deletes an item', async () => {
    await saveBill(dorm)
    await deleteBill('dorm')
    const r = await loadAll(today)
    if (!r.ok) throw new Error(r.error)
    expect(r.value.bills).toEqual([])
  })
})

describe('payBill', () => {
  it('saves the payment as an expense and moves the bill to next month', async () => {
    await saveBill(dorm)
    const r = await payBill('dorm', rub(1800), rub(1850), '2026-12-09')
    expect(r.ok).toBe(true)

    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.bills[0]).toMatchObject({ dueDate: '2027-01-10', amount: rub(1850) })
    expect(all.value.expenses).toHaveLength(1)
    expect(all.value.expenses[0]).toMatchObject({ amount: rub(1800), billId: 'dorm', category: 'bills' })
  })

  it('returns a friendly error for a missing bill and changes nothing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await payBill('nope', 1, 1, today)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/Couldn't mark this bill as paid/)
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.expenses).toEqual([])
  })
})

describe('receiveIncome', () => {
  it('marks income received and adds the next expected one', async () => {
    await saveIncome(stipend)
    await receiveIncome('st', rub(19500), '2026-12-27')
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    const find = (status: Income['status']) => all.value.incomes.find((i) => i.status === status)
    expect(find('received')).toMatchObject({ amount: rub(19500), date: '2026-12-27' })
    expect(find('expected')).toMatchObject({ date: '2027-01-27' })
  })
})

describe('addIncome', () => {
  it('adds expected income as is', async () => {
    await addIncome(stipend)
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.incomes).toEqual([stipend])
  })

  it('adds the next expected payment for repeating income that already arrived', async () => {
    await addIncome({ ...stipend, status: 'received', date: '2026-12-05' })
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.incomes.map((i) => [i.status, i.date]).sort()).toEqual([
      ['expected', '2027-01-05'],
      ['received', '2026-12-05'],
    ])
  })

  it('adds only the received record for one-time money', async () => {
    await addIncome({ ...stipend, status: 'received', repeat: { kind: 'once' } })
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.incomes).toHaveLength(1)
  })
})

describe('storage errors', () => {
  it('returns an error instead of throwing when IndexedDB fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(db.bills, 'put').mockRejectedValueOnce(new Error('QuotaExceededError'))
    const r = await saveBill(dorm)
    expect(r).toEqual({ ok: false, error: "Couldn't save this bill. Your data on this device wasn't changed." })
  })
})

describe('saveSetup', () => {
  it('saves settings, the medical bill and goal, and incomes together', async () => {
    const settings = { ...defaultSettings(today), onboarded: true, medicalCoverage: 'self' as const }
    const bill = { ...dorm, id: 'medical-insurance', name: 'Medical insurance' }
    const goal = { id: 'medical-insurance-goal', name: 'Medical insurance', target: rub(6000), saved: 0 }
    await saveSetup({ settings, medical: { billId: bill.id, goalId: goal.id, bill, goal }, incomes: [stipend] })
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.settings.onboarded).toBe(true)
    expect(all.value.bills).toEqual([bill])
    expect(all.value.goals).toEqual([goal])
    expect(all.value.incomes).toEqual([stipend])
  })

  it('removes the medical bill and goal when coverage changes to covered', async () => {
    await saveBill({ ...dorm, id: 'medical-insurance' })
    await saveSetup({
      settings: defaultSettings(today),
      medical: { billId: 'medical-insurance', goalId: 'medical-insurance-goal', bill: null, goal: null },
    })
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.bills).toEqual([])
  })
})

describe('clearAll', () => {
  it('removes everything', async () => {
    await saveSettings({ ...defaultSettings(today), startingBalance: rub(25000) })
    await saveBill(dorm)
    await saveDayRecord({ date: today, safe: rub(970) })
    expect((await clearAll()).ok).toBe(true)
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value).toEqual({ settings: defaultSettings(today), incomes: [], bills: [], expenses: [], goals: [], days: [] })
  })
})

describe('day records', () => {
  it('keeps one safe amount per day, the latest', async () => {
    await saveDayRecord({ date: today, safe: rub(970) })
    await saveDayRecord({ date: today, safe: rub(950) })
    await saveDayRecord({ date: '2026-12-04', safe: rub(990) })
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.days).toEqual([
      { date: '2026-12-04', safe: rub(990) },
      { date: today, safe: rub(950) },
    ])
  })

  it('are restored from a backup, and older backups without them still work', async () => {
    await saveSettings({ ...defaultSettings(today), startingBalance: rub(100) })
    await saveDayRecord({ date: today, safe: rub(970) })
    const exported = await exportData(today)
    if (!exported.ok) throw new Error(exported.error)
    await clearAll()
    expect((await importData(exported.value)).ok).toBe(true)
    let all = await loadAll(today)
    expect(all.ok && all.value.days).toEqual([{ date: today, safe: rub(970) }])

    const old = JSON.parse(exported.value)
    delete old.days
    expect((await importData(JSON.stringify(old))).ok).toBe(true)
    all = await loadAll(today)
    expect(all.ok && all.value.days).toEqual([])
  })
})

describe('backup', () => {
  it('exports everything and imports it into an empty device', async () => {
    await saveSettings({ ...defaultSettings(today), startingBalance: rub(25000) })
    await saveBill(dorm)
    await saveIncome(stipend)
    const exported = await exportData(today)
    if (!exported.ok) throw new Error(exported.error)

    openDatabase(`test-${n++}`)
    expect((await importData(exported.value)).ok).toBe(true)
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.settings.startingBalance).toBe(rub(25000))
    expect(all.value.bills).toEqual([dorm])
    expect(all.value.incomes).toEqual([stipend])
  })

  it('replaces existing data on import', async () => {
    await saveBill({ ...dorm, id: 'old' })
    const backup = JSON.stringify({
      settings: defaultSettings(today),
      incomes: [],
      bills: [dorm],
      expenses: [],
      goals: [],
    })
    await importData(backup)
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.bills.map((b) => b.id)).toEqual(['dorm'])
  })

  it('rejects a file that is not a backup and keeps existing data', async () => {
    await saveBill(dorm)
    expect(await importData('not json')).toEqual({ ok: false, error: "This file isn't a MakeItLast backup." })
    expect((await importData('{"hello":1}')).ok).toBe(false)
    const all = await loadAll(today)
    if (!all.ok) throw new Error(all.error)
    expect(all.value.bills).toEqual([dorm])
  })
})
