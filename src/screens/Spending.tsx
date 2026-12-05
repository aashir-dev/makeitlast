import { useEffect, useState } from 'react'
import { deleteExpense, saveExpense, saveSettings, type Result } from '../data/db'
import type { ISODate } from '../lib/dates'
import {
  CATEGORIES,
  categoryLabel,
  emptyExpenseDraft,
  expenseFromDraft,
  MAX_QUICK_BUTTONS,
  quickButtonDrafts,
  quickButtonsFromDrafts,
  quickExpense,
  type ExpenseDraft,
  type ExpenseErrors,
  type QuickButtonDraft,
} from '../lib/expenseForm'
import { newId, type AppData, type Expense, type QuickButton } from '../lib/model'
import { formatMoney, formatNumber, parseMoney } from '../lib/money'
import { shortDate } from '../lib/reminders'
import { Button, DateField, MoneyField, SelectField, TextField } from '../ui/fields'
import { Sheet } from '../ui/Sheet'

type Open =
  | { kind: 'none' }
  | { kind: 'quick'; button: QuickButton }
  | { kind: 'full'; expense?: Expense }
  | { kind: 'buttons' }

interface Props {
  data: AppData
  today: ISODate
  onResult: (r: Result<unknown>) => void
}

/** Quick buttons ("tap, confirm") and the optional full form. Shown on Today. */
export function QuickSpend({ data, today, onResult }: Props) {
  const [open, setOpen] = useState<Open>({ kind: 'none' })
  const [undo, setUndo] = useState<Expense | null>(null)
  const close = () => setOpen({ kind: 'none' })
  const currency = data.settings.currency
  const money = (m: number) => formatMoney(m, currency)

  // The undo bar disappears after a few seconds.
  useEffect(() => {
    if (!undo) return
    const t = window.setTimeout(() => setUndo(null), 6000)
    return () => window.clearTimeout(t)
  }, [undo])

  const add = async (expense: Expense) => {
    const r = await saveExpense(expense)
    onResult(r)
    if (r.ok) {
      close()
      setUndo(expense)
    }
  }

  return (
    <section aria-labelledby="spent" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="spent" className="text-base font-medium text-slate-600 dark:text-slate-400">
          Spent something?
        </h2>
        <button type="button" className="text-sm text-slate-500 underline-offset-4 hover:underline" onClick={() => setOpen({ kind: 'buttons' })}>
          Edit buttons
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {data.settings.quickButtons.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setOpen({ kind: 'quick', button: b })}
            aria-label={`${b.label}, ${money(b.amount)}`}
            className="rounded-2xl bg-slate-100 px-2 py-4 text-center transition active:scale-[0.97] dark:bg-slate-900"
          >
            <span className="block truncate font-semibold">{b.label}</span>
            <span className="block text-sm text-slate-500 tabular-nums">{money(b.amount)}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setOpen({ kind: 'full' })}
          className="rounded-2xl border border-dashed border-slate-300 px-2 py-4 font-semibold text-slate-600 transition active:scale-[0.97] dark:border-slate-700 dark:text-slate-400"
        >
          Other…
        </button>
      </div>

      {undo && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-white dark:bg-white dark:text-slate-900">
          <span className="min-w-0 truncate">
            Added {undo.note || categoryLabel(undo.category)} · {money(undo.amount)}
          </span>
          <button
            type="button"
            className="shrink-0 font-semibold underline underline-offset-4"
            onClick={async () => {
              onResult(await deleteExpense(undo.id))
              setUndo(null)
            }}
          >
            Undo
          </button>
        </div>
      )}

      <RecentSpending data={data} money={money} onEdit={(expense) => setOpen({ kind: 'full', expense })} />

      <Sheet open={open.kind === 'quick'} title={open.kind === 'quick' ? open.button.label : ''} onClose={close}>
        {open.kind === 'quick' && (
          <QuickForm button={open.button} currency={currency} onCancel={close} onAdd={(amount) => add(quickExpense(open.button, amount, newId(), today))} />
        )}
      </Sheet>

      <Sheet open={open.kind === 'full'} title={open.kind === 'full' && open.expense ? 'Edit spending' : 'Add spending'} onClose={close}>
        {open.kind === 'full' && (
          <ExpenseForm
            key={open.expense?.id ?? 'new'}
            initial={
              open.expense
                ? {
                    amount: formatNumber(open.expense.amount).replace(/,/g, ''),
                    category: open.expense.category === 'bills' ? 'other' : open.expense.category,
                    note: open.expense.note,
                    date: open.expense.date,
                  }
                : emptyExpenseDraft(today)
            }
            currency={currency}
            onCancel={close}
            onDelete={
              open.expense
                ? async () => {
                    const r = await deleteExpense(open.expense!.id)
                    onResult(r)
                    if (r.ok) close()
                  }
                : undefined
            }
            onSave={async (d) => {
              const r = expenseFromDraft(d, open.expense?.id ?? newId(), today)
              if (r.errors) return r.errors
              if (open.expense) {
                const saved = await saveExpense(r.expense)
                onResult(saved)
                if (saved.ok) close()
              } else {
                await add(r.expense)
              }
            }}
          />
        )}
      </Sheet>

      <Sheet open={open.kind === 'buttons'} title="Quick buttons" onClose={close}>
        {open.kind === 'buttons' && (
          <ButtonsForm
            buttons={data.settings.quickButtons}
            currency={currency}
            onCancel={close}
            onSave={async (quickButtons) => {
              const r = await saveSettings({ ...data.settings, quickButtons })
              onResult(r)
              if (r.ok) close()
            }}
          />
        )}
      </Sheet>
    </section>
  )
}

