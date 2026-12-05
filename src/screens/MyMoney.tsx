import { useState } from 'react'
import { addIncome, deleteGoal, deleteIncome, receiveIncome, saveGoal, saveIncome, type Result } from '../data/db'
import { calculateBudget } from '../lib/budget'
import { daysBetween, type ISODate } from '../lib/dates'
import { newId, toBudgetInput, type AppData, type Goal, type Income } from '../lib/model'
import { formatMoney, parseMoney } from '../lib/money'
import {
  amountText,
  draftFromIncome,
  emptyIncomeDraft,
  goalFromDraft,
  goalProgress,
  incomeFromDraft,
  moveGoalMoney,
  SOURCES,
  type GoalDraft,
  type GoalErrors,
  type IncomeDraft,
  type IncomeErrors,
} from '../lib/moneyForms'
import { repeatText, shortDate } from '../lib/reminders'
import { Button, DateField, MoneyField, NumberField, SelectField, TextField } from '../ui/fields'
import { Sheet } from '../ui/Sheet'

type Open =
  | { kind: 'none' }
  | { kind: 'income'; income?: Income }
  | { kind: 'receive'; income: Income }
  | { kind: 'goal'; goal?: Goal }
  | { kind: 'move'; goal: Goal; direction: 'in' | 'out' }
  | { kind: 'delete'; what: 'income' | 'goal'; id: string; name: string }

interface Props {
  data: AppData
  today: ISODate
  onResult: (r: Result<unknown>) => void
}

