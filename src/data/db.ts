/**
 * On-device storage in IndexedDB, via Dexie. Nothing leaves the device.
 *
 * Every function catches storage errors (private browsing, storage full, browser
 * blocked IndexedDB) and returns a Result instead of throwing, so the UI can show
 * a calm message rather than crash.
 */

import Dexie, { type EntityTable } from 'dexie'
import {
  defaultSettings,
  isAppData,
  payBill as payBillRecord,
  receiveIncome as receiveIncomeRecord,
  type AppData,
  type Bill,
  type Expense,
  type Goal,
  type Income,
  type Settings,
} from '../lib/model'
import type { DayRecord } from '../lib/analytics'
import type { ISODate } from '../lib/dates'

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const SETTINGS_KEY = 'main'

interface SettingsRow extends Settings {
  key: string
}

class MakeItLastDB extends Dexie {
  incomes!: EntityTable<Income, 'id'>
  bills!: EntityTable<Bill, 'id'>
  expenses!: EntityTable<Expense, 'id'>
  goals!: EntityTable<Goal, 'id'>
  settings!: EntityTable<SettingsRow, 'key'>
  days!: EntityTable<DayRecord, 'date'>

  constructor(name = 'makeitlast') {
    super(name)
    // Only indexed fields are listed; every other field is still stored.
    this.version(1).stores({
      incomes: 'id, date, status',
      bills: 'id, dueDate',
      expenses: 'id, date, billId',
      goals: 'id',
      settings: 'key',
    })
    // Version 2 adds each day's safe amount, for Insights.
    this.version(2).stores({ days: 'date' })
  }
}

export let db = new MakeItLastDB()

/** For tests: use a fresh, separately named database. */
export function openDatabase(name: string): void {
  db = new MakeItLastDB(name)
}

async function attempt<T>(what: string, run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await run() }
  } catch (e) {
    console.error(`Storage error while trying to ${what}:`, e)
    return { ok: false, error: `Couldn't ${what}. Your data on this device wasn't changed.` }
  }
}

function stripKey({ key: _key, ...settings }: SettingsRow): Settings {
  return settings
}

// ---- Reading -------------------------------------------------------------

export function loadSettings(today: ISODate): Promise<Result<Settings>> {
  return attempt('load your settings', async () => {
    const row = await db.settings.get(SETTINGS_KEY)
    return row ? stripKey(row) : defaultSettings(today)
  })
}

export function loadAll(today: ISODate): Promise<Result<AppData>> {
  return attempt('load your data', () =>
    db.transaction('r', [db.settings, db.incomes, db.bills, db.expenses, db.goals, db.days], async () => {
      const row = await db.settings.get(SETTINGS_KEY)
      return {
        days: await db.days.orderBy('date').toArray(),
        settings: row ? stripKey(row) : defaultSettings(today),
        incomes: await db.incomes.toArray(),
        bills: await db.bills.orderBy('dueDate').toArray(),
        expenses: await db.expenses.orderBy('date').toArray(),
        goals: await db.goals.toArray(),
      }
    }),
  )
}

// ---- Saving and deleting -------------------------------------------------

export function saveSettings(settings: Settings): Promise<Result<void>> {
  return attempt('save your settings', async () => {
    await db.settings.put({ ...settings, key: SETTINGS_KEY })
  })
}

export const saveIncome = (x: Income) => attempt('save this income', async () => void (await db.incomes.put(x)))
export const saveBill = (x: Bill) => attempt('save this bill', async () => void (await db.bills.put(x)))
export const saveExpense = (x: Expense) => attempt('save this expense', async () => void (await db.expenses.put(x)))
export const saveGoal = (x: Goal) => attempt('save this goal', async () => void (await db.goals.put(x)))

/** Records today's safe amount (replacing an earlier one from the same day). */
export const saveDayRecord = (x: DayRecord) => attempt("save today's amount", async () => void (await db.days.put(x)))

export const deleteIncome = (id: string) => attempt('delete this income', () => db.incomes.delete(id))
export const deleteBill = (id: string) => attempt('delete this bill', () => db.bills.delete(id))
export const deleteExpense = (id: string) => attempt('delete this expense', () => db.expenses.delete(id))
export const deleteGoal = (id: string) => attempt('delete this goal', () => db.goals.delete(id))

// ---- Actions that change several things at once --------------------------