function RecentSpending({ data, money, onEdit }: { data: AppData; money: (m: number) => string; onEdit: (e: Expense) => void }) {
  // Everyday spending only; bill payments live on the Bills screen.
  const recent = data.expenses
    .filter((e) => !e.billId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8)
  if (recent.length === 0) return null
  return (
    <div>
      <h3 className="mt-2 mb-1 text-sm font-medium text-slate-500">Recent spending</h3>
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {recent.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => onEdit(e)} className="flex w-full items-baseline justify-between gap-3 py-3 text-left">
              <span className="min-w-0 truncate">
                {e.note || categoryLabel(e.category)}
                <span className="text-sm text-slate-500"> · {shortDate(e.date)}</span>
              </span>
              <span className="shrink-0 tabular-nums">−{money(e.amount)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function QuickForm({ button, currency, onAdd, onCancel }: { button: QuickButton; currency: string; onAdd: (amount: number) => Promise<void>; onCancel: () => void }) {
  const [text, setText] = useState(formatNumber(button.amount).replace(/,/g, ''))
  const [error, setError] = useState<string>()
  const amount = parseMoney(text)
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (amount === null || amount === 0) return setError('Enter how much you spent.')
        await onAdd(amount)
      }}
    >
      <MoneyField label="Amount" value={text} onChange={setText} currency={currency} error={error} hint="Change it if it was different this time." />
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Add {amount ? formatMoney(amount, currency) : ''}</Button>
      </div>
    </form>
  )
}

function ExpenseForm({ initial, currency, onSave, onCancel, onDelete }: {
  initial: ExpenseDraft
  currency: string
  onSave: (d: ExpenseDraft) => Promise<ExpenseErrors | void>
  onCancel: () => void
  onDelete?: () => void
}) {
  const [d, setD] = useState(initial)
  const [errors, setErrors] = useState<ExpenseErrors>({})
  const set = <K extends keyof ExpenseDraft>(k: K) => (v: ExpenseDraft[K]) => setD((x) => ({ ...x, [k]: v }))
  return (
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setErrors((await onSave(d)) ?? {}) }}>
      <MoneyField label="Amount" value={d.amount} onChange={set('amount')} currency={currency} error={errors.amount} />
      <SelectField label="Category" value={d.category} onChange={set('category')} options={CATEGORIES} />
      <TextField label="Note (optional)" value={d.note} onChange={set('note')} placeholder="Pharmacy, bus ticket…" />
      <DateField label="Date" value={d.date} onChange={set('date')} error={errors.date} />
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Save</Button>
      </div>
      {onDelete && (
        <Button variant="quiet" className="w-full" onClick={onDelete}>
          Delete this spending
        </Button>
      )}
    </form>
  )
}

function ButtonsForm({ buttons, currency, onSave, onCancel }: { buttons: QuickButton[]; currency: string; onSave: (b: QuickButton[]) => Promise<void>; onCancel: () => void }) {
  const [rows, setRows] = useState<QuickButtonDraft[]>(() => quickButtonDrafts(buttons))
  const [errors, setErrors] = useState<Record<number, string>>({})
  const update = (i: number, patch: Partial<QuickButtonDraft>) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)))

  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault()
        const r = quickButtonsFromDrafts(rows)
        setErrors(r.errors ?? {})
        if (r.buttons) await onSave(r.buttons)
      }}
    >
      <p className="text-slate-600 dark:text-slate-400">Set the things you buy most often and their usual price.</p>
      {rows.map((row, i) => (
        <fieldset key={row.id} className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <legend className="sr-only">Button {i + 1}</legend>
          <TextField label="Name" value={row.label} onChange={(label) => update(i, { label })} />
          <MoneyField label="Usual amount" value={row.amount} onChange={(amount) => update(i, { amount })} currency={currency} />
          <SelectField label="Category" value={row.category} onChange={(category) => update(i, { category })} options={CATEGORIES} />
          {errors[i] && <p className="text-sm text-amber-700 dark:text-amber-300">{errors[i]}</p>}
          <Button variant="quiet" className="w-full py-2 text-sm" onClick={() => setRows((r) => r.filter((_, j) => j !== i))}>
            Remove this button
          </Button>
        </fieldset>
      ))}
      {rows.length < MAX_QUICK_BUTTONS && (
        <Button variant="secondary" className="w-full" onClick={() => setRows((r) => [...r, { id: newId(), label: '', amount: '', category: 'other' }])}>
          Add a button
        </Button>
      )}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Save</Button>
      </div>
    </form>
  )
}
