import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { clearAll, exportData, importData, saveSettings, saveSetup, type Result } from '../data/db'
import { demoData } from '../data/demo'
import { calculateBudget } from '../lib/budget'
import type { ISODate } from '../lib/dates'
import { downloadFile } from '../lib/download'
import { nextIncomeDate, toBudgetInput, type AppData, type Settings as SettingsData } from '../lib/model'
import { formatMoney, parseMoney } from '../lib/money'
import { amountText } from '../lib/moneyForms'
import { shortDate } from '../lib/reminders'
import {
  CURRENCIES,
  MEDICAL_BILL_ID,
  MEDICAL_GOAL_ID,
  medicalPlan,
  startingBalanceFor,
  suggestedBuffer,
} from '../lib/settingsLogic'
import { Button, MoneyField, NumberField, SelectField } from '../ui/fields'
import { medicalDraft, medicalInput } from '../lib/medicalForm'
import { Sheet } from '../ui/Sheet'
import { MedicalFields } from './Medical'

interface Props {
  data: AppData
  today: ISODate
  onResult: (r: Result<unknown>) => void
}

type Confirm = null | { kind: 'import'; json: string } | { kind: 'demo' } | { kind: 'clear' }

export function Settings({ data, today, onResult }: Props) {
  const s = data.settings
  const currency = s.currency
  const money = (m: number) => formatMoney(m, currency)
  const balance = calculateBudget(toBudgetInput(data, today)).balance
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(t)
  }, [notice])
  const [confirm, setConfirm] = useState<Confirm>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const saveSetting = async (patch: Partial<SettingsData>, message: string) => {
    const r = await saveSettings({ ...s, ...patch })
    onResult(r)
    setNotice(r.ok ? message : null)
    return r.ok
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Settings</h2>

      {/* Toast above the tab bar, so it's seen wherever the student has scrolled to. */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-10 mx-auto max-w-md px-5">
        {notice && (
          <p className="rounded-2xl bg-slate-900 p-4 text-white shadow-lg dark:bg-white dark:text-slate-900">{notice}</p>
        )}
      </div>

      <Card title="Currency">
        <SelectField label="Currency" value={currency} onChange={(c) => saveSetting({ currency: c }, `Currency set to ${c}.`)} options={CURRENCIES} />
        <p className="text-sm text-slate-500">Amounts aren't converted. Change this before entering your money.</p>
      </Card>

      <AmountCard
        key={`balance-${balance}`}
        title="My balance"
        label="How much money do you have right now?"
        hint="If the app's balance doesn't match your real money, enter the real amount. Your history stays as it is."
        initial={balance}
        currency={currency}
        submit="Update balance"
        onSave={(amount) => saveSetting({ startingBalance: startingBalanceFor(data, today, amount) }, `Balance set to ${money(amount)}.`)}
      />

      <AmountCard
        key={`food-${s.foodMinimum}`}
        title="Food money"
        label="Daily amount for food"
        hint="You'll get a kind warning if your safe daily amount drops below this."
        initial={s.foodMinimum}
        currency={currency}
        allowZero
        submit="Save"
        onSave={(foodMinimum) => saveSetting({ foodMinimum }, 'Food money saved.')}
      />

      <AmountCard
        key={`buffer-${s.buffer}`}
        title="Buffer"
        label="Money kept aside for surprises"
        hint={`Suggested: one month of bills + 7 days of food = ${money(suggestedBuffer(data))}. It's kept out of your daily amount, and used in Late Money Mode.`}
        initial={s.buffer}
        currency={currency}
        allowZero
        submit="Save"
        suggestion={suggestedBuffer(data)}
        onSave={(buffer) => saveSetting({ buffer }, 'Buffer saved.')}
      />

      <PeriodCard data={data} today={today} onSave={(makeItLast, msg) => saveSetting({ makeItLast }, msg)} />

      <MedicalCard data={data} today={today} onResult={onResult} onSaved={setNotice} />

      <Card title="Backup">
        <p className="text-slate-600 dark:text-slate-400">
          Your data lives only on this device. Save a backup file now and then, and to move to a new phone.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            onClick={async () => {
              const r = await exportData(today)
              onResult(r)
              if (r.ok) {
                downloadFile(`makeitlast-backup-${today}.json`, r.value, 'application/json')
                setNotice('Backup file saved.')
              }
            }}
          >
            Save backup
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            Restore…
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Choose a backup file"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) setConfirm({ kind: 'import', json: await file.text() })
          }}
        />
      </Card>

      <Card title="Start over">
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setConfirm({ kind: 'demo' })}>
            Load demo data
          </Button>
          <Button variant="secondary" onClick={() => setConfirm({ kind: 'clear' })}>
            Delete all data
          </Button>
        </div>
      </Card>

      <p className="pb-4 text-center text-sm text-slate-500">MakeItLast · works offline · no account · MIT license</p>

      <Sheet
        open={confirm !== null}
        title={confirm?.kind === 'clear' ? 'Delete all data?' : confirm?.kind === 'demo' ? 'Load demo data?' : 'Restore this backup?'}
        onClose={() => setConfirm(null)}
      >
        {confirm && (
          <>
            <p className="text-slate-600 dark:text-slate-400">
              {confirm.kind === 'clear'
                ? "Everything on this device is deleted: income, bills, spending, goals and settings. This can't be undone. Save a backup first if you might want it."
                : 'This replaces everything on this device. Save a backup first if you want to keep your current data.'}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => setConfirm(null)}>
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  const r =
                    confirm.kind === 'clear'
                      ? await clearAll()
                      : await importData(confirm.kind === 'demo' ? JSON.stringify(demoData(today)) : confirm.json)
                  onResult(r)
                  if (r.ok) {
                    setNotice(confirm.kind === 'import' ? 'Backup restored.' : confirm.kind === 'demo' ? 'Demo data loaded.' : null)
                    setConfirm(null)
                  }
                }}
              >
                {confirm.kind === 'clear' ? 'Delete' : 'Replace'}
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-3xl border border-slate-200 p-5 dark:border-slate-800">
      <h3 className="text-lg font-semibold">{title}</h3>
      {children}
    </section>
  )
}

