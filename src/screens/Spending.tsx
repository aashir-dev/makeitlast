import { useEffect, useState, type ReactNode } from 'react'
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
import { ArrowDownIcon, ArrowUpIcon, BillsIcon, CategoryIcon, InsightsIcon, PlusIcon } from '../ui/icons'

type Open =
  | { kind: 'none' }
  | { kind: 'quick'; button: QuickButton }
  | { kind: 'full'; expense?: Expense }
  | { kind: 'buttons' }

interface Props {
  data: AppData
  today: ISODate
  onResult: (r: Result<unknown>) => void
  onOpenBills: () => void
  onOpenInsights: () => void
  onGotMoney: () => void
  /** Shown between the quick buttons and recent spending (banners, bills). */
  children?: ReactNode
}

/** Soft colours for the quick-spend circles, in order; dark icons on top. */
const CIRCLE_COLORS = ['#b8ecc9', '#e3d4ff', '#ffd0dc', '#cfe6ff', '#ffe3b8', '#c9f0ec', '#f2d6ff']

/**
 * Quick buttons ("tap, confirm") that sit on the hero's bottom edge, recent
 * spending, and Today's bottom row: Bills, Insights, Got money and Spent.
 */
export function QuickSpend({ data, today, onResult, onOpenBills, onOpenInsights, onGotMoney, children }: Props) {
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
    <section aria-labelledby="spent" className="relative -mt-[60px] space-y-5">
      <div className="relative">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center">
          <AnimatePresence>
            {floats.map((f) => (
              <motion.span
                key={f.id}
                initial={{ opacity: 0, y: 12, scale: 0.9 }}
                animate={{ opacity: [0, 1, 1, 0], y: -44, scale: 1 }}
                transition={{ duration: 0.9, ease: 'easeOut', times: [0, 0.15, 0.6, 1] }}
                onAnimationComplete={() => setFloats((all) => all.filter((x) => x.id !== f.id))}
                className="absolute rounded-full bg-white px-3.5 py-1.5 text-sm font-bold text-page shadow-lg tabular-nums"
              >
                {f.text}
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
        <h2 id="spent" className="sr-only">
          Spent something?
        </h2>

        <div className="grid grid-cols-4 gap-x-1 gap-y-4 px-1">
          {data.settings.quickButtons.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setOpen({ kind: 'quick', button: b })}
              aria-label={`${b.label}, ${money(b.amount)}`}
              className="group flex min-w-0 flex-col items-center gap-1.5"
            >
              <span
                style={{ background: CIRCLE_COLORS[i % CIRCLE_COLORS.length] }}
                className="grid size-16 place-items-center rounded-full text-page shadow-[inset_0_2px_0_rgb(255_255_255/0.7),0_0_0_4px_var(--page),0_10px_20px_rgb(0_0_0/0.35)] transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-active:scale-[0.86] group-active:duration-75"
              >
                <CategoryIcon category={b.category} className="size-6" />
              </span>
              <span className="w-full truncate text-center text-[13px] font-medium">{b.label}</span>
              <span className="-mt-1.5 text-xs text-muted tabular-nums">{money(b.amount)}</span>
            </button>
          ))}
          <button type="button" onClick={() => setOpen({ kind: 'full' })} className="group flex flex-col items-center gap-1.5">
            <span className="pillow grid size-16 place-items-center rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_0_0_4px_var(--page)] transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-active:scale-[0.86] group-active:duration-75">
              <PlusIcon className="size-6" />
            </span>
            <span className="text-[13px] font-medium">Other</span>
            <span className="-mt-1.5 text-xs text-muted">Any</span>
          </button>
        </div>
        <div className="mt-2 flex justify-end">
          <button type="button" className="px-2 py-1 text-sm font-medium text-muted underline underline-offset-2" onClick={() => setOpen({ kind: 'buttons' })}>
            Edit buttons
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

      {children}

      <RecentSpending data={data} money={money} onEdit={(expense) => setOpen({ kind: 'full', expense })} />

      {/* Today's bottom row, always in thumb reach. */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 bg-linear-to-t from-page from-60% to-transparent px-4 pt-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-md items-center gap-2">
          <button type="button" onClick={onOpenBills} aria-label="Bills" className="pillow grid size-[58px] shrink-0 place-items-center rounded-full active:scale-95">
            <BillsIcon className="size-[22px]" />
          </button>
          <button type="button" onClick={onOpenInsights} aria-label="Insights" className="pillow grid size-[58px] shrink-0 place-items-center rounded-full active:scale-95">
            <InsightsIcon className="size-[22px]" />
          </button>
          <button type="button" onClick={onGotMoney} className="pillow flex h-[58px] min-w-0 flex-[1.2] items-center justify-center gap-1.5 rounded-full text-[clamp(14px,4.2vw,17px)] font-medium whitespace-nowrap active:scale-[0.97]">
            Got money <ArrowDownIcon className="size-[18px] shrink-0" />
          </button>
          <button type="button" onClick={() => setOpen({ kind: 'full' })} className="pillow-go flex h-[58px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full text-[clamp(14px,4.2vw,17px)] font-semibold whitespace-nowrap active:scale-[0.97]">
            Spent <ArrowUpIcon className="size-[18px] shrink-0" />
          </button>
        </div>
      </nav>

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
