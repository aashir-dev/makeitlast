import { useState } from 'react'
import { deleteBill, payBill, saveBill, type Result } from '../data/db'
import { assumedDueDate, billFromDraft, draftFromBill, emptyDraft, type BillDraft, type BillErrors } from '../lib/billForm'
import { daysBetween, type ISODate } from '../lib/dates'
import { downloadFile } from '../lib/download'
import { billsToIcs } from '../lib/ics'
import { newId, nextDueAfterPaying, toBudgetInput, type AppData, type Bill } from '../lib/model'
import { formatMoney, formatNumber, parseMoney } from '../lib/money'
import { dueText, shortDate } from '../lib/reminders'
import { calculateBudget } from '../lib/budget'
import { Button, CheckField, DateField, MoneyField, NumberField, SelectField, TextField } from '../ui/fields'
import { Sheet } from '../ui/Sheet'
import { ScreenHeader } from '../ui/ScreenHeader'
import { BillIcon, CalendarDownIcon, CheckIcon, PlusIcon } from '../ui/icons'

type Open =
  | { kind: 'none' }
  | { kind: 'add' }
  | { kind: 'edit'; bill: Bill }
  | { kind: 'pay'; bill: Bill }
  | { kind: 'delete'; bill: Bill }

interface BillsProps {
  data: AppData
  today: ISODate
  onResult: (r: Result<unknown>) => void
  onBack: () => void
}