export function MyMoney({ data, today, onResult }: Props) {
  const [open, setOpen] = useState<Open>({ kind: 'none' })
  const close = () => setOpen({ kind: 'none' })
  const currency = data.settings.currency
  const money = (m: number) => formatMoney(m, currency)
  const budget = calculateBudget(toBudgetInput(data, today))

  const expected = data.incomes.filter((i) => i.status === 'expected').sort((a, b) => a.date.localeCompare(b.date))
  const received = data.incomes
    .filter((i) => i.status === 'received')
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10)
  const inGoals = data.goals.reduce((s, g) => s + g.saved, 0)

  /** Saves, reports errors, closes on success. */
  const save = async (action: Promise<Result<unknown>>) => {
    const r = await action
    onResult(r)
    if (r.ok) close()
  }

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-semibold">My money</h2>

      <section className="rounded-3xl bg-slate-100 p-6 dark:bg-slate-900">
        <p className="text-slate-600 dark:text-slate-400">You have</p>
        <p className="mt-1 text-4xl font-bold tabular-nums">{money(budget.balance)}</p>
        {inGoals > 0 && (
          <p className="mt-2 text-slate-600 tabular-nums dark:text-slate-400">
            {money(inGoals)} of it is set aside in savings goals
          </p>
        )}
      </section>

      {/* ---- Income ---- */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-xl font-semibold">Coming in</h3>
          <Button onClick={() => setOpen({ kind: 'income' })}>Add income</Button>
        </div>
        <p className="text-sm text-slate-500">
          Only money that has arrived counts. Expected income just sets the date your money needs to last until.
        </p>
        {expected.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-slate-300 p-5 text-slate-600 dark:border-slate-700 dark:text-slate-400">
            No income expected. Add your next stipend, salary or money from home.
          </p>
        ) : (
          <ul className="space-y-3">
            {expected.map((income) => {
              const days = daysBetween(today, income.date)
              return (
                <li key={income.id} className="rounded-3xl border border-slate-200 p-4 dark:border-slate-800">
                  <button type="button" className="block w-full text-left" aria-label={`Edit ${income.name}`} onClick={() => setOpen({ kind: 'income', income })}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-lg font-semibold">{income.name}</span>
                      <span className="shrink-0 text-lg font-semibold tabular-nums">{money(income.amount)}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      <span className={days < 0 ? 'font-medium text-amber-700 dark:text-amber-300' : ''}>
                        {days < 0 ? `Expected ${shortDate(income.date)}, late` : days === 0 ? 'Expected today' : `Expected ${shortDate(income.date)}, in ${days} ${days === 1 ? 'day' : 'days'}`}
                      </span>{' '}
                      · {repeatText(income.repeat)}
                    </p>
                  </button>
                  <Button variant="secondary" className="mt-3 w-full" onClick={() => setOpen({ kind: 'receive', income })}>
                    Money arrived
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* ---- Savings goals ---- */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-xl font-semibold">Savings goals</h3>
          <Button variant="secondary" onClick={() => setOpen({ kind: 'goal' })}>
            Add goal
          </Button>
        </div>
        <p className="text-sm text-slate-500">Money in goals is kept out of your daily amount.</p>
        {data.goals.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-slate-300 p-5 text-slate-600 dark:border-slate-700 dark:text-slate-400">
            No goals yet. Saving for a jacket, a trip home or an emergency fund? Add it here.
          </p>
        ) : (
          <ul className="space-y-3">
            {data.goals.map((goal) => {
              const pct = goalProgress(goal)
              return (
                <li key={goal.id} className="rounded-3xl border border-slate-200 p-4 dark:border-slate-800">
                  <button type="button" className="block w-full text-left" aria-label={`Edit ${goal.name}`} onClick={() => setOpen({ kind: 'goal', goal })}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-lg font-semibold">{goal.name}</span>
                      <span className="shrink-0 text-sm text-slate-500 tabular-nums">
                        {money(goal.saved)} of {money(goal.target)}
                      </span>
                    </div>
                    <div
                      className="mt-3 h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${goal.name}: ${pct}% saved`}
                    >
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                    {pct === 100 && <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">Goal reached</p>}
                  </button>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <Button variant="secondary" onClick={() => setOpen({ kind: 'move', goal, direction: 'in' })}>
                      Add money
                    </Button>
                    <Button variant="secondary" disabled={goal.saved === 0} onClick={() => setOpen({ kind: 'move', goal, direction: 'out' })}>
                      Take out
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* ---- History ---- */}
      {received.length > 0 && (
        <section>
          <h3 className="mb-3 font-semibold text-slate-600 dark:text-slate-400">Recently received</h3>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {received.map((income) => (
              <li key={income.id}>
                <button type="button" className="flex w-full items-baseline justify-between gap-3 py-3 text-left" onClick={() => setOpen({ kind: 'income', income })}>
                  <span className="min-w-0 truncate">
                    {income.name} <span className="text-sm text-slate-500">· {shortDate(income.date)}</span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">+{money(income.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---- Sheets ---- */}
      <Sheet open={open.kind === 'income'} title={open.kind === 'income' && open.income ? 'Edit income' : 'Add income'} onClose={close}>
        {open.kind === 'income' && (
          <IncomeForm
            key={open.income?.id ?? 'new'}
            initial={open.income ? draftFromIncome(open.income) : emptyIncomeDraft(today)}
            currency={currency}
            onCancel={close}
            onDelete={open.income ? () => setOpen({ kind: 'delete', what: 'income', id: open.income!.id, name: open.income!.name }) : undefined}
            onSave={async (d) => {
              const r = incomeFromDraft(d, open.income?.id ?? newId())
              if (r.errors) return r.errors
              await save(open.income ? saveIncome(r.income) : addIncome(r.income))
            }}
          />
        )}
      </Sheet>

      <Sheet open={open.kind === 'receive'} title={open.kind === 'receive' ? `${open.income.name} arrived` : ''} onClose={close}>
        {open.kind === 'receive' && (
          <ReceiveForm
            income={open.income}
            currency={currency}
            onCancel={close}
            onReceive={(amount) => save(receiveIncome(open.income.id, amount, today))}
          />
        )}
      </Sheet>

      <Sheet open={open.kind === 'goal'} title={open.kind === 'goal' && open.goal ? 'Edit goal' : 'New savings goal'} onClose={close}>
        {open.kind === 'goal' && (
          <GoalForm
            key={open.goal?.id ?? 'new'}
            initial={open.goal ? { name: open.goal.name, target: amountText(open.goal.target) } : { name: '', target: '' }}
            currency={currency}
            onCancel={close}
            onDelete={open.goal ? () => setOpen({ kind: 'delete', what: 'goal', id: open.goal!.id, name: open.goal!.name }) : undefined}
            onSave={async (d) => {
              const r = goalFromDraft(d, open.goal?.id ?? newId(), open.goal?.saved)
              if (r.errors) return r.errors
              await save(saveGoal(r.goal))
            }}
          />
        )}
      </Sheet>

      <Sheet
        open={open.kind === 'move'}
        title={open.kind === 'move' ? (open.direction === 'in' ? `Add to ${open.goal.name}` : `Take out of ${open.goal.name}`) : ''}
        onClose={close}
      >
        {open.kind === 'move' && (
          <MoveForm
            goal={open.goal}
            direction={open.direction}
            currency={currency}
            onCancel={close}
            onSave={(goal) => save(saveGoal(goal))}
          />
        )}
      </Sheet>

      <Sheet open={open.kind === 'delete'} title={open.kind === 'delete' && open.what === 'goal' ? 'Delete this goal?' : 'Delete this income?'} onClose={close}>
        {open.kind === 'delete' && (
          <>
            <p className="text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">{open.name}</span> will be removed.
              {open.what === 'goal'
                ? ' The money in it goes back into your daily amount.'
                : ' If it was received, your balance goes down by that amount.'}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={close}>
                Keep it
              </Button>
              <Button onClick={() => save(open.what === 'goal' ? deleteGoal(open.id) : deleteIncome(open.id))}>Delete</Button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}

function FormButtons({ onCancel, submit, onDelete, deleteLabel }: { onCancel: () => void; submit: string; onDelete?: () => void; deleteLabel?: string }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">{submit}</Button>
      </div>
      {onDelete && (
        <Button variant="quiet" className="w-full" onClick={onDelete}>
          {deleteLabel}
        </Button>
      )}
    </>
  )
}

function IncomeForm({ initial, currency, onSave, onCancel, onDelete }: {
  initial: IncomeDraft
  currency: string
  onSave: (d: IncomeDraft) => Promise<IncomeErrors | void>
  onCancel: () => void
  onDelete?: () => void
}) {
  const [d, setD] = useState(initial)
  const [errors, setErrors] = useState<IncomeErrors>({})
  const set = <K extends keyof IncomeDraft>(k: K) => (v: IncomeDraft[K]) => setD((x) => ({ ...x, [k]: v }))
  const isReceived = d.status === 'received'

  return (
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setErrors((await onSave(d)) ?? {}) }}>
      <SelectField label="Where is it from?" value={d.source} onChange={set('source')} options={SOURCES} />
      <TextField label="Name (optional)" value={d.name} onChange={set('name')} placeholder={SOURCES.find((s) => s.value === d.source)?.label} />
      <MoneyField label="Amount" value={d.amount} onChange={set('amount')} currency={currency} error={errors.amount} />
      <SelectField
        label="Has it arrived?"
        value={d.status}
        onChange={set('status')}
        options={[
          { value: 'expected', label: 'Not yet, I expect it' },
          { value: 'received', label: "Yes, it's in my account" },
        ]}
      />
      <DateField label={isReceived ? 'Date it arrived' : 'Date you expect it'} value={d.date} onChange={set('date')} error={errors.date} />
      <SelectField
        label="Repeats"
        value={d.repeat}
        onChange={set('repeat')}
        options={[
          { value: 'monthly', label: 'Every month' },
          { value: 'everyNDays', label: 'Every few days or weeks' },
          { value: 'once', label: 'One time' },
        ]}
      />
      {d.repeat === 'everyNDays' && <NumberField label="Every how many days?" value={d.everyDays} onChange={set('everyDays')} error={errors.everyDays} />}
      {isReceived && d.repeat !== 'once' && !onDelete && (
        <p className="text-sm text-slate-500">The next payment will be added as expected.</p>
      )}
      <FormButtons onCancel={onCancel} submit="Save" onDelete={onDelete} deleteLabel="Delete this income" />
    </form>
  )
}

function ReceiveForm({ income, currency, onReceive, onCancel }: { income: Income; currency: string; onReceive: (amount: number) => Promise<void>; onCancel: () => void }) {
  const [text, setText] = useState(amountText(income.amount))
  const [error, setError] = useState<string>()
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        const amount = parseMoney(text)
        if (amount === null || amount === 0) return setError('Enter the amount that arrived.')
        await onReceive(amount)
      }}
    >
      <MoneyField label="Amount that arrived" value={text} onChange={setText} currency={currency} error={error} hint="Change it if you got a different amount." />
      {income.repeat.kind !== 'once' && (
        <p className="text-slate-600 dark:text-slate-400">The next one will be added as expected ({repeatText(income.repeat).toLowerCase()}).</p>
      )}
      <FormButtons onCancel={onCancel} submit="Add to my money" />
    </form>
  )
}

function GoalForm({ initial, currency, onSave, onCancel, onDelete }: {
  initial: GoalDraft
  currency: string
  onSave: (d: GoalDraft) => Promise<GoalErrors | void>
  onCancel: () => void
  onDelete?: () => void
}) {
  const [d, setD] = useState(initial)
  const [errors, setErrors] = useState<GoalErrors>({})
  return (
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setErrors((await onSave(d)) ?? {}) }}>
      <TextField label="What are you saving for?" value={d.name} onChange={(name) => setD({ ...d, name })} error={errors.name} placeholder="Winter jacket, trip home…" />
      <MoneyField label="Target" value={d.target} onChange={(target) => setD({ ...d, target })} currency={currency} error={errors.target} />
      <FormButtons onCancel={onCancel} submit="Save" onDelete={onDelete} deleteLabel="Delete this goal" />
    </form>
  )
}

function MoveForm({ goal, direction, currency, onSave, onCancel }: { goal: Goal; direction: 'in' | 'out'; currency: string; onSave: (g: Goal) => Promise<void>; onCancel: () => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        const r = moveGoalMoney(goal, text, direction)
        if (typeof r === 'string') return setError(r)
        await onSave(r)
      }}
    >
      <MoneyField
        label={direction === 'in' ? 'How much to set aside?' : 'How much to take out?'}
        value={text}
        onChange={setText}
        currency={currency}
        error={error}
        hint={direction === 'in' ? 'This lowers your daily amount.' : 'This goes back into your daily amount.'}
        autoFocus
      />
      <FormButtons onCancel={onCancel} submit={direction === 'in' ? 'Set aside' : 'Take out'} />
    </form>
  )
}