/** Records the payment as an expense and moves the bill on, in one transaction. */
export function payBill(
  billId: string,
  paidAmount: number,
  nextAmount: number,
  today: ISODate,
): Promise<Result<Bill>> {
  return attempt('mark this bill as paid', () =>
    db.transaction('rw', [db.bills, db.expenses], async () => {
      const bill = await db.bills.get(billId)
      if (!bill) throw new Error(`Bill ${billId} not found`)
      const { bill: updated, expense } = payBillRecord(bill, paidAmount, nextAmount, today)
      await db.bills.put(updated)
      await db.expenses.add(expense)
      return updated
    }),
  )
}

/** Marks income received and adds the next expected one if it repeats. */
export function receiveIncome(
  incomeId: string,
  actualAmount: number,
  today: ISODate,
): Promise<Result<Income>> {
  return attempt('mark this income as received', () =>
    db.transaction('rw', db.incomes, async () => {
      const income = await db.incomes.get(incomeId)
      if (!income) throw new Error(`Income ${incomeId} not found`)
      const { received, next } = receiveIncomeRecord(income, actualAmount, today)
      await db.incomes.put(received)
      if (next) await db.incomes.add(next)
      return received
    }),
  )
}

/**
 * Adds new income. If it has already arrived and repeats, the next payment is
 * added as expected too (e.g. salary paid today, monthly → next month expected).
 */
export function addIncome(income: Income): Promise<Result<void>> {
  return attempt('save this income', () =>
    db.transaction('rw', db.incomes, async () => {
      if (income.status !== 'received') return void (await db.incomes.add(income))
      const { received, next } = receiveIncomeRecord(income, income.amount, income.date)
      await db.incomes.add(received)
      if (next) await db.incomes.add(next)
    }),
  )
}

/**
 * Saves settings together with the medical-insurance bill and goal (and, during
 * setup, the first income) in one transaction: all of it is saved, or none.
 */
export function saveSetup(change: {
  settings: Settings
  medical?: { billId: string; goalId: string; bill: Bill | null; goal: Goal | null }
  incomes?: Income[]
}): Promise<Result<void>> {
  return attempt('save your settings', () =>
    db.transaction('rw', [db.settings, db.bills, db.goals, db.incomes], async () => {
      await db.settings.put({ ...change.settings, key: SETTINGS_KEY })
      const m = change.medical
      if (m) {
        if (m.bill) await db.bills.put(m.bill)
        else await db.bills.delete(m.billId)
        if (m.goal) await db.goals.put(m.goal)
        else await db.goals.delete(m.goalId)
      }
      for (const income of change.incomes ?? []) await db.incomes.put(income)
    }),
  )
}

/** Deletes everything stored on this device. */
export function clearAll(): Promise<Result<void>> {
  return attempt('clear your data', () =>
    db.transaction('rw', [db.settings, db.incomes, db.bills, db.expenses, db.goals, db.days], async () => {
      await Promise.all([
        db.settings.clear(),
        db.incomes.clear(),
        db.bills.clear(),
        db.expenses.clear(),
        db.goals.clear(),
        db.days.clear(),
      ])
    }),
  )
}

// ---- Backup --------------------------------------------------------------

export async function exportData(today: ISODate): Promise<Result<string>> {
  const all = await loadAll(today)
  if (!all.ok) return all
  return { ok: true, value: JSON.stringify({ app: 'makeitlast', version: 1, ...all.value }, null, 2) }
}

/** Replaces everything on this device with the backup. All or nothing. */
export async function importData(json: string): Promise<Result<void>> {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return { ok: false, error: "This file isn't a MakeItLast backup." }
  }
  if (!isAppData(parsed)) return { ok: false, error: "This file isn't a MakeItLast backup." }
  const data = parsed
  return attempt('restore the backup', () =>
    db.transaction('rw', [db.settings, db.incomes, db.bills, db.expenses, db.goals, db.days], async () => {
      await Promise.all([
        db.settings.clear(),
        db.incomes.clear(),
        db.bills.clear(),
        db.expenses.clear(),
        db.goals.clear(),
        db.days.clear(),
      ])
      await db.settings.put({ ...data.settings, key: SETTINGS_KEY })
      await db.incomes.bulkAdd(data.incomes)
      await db.bills.bulkAdd(data.bills)
      await db.expenses.bulkAdd(data.expenses)
      await db.goals.bulkAdd(data.goals)
      // Older backups have no day records.
      if (Array.isArray(data.days)) await db.days.bulkPut(data.days)
    }),
  )
}
