import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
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
import { CategoryIcon, PlusIcon } from '../ui/icons'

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
  // "−250 ₽" floats up from the buttons after spending is added.
  const [floats, setFloats] = useState<{ id: string; text: string }[]>([])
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
      if (expense.date === today) setFloats((f) => [...f, { id: expense.id, text: `−${money(expense.amount)}` }])
    }
  }

  return (
    <section aria-labelledby="spent" className="space-y-4">
      <div className="card relative px-4 pt-4 pb-5">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-14 z-10 flex justify-center">
          <AnimatePresence>
            {floats.map((f) => (
              <motion.span
                key={f.id}
                initial={{ opacity: 0, y: 12, scale: 0.9 }}
                animate={{ opacity: [0, 1, 1, 0], y: -44, scale: 1 }}
                transition={{ duration: 0.9, ease: 'easeOut', times: [0, 0.15, 0.6, 1] }}
                onAnimationComplete={() => setFloats((all) => all.filter((x) => x.id !== f.id))}
                className="absolute rounded-full bg-ink px-3.5 py-1.5 text-sm font-extrabold text-page shadow-lg tabular-nums"
              >
                {f.text}
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
        <div className="flex items-baseline justify-between gap-3 px-1.5 pb-4">
          <h2 id="spent" className="font-bold">
            Spent something?
          </h2>
          <button type="button" className="text-sm font-bold text-link" onClick={() => setOpen({ kind: 'buttons' })}>
            Edit
          </button>
        </div>

        <div className="grid grid-cols-4 gap-x-1 gap-y-4">
          {data.settings.quickButtons.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setOpen({ kind: 'quick', button: b })}
              aria-label={`${b.label}, ${money(b.amount)}`}
              className="group flex min-w-0 flex-col items-center gap-1.5"
            >
              <span
                className={`grid size-[60px] place-items-center rounded-full transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-active:scale-[0.86] group-active:duration-75 ${
                  i === 0 ? 'bg-accent text-on-accent shadow-lg shadow-accent/35' : 'bg-raised text-ink'
                }`}
              >
                <CategoryIcon category={b.category} className="size-6" />
              </span>
              <span className="w-full truncate text-center text-[13px] font-semibold">{b.label}</span>
              <span className="-mt-1.5 text-xs text-muted tabular-nums">{money(b.amount)}</span>
            </button>
          ))}
          <button type="button" onClick={() => setOpen({ kind: 'full' })} className="group flex flex-col items-center gap-1.5">
            <span className="grid size-[60px] place-items-center rounded-full border border-dashed border-line-strong text-ink transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-active:scale-[0.86] group-active:duration-75">
              <PlusIcon className="size-6" />
            </span>
            <span className="text-[13px] font-semibold">Other</span>
            <span className="-mt-1.5 text-xs text-muted">Any</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {undo && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
            className="flex items-center justify-between gap-3 rounded-full bg-ink py-3 pr-3 pl-5 text-page shadow-lg"
          >
            <span className="min-w-0 truncate">
              Added {undo.note || categoryLabel(undo.category)} · {money(undo.amount)}
            </span>
            <button
              type="button"
              className="shrink-0 rounded-full bg-accent px-4 py-1.5 font-bold text-on-accent"
              onClick={async () => {
                onResult(await deleteExpense(undo.id))
                setUndo(null)
              }}
            >
              Undo
            </button>
          </motion.div>
        )}
      </AnimatePresence>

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
    <div className="card px-5 pt-5 pb-2">
      <h3 className="font-bold">Recent spending</h3>
      <ul className="mt-2">
        {recent.map((e) => (
          <li key={e.id} className="border-t border-line first:border-t-0">
            <button type="button" onClick={() => onEdit(e)} className="flex w-full items-center gap-3 py-3 text-left">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-raised">
                <CategoryIcon category={e.category} className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{e.note || categoryLabel(e.category)}</span>
                <span className="block text-sm text-muted">{shortDate(e.date)}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">−{money(e.amount)}</span>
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
      <p className="text-muted">Set the things you buy most often and their usual price.</p>
      {rows.map((row, i) => (
        <fieldset key={row.id} className="space-y-3 rounded-2xl border border-line p-4">
          <legend className="sr-only">Button {i + 1}</legend>
          <TextField label="Name" value={row.label} onChange={(label) => update(i, { label })} />
          <MoneyField label="Usual amount" value={row.amount} onChange={(amount) => update(i, { amount })} currency={currency} />
          <SelectField label="Category" value={row.category} onChange={(category) => update(i, { category })} options={CATEGORIES} />
          {errors[i] && <p className="text-sm text-warn-ink">{errors[i]}</p>}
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