function AmountCard(props: {
  title: string
  label: string
  hint: string
  initial: number
  currency: string
  submit: string
  allowZero?: boolean
  suggestion?: number
  onSave: (amount: number) => Promise<boolean>
}) {
  const [text, setText] = useState(amountText(Math.max(0, props.initial)))
  const [error, setError] = useState<string>()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const amount = parseMoney(text)
    if (amount === null || (!props.allowZero && amount === 0)) return setError('Enter an amount.')
    setError(undefined)
    await props.onSave(amount)
  }
  return (
    <Card title={props.title}>
      <form className="space-y-3" onSubmit={submit}>
        <MoneyField label={props.label} value={text} onChange={setText} currency={props.currency} error={error} hint={props.hint} />
        <div className={props.suggestion !== undefined ? 'grid grid-cols-2 gap-3' : ''}>
          {props.suggestion !== undefined && (
            <Button variant="secondary" onClick={() => setText(amountText(props.suggestion!))}>
              Use suggested
            </Button>
          )}
          <Button type="submit" className="w-full">
            {props.submit}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function PeriodCard({ data, today, onSave }: { data: AppData; today: ISODate; onSave: (p: SettingsData['makeItLast'], msg: string) => Promise<boolean> }) {
  const current = data.settings.makeItLast
  const [days, setDays] = useState(current ? String(current.days) : '30')
  const [error, setError] = useState<string>()
  const income = nextIncomeDate(data.incomes)
  return (
    <Card title="No fixed income date">
      <p className="text-slate-600 dark:text-slate-400">
        {income
          ? `You're expecting income on ${shortDate(income)}, so this isn't used right now.`
          : 'With no expected income, choose how many days your money should last.'}
      </p>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault()
          const n = Number(days)
          if (!Number.isInteger(n) || n < 1 || n > 365) return setError('Enter 1 to 365 days.')
          setError(undefined)
          await onSave({ start: today, days: n }, `Your money is planned to last ${n} days from today.`)
        }}
      >
        <NumberField label="Make it last how many days (from today)?" value={days} onChange={setDays} error={error} />
        <Button type="submit" className="w-full">
          Save
        </Button>
      </form>
    </Card>
  )
}

function MedicalCard({ data, today, onResult, onSaved }: { data: AppData; today: ISODate; onResult: (r: Result<unknown>) => void; onSaved: (msg: string) => void }) {
  const [draft, setDraft] = useState(() => medicalDraft(data, today))
  const [error, setError] = useState<string>()
  const money = (m: number) => formatMoney(m, data.settings.currency)
  return (
    <Card title="Medical insurance">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault()
          const input = medicalInput(draft)
          if ('error' in input) return setError(input.error)
          setError(undefined)
          const plan = medicalPlan(input, data, today)
          const r = await saveSetup({
            settings: { ...data.settings, medicalCoverage: draft.coverage },
            medical: { billId: MEDICAL_BILL_ID, goalId: MEDICAL_GOAL_ID, bill: plan.bill, goal: plan.goal },
          })
          onResult(r)
          if (r.ok) {
            onSaved(
              !plan.bill
                ? 'Medical insurance: nothing to track.'
                : plan.goal
                  ? `Added as a bill and a savings goal. Try to set aside about ${money(plan.monthlySetAside)} a month.`
                  : 'Added as a bill.',
            )
          }
        }}
      >
        <MedicalFields draft={draft} onChange={setDraft} currency={data.settings.currency} error={error} />
        <Button type="submit" className="w-full">
          Save
        </Button>
      </form>
    </Card>
  )
}