export function Bills({ data, today, onResult, onBack }: BillsProps) {
  const [open, setOpen] = useState<Open>({ kind: 'none' })
  const close = () => setOpen({ kind: 'none' })
  const currency = data.settings.currency
  const money = (minor: number) => formatMoney(minor, currency)

  // Used when the student doesn't know a bill's due date.
  const budget = calculateBudget(toBudgetInput(data, today))
  const assumed = assumedDueDate(today, budget.untilDate)
  const dueBeforeIncome = budget.timeline.reduce((sum, t) => sum + t.amount, 0)

  const unpaid = data.bills.filter((b) => !b.paid)
  const paid = data.bills.filter((b) => b.paid)

  const exportCalendar = () => {
    downloadFile('makeitlast-bills.ics', billsToIcs(unpaid, { money, now: new Date() }), 'text/calendar')
  }

  return (
    <div className="space-y-6">
      <ScreenHeader
        onBack={onBack}
        title="Bills"
        action={
          <Button onClick={() => setOpen({ kind: 'add' })} className="flex items-center gap-1.5 pl-4">
            <PlusIcon className="size-[18px]" />
            Add bill
          </Button>
        }
      />

      {unpaid.length === 0 ? (
        <p className="rounded-[28px] bg-raised p-6 text-muted">
          No bills yet. Add things you pay regularly, like dorm, metro pass, mobile or VPN, so they're
          set aside before your daily amount.
        </p>
      ) : (
        <>
        {budget.untilDate && (
          <section className="relative overflow-hidden rounded-[28px] bg-night px-5 py-5 text-milk">
            <div aria-hidden="true" className="night-glow pointer-events-none absolute -top-24 -right-56 h-64 w-[36rem]" />
            <p className="relative text-sm text-haze">Due before {shortDate(budget.untilDate)}</p>
            <p className="relative mt-1 text-[34px] leading-tight font-extrabold tracking-tight tabular-nums">{money(dueBeforeIncome)}</p>
            <p className="relative mt-1 text-sm text-dusk">Already set aside from your daily amount</p>
          </section>
        )}
        <ul className="card px-4 py-1">
          {unpaid.map((bill) => (
            <BillRow
              key={bill.id}
              bill={bill}
              today={today}
              money={money}
              onPay={() => setOpen({ kind: 'pay', bill })}
              onEdit={() => setOpen({ kind: 'edit', bill })}
            />
          ))}
        </ul>
        </>
      )}

      {unpaid.length > 0 && (
        <button type="button" onClick={exportCalendar} className="card flex w-full items-center gap-4 p-4 text-left active:scale-[0.99]">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-accent/15 text-link">
            <CalendarDownIcon />
          </span>
          <span className="min-w-0">
            <span className="block font-bold">Export bills to calendar</span>
            <span className="mt-0.5 block text-sm text-muted">
              Google or Apple Calendar will remind you. Export again after you change bills.
            </span>
          </span>
        </button>
      )}

      {paid.length > 0 && (
        <section>
          <h3 className="mb-3 font-bold text-muted">Paid one-time bills</h3>
          <ul className="space-y-2">
            {paid.map((bill) => (
              <li key={bill.id} className="flex items-center justify-between gap-3 rounded-2xl bg-raised px-4 py-3">
                <span className="min-w-0 truncate text-muted">
                  {bill.name} · {money(bill.amount)} · {shortDate(bill.dueDate)}
                </span>
                <Button variant="quiet" className="shrink-0 px-2 py-1 text-sm" onClick={() => setOpen({ kind: 'delete', bill })}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Sheet open={open.kind === 'add' || open.kind === 'edit'} title={open.kind === 'edit' ? 'Edit bill' : 'Add a bill'} onClose={close}>
        {(open.kind === 'add' || open.kind === 'edit') && (
          <BillForm
            key={open.kind === 'edit' ? open.bill.id : 'new'}
            initial={open.kind === 'edit' ? draftFromBill(open.bill) : emptyDraft(today)}
            currency={currency}
            assumedDate={open.kind === 'edit' && open.bill.dateUnsure ? open.bill.dueDate : assumed}
            onCancel={close}
            onDelete={open.kind === 'edit' ? () => setOpen({ kind: 'delete', bill: open.bill }) : undefined}
            onSave={async (d) => {
              const existing = open.kind === 'edit' ? open.bill : undefined
              const r = billFromDraft(d, existing?.id ?? newId(), existing, assumed)
              if (r.errors) return r.errors
              const saved = await saveBill(r.bill)
              onResult(saved)
              if (saved.ok) close()
            }}
          />
        )}
      </Sheet>

      <Sheet open={open.kind === 'pay'} title={open.kind === 'pay' ? `Pay ${open.bill.name}` : ''} onClose={close}>
        {open.kind === 'pay' && (
          <PayForm
            bill={open.bill}
            today={today}
            currency={currency}
            onCancel={close}
            onPay={async (paidAmount, nextAmount) => {
              const r = await payBill(open.bill.id, paidAmount, nextAmount, today)
              onResult(r)
              if (r.ok) close()
            }}
          />
        )}
      </Sheet>

      <Sheet open={open.kind === 'delete'} title="Delete this bill?" onClose={close}>
        {open.kind === 'delete' && (
          <>
            <p className="text-muted">
              <span className="font-semibold text-ink">{open.bill.name}</span> will be
              removed. Payments you already made stay in your spending history.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={close}>
                Keep it
              </Button>
              <Button
                onClick={async () => {
                  const r = await deleteBill(open.bill.id)
                  onResult(r)
                  if (r.ok) close()
                }}
              >
                Delete
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}

function BillRow({ bill, today, money, onPay, onEdit }: { bill: Bill; today: ISODate; money: (m: number) => string; onPay: () => void; onEdit: () => void }) {
  const days = daysBetween(today, bill.dueDate)
  const soon = days < 0 || (bill.remindDaysBefore !== null && days <= bill.remindDaysBefore)
  return (
    <li className="flex items-center gap-3 border-t border-line py-3.5 first:border-t-0">
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Edit ${bill.name}`}>
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-raised">
          <BillIcon name={bill.name} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-bold">{bill.name}</span>
            <span className="shrink-0 font-semibold tabular-nums">{money(bill.amount)}</span>
          </span>
          <span className="mt-0.5 block text-sm text-muted">
            {bill.dateUnsure ? (
              <>
                ~{shortDate(bill.dueDate)} ·{' '}
                <span className="rounded-full border border-dashed border-line-strong px-2 text-ink">date not sure</span>
              </>
            ) : (
              <>
                <span className={soon ? 'font-semibold text-warn-ink' : ''}>
                  {shortDate(bill.dueDate)} · {dueText(days)}
                </span>
              </>
            )}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={onPay}
        aria-label={`Mark ${bill.name} as paid`}
        className="grid size-11 shrink-0 place-items-center rounded-full border border-line-strong text-ink transition active:scale-90 active:bg-accent active:text-on-accent"
      >
        <CheckIcon />
      </button>
    </li>
  )
}

function BillForm({ initial, currency, assumedDate, onSave, onCancel, onDelete }: {
  initial: BillDraft
  currency: string
  assumedDate: ISODate
  onSave: (d: BillDraft) => Promise<BillErrors | void>
  onCancel: () => void
  onDelete?: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<BillErrors>({})
  const set = <K extends keyof BillDraft>(key: K) => (value: BillDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setErrors((await onSave(draft)) ?? {})
      }}
    >
      <TextField label="Name" value={draft.name} onChange={set('name')} error={errors.name} placeholder="Dorm, Metro pass, Mobile…" autoFocus={!initial.name} />
      <MoneyField label="Amount" value={draft.amount} onChange={set('amount')} currency={currency} error={errors.amount} hint="If it changes every month, enter the next amount. You can adjust it when you pay." />
      {!draft.dateUnsure && <DateField label="Next due date" value={draft.dueDate} onChange={set('dueDate')} error={errors.dueDate} />}
      <CheckField label="I'm not sure of the date" checked={draft.dateUnsure} onChange={set('dateUnsure')} />
      {draft.dateUnsure && (
        <p className="text-sm text-muted">
          We'll count it as due around <span className="font-semibold">{shortDate(assumedDate)}</span>, so the money is set
          aside before your next income. Set the real date when you find out.
        </p>
      )}
      <SelectField
        label="Repeats"
        value={draft.repeat}
        onChange={set('repeat')}
        options={[
          { value: 'monthly', label: 'Every month' },
          { value: 'everyNDays', label: 'Every few days' },
          { value: 'yearly', label: 'Every year' },
          { value: 'once', label: 'One time' },
        ]}
      />
      {draft.repeat === 'everyNDays' && <NumberField label="Every how many days?" value={draft.everyDays} onChange={set('everyDays')} error={errors.everyDays} />}
      <SelectField
        label="Remind me"
        value={draft.remind}
        onChange={set('remind')}
        options={[
          { value: '1', label: '1 day before' },
          { value: '3', label: '3 days before' },
          { value: '7', label: '7 days before' },
          { value: 'none', label: "Don't remind me" },
        ]}
      />
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Save</Button>
      </div>
      {onDelete && (
        <Button variant="quiet" className="w-full" onClick={onDelete}>
          Delete this bill
        </Button>
      )}
    </form>
  )
}

function PayForm({ bill, today, currency, onPay, onCancel }: { bill: Bill; today: ISODate; currency: string; onPay: (paid: number, next: number) => Promise<void>; onCancel: () => void }) {
  const initial = formatNumber(bill.amount).replace(/,/g, '')
  const [paidText, setPaidText] = useState(initial)
  const [nextText, setNextText] = useState<string | null>(null)
  const [error, setError] = useState<{ paid?: string; next?: string }>({})
  const nextDate = nextDueAfterPaying(bill, today)

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        const paid = parseMoney(paidText)
        // Next amount follows what was paid unless the student changed it.
        const next = nextText === null ? paid : parseMoney(nextText)
        const errs = {
          paid: paid === null ? 'Enter the amount you paid.' : undefined,
          next: nextDate && (next === null || next === 0) ? 'Enter the next amount.' : undefined,
        }
        setError(errs)
        if (errs.paid || errs.next) return
        await onPay(paid!, next ?? paid!)
      }}
    >
      <MoneyField label="Amount you paid" value={paidText} onChange={setPaidText} currency={currency} error={error.paid} hint="Change it if the price was different this time." autoFocus />
      {nextDate && (
        <MoneyField
          label={`Next payment, due ${shortDate(nextDate)}`}
          value={nextText ?? paidText}
          onChange={setNextText}
          currency={currency}
          error={error.next}
        />
      )}
      {!nextDate && <p className="text-muted">This is a one-time bill, so it will move to “Paid”.</p>}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Mark as paid</Button>
      </div>
    </form>
  )
}
