/** The medical-insurance form's state, shared by Settings and first-time setup. */

import { addDays, type ISODate } from './dates'
import type { AppData, MedicalCoverage } from './model'
import { parseMoney } from './money'
import { amountText } from './moneyForms'
import { MEDICAL_BILL_ID, type MedicalInput } from './settingsLogic'

export interface MedicalDraft {
  coverage: MedicalCoverage
  amount: string
  dueDate: ISODate
  repeat: 'monthly' | 'yearly'
}

export function medicalDraft(data: AppData, today: ISODate): MedicalDraft {
  const bill = data.bills.find((b) => b.id === MEDICAL_BILL_ID)
  return {
    coverage: data.settings.medicalCoverage ?? 'covered',
    amount: bill ? amountText(bill.amount) : '',
    dueDate: bill?.dueDate ?? addDays(today, 30),
    repeat: bill?.repeat.kind === 'monthly' ? 'monthly' : 'yearly',
  }
}

/** Validates the draft; returns the input for medicalPlan or an error. */
export function medicalInput(d: MedicalDraft): MedicalInput | { error: string } {
  if (d.coverage === 'covered') return { coverage: 'covered', amount: 0, dueDate: d.dueDate, repeat: d.repeat }
  const amount = parseMoney(d.amount)
  if (amount === null || amount === 0) return { error: d.coverage === 'partly' ? 'Enter your share of the cost.' : 'Enter how much it costs.' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.dueDate)) return { error: 'Pick when the next payment is due.' }
  return { coverage: d.coverage, amount, dueDate: d.dueDate, repeat: d.repeat }
}
