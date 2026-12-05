/** First-time setup: one short page, then the Today screen. */

import { useState } from 'react'
import { saveSetup, type Result } from '../data/db'
import { addDays, type ISODate } from '../lib/dates'
import { defaultSettings, newId, type AppData, type Income, type IncomeSource } from '../lib/model'
import { parseMoney } from '../lib/money'
import { SOURCES, sourceLabel } from '../lib/moneyForms'
import { CURRENCIES, MEDICAL_BILL_ID, MEDICAL_GOAL_ID, medicalPlan } from '../lib/settingsLogic'
import { Button, DateField, MoneyField, NumberField, SelectField } from '../ui/fields'
import { medicalDraft, medicalInput } from '../lib/medicalForm'
import { MedicalFields } from './Medical'

interface Props {
  today: ISODate
  onResult: (r: Result<unknown>) => void
  onDemo: () => void
}

export function Setup({ today, onResult, onDemo }: Props) {
  const empty: AppData = { settings: defaultSettings(today), incomes: [], bills: [], expenses: [], goals: [] }
  const [currency, setCurrency] = useState('RUB')
  const [money, setMoney] = useState('')
  const [knowsDate, setKnowsDate] = useState<'yes' | 'no'>('yes')
  const [source, setSource] = useState<IncomeSource>('stipend')
  const [incomeDate, setIncomeDate] = useState(addDays(today, 14))
  const [incomeAmount, setIncomeAmount] = useState('')
  const [days, setDays] = useState('30')
  const [food, setFood] = useState('')
  const [medical, setMedical] = useState(() => medicalDraft(empty, today))
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = async () => {
    const e: Record<string, string> = {}
    const balance = parseMoney(money)
    if (balance === null) e.money = 'Enter how much you have now (0 is fine).'
    const foodMinimum = food.trim() ? parseMoney(food) : 0
    if (foodMinimum === null) e.food = 'Enter an amount, or leave it empty.'
    let incomes: Income[] = []
    let makeItLast: AppData['settings']['makeItLast'] = null
    if (knowsDate === 'yes') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(incomeDate) || incomeDate <= today) e.incomeDate = 'Pick a date after today.'
      const amount = incomeAmount.trim() ? parseMoney(incomeAmount) : 0
      if (amount === null) e.incomeAmount = 'Enter an amount, or leave it empty.'
      if (!e.incomeDate && amount !== null) {
        incomes = [{ id: newId(), source, name: sourceLabel(source), amount, date: incomeDate, status: 'expected', repeat: { kind: source === 'gift' ? 'once' : 'monthly' } }]
      }
    } else {
      const n = Number(days)
      if (!Number.isInteger(n) || n < 1 || n > 365) e.days = 'Enter 1 to 365 days.'
      else makeItLast = { start: today, days: n }
    }
    const med = medicalInput(medical)
    if ('error' in med) e.medical = med.error
    setErrors(e)
    if (Object.keys(e).length || 'error' in med) return

    const settings = {
      ...defaultSettings(today),
      currency,
      startingBalance: balance!,
      foodMinimum: foodMinimum!,
      makeItLast,
      medicalCoverage: medical.coverage,
      onboarded: true,
    }
    const plan = medicalPlan(med, { ...empty, settings, incomes }, today)
    const r = await saveSetup({
      settings,
      incomes,
      medical: { billId: MEDICAL_BILL_ID, goalId: MEDICAL_GOAL_ID, bill: plan.bill, goal: plan.goal },
    })
    onResult(r)
    if (r.ok) window.scrollTo(0, 0)
  }

  return (
    <div className="space-y-6">
      <section className="relative -mx-5 -mt-5 overflow-hidden rounded-b-[36px] bg-night px-6 pt-6 pb-9 text-white">
        <div aria-hidden="true" className="wine-glow pointer-events-none absolute -inset-x-20 -top-40 h-[480px]" />
        <h1 className="relative text-lg font-bold">MakeItLast</h1>
        <h2 className="relative mt-8 text-[32px] leading-tight font-extrabold tracking-tight">How much can I safely spend today?</h2>
        <p className="relative mt-3 text-zinc-300">
          Answer a few questions and MakeItLast works it out. Everything stays on this device: no account, no bank
          connection.
        </p>
      </section>

      <form
        className="space-y-5"
        onSubmit={(ev) => {
          ev.preventDefault()
          void submit()
        }}
      >
        <SelectField label="Currency" value={currency} onChange={setCurrency} options={CURRENCIES} />
        <MoneyField label="How much money do you have right now?" value={money} onChange={setMoney} currency={currency} error={errors.money} hint="Cash plus cards, roughly is fine." />

        <fieldset className="space-y-4 card p-4">
          <legend className="float-left mb-4 w-full text-lg font-bold">Your next money</legend>
          <SelectField
            label="Do you know when your next money comes?"
            value={knowsDate}
            onChange={setKnowsDate}
            options={[
              { value: 'yes', label: 'Yes, I know the date' },
              { value: 'no', label: "No, I'm not sure" },
            ]}
          />
          {knowsDate === 'yes' ? (
            <>
              <SelectField label="Where is it from?" value={source} onChange={setSource} options={SOURCES} />
              <DateField label="When do you expect it?" value={incomeDate} onChange={setIncomeDate} error={errors.incomeDate} />
              <MoneyField label="How much (optional)" value={incomeAmount} onChange={setIncomeAmount} currency={currency} error={errors.incomeAmount} hint="Only money that has arrived counts, so this doesn't change today's amount." />
            </>
          ) : (
            <NumberField label="How many days should your money last?" value={days} onChange={setDays} error={errors.days} />
          )}
        </fieldset>

        <MoneyField label="How much do you need for food each day? (optional)" value={food} onChange={setFood} currency={currency} error={errors.food} hint="We'll gently warn you if your daily amount drops below this." />

        <fieldset className="card p-4">
          <legend className="float-left mb-4 w-full text-lg font-bold">Medical insurance</legend>
          <MedicalFields draft={medical} onChange={setMedical} currency={currency} error={errors.medical} />
        </fieldset>

        <Button type="submit" className="w-full py-4 text-lg">
          Show my daily amount
        </Button>
        <p className="text-center text-sm text-muted">You can add bills next, and change any of this later in Settings.</p>
      </form>

      <button type="button" onClick={onDemo} className="w-full py-3 text-muted underline-offset-4 hover:underline">
        Just looking? Try it with demo data
      </button>
    </div>
  )
}
