import { useState } from 'react'
import { addIncome, receiveIncome, type Result } from '../data/db'
import { calculateBudget } from '../lib/budget'
import type { ISODate } from '../lib/dates'
import { newId, toBudgetInput, type AppData, type Income, type IncomeSource } from '../lib/model'
import { formatMoney, parseMoney } from '../lib/money'
import { amountText, receivedToday, suggestedIncome } from '../lib/moneyForms'
import { shortDate } from '../lib/reminders'
import { CountingMoney } from '../ui/CountingMoney'
import { MoneyField } from '../ui/fields'
import { CheckIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { SlideToConfirm } from '../ui/SlideToConfirm'

/** Short names for the "where did it come from?" chips. */
const CHIPS: { value: IncomeSource; label: string }[] = [
  { value: 'stipend', label: 'Stipend' },
  { value: 'job', label: 'Job' },
  { value: 'parents', label: 'Family' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'gift', label: 'Gift' },
  { value: 'other', label: 'Other' },
]

/** How long the "Balance …" confirmation stays before the sheet closes. */
const DONE_MS = 1600

interface Props {
  open: boolean
  onClose: () => void
  data: AppData
  today: ISODate
  onResult: (r: Result<unknown>) => void
  /** Opened from "It arrived" on an expected income: fill it in. */
  receive?: Income | null
}

/**
 * The one place money is added: from Today's "Got money" button and from
 * "It arrived" on My money. Type the amount, pick where it came from, slide to add.
 */
export function GotMoneySheet({ open, onClose, data, today, onResult, receive }: Props) {
  return (
    <Sheet open={open} title="Got money" onClose={onClose}>
      {open && <GotMoneyForm key={receive?.id ?? 'new'} data={data} today={today} onResult={onResult} onDone={onClose} receive={receive ?? null} />}
    </Sheet>
  )
}

function GotMoneyForm({ data, today, onResult, onDone, receive }: { data: AppData; today: ISODate; onResult: (r: Result<unknown>) => void; onDone: () => void; receive: Income | null }) {
  const currency = data.settings.currency
  const money = (m: number) => formatMoney(m, currency)
  const suggestion = receive ? null : suggestedIncome(data.incomes, today)

  // `expected` is set when this money is an income the student was waiting for:
  // it is then marked received (not added a second time).
  const [expected, setExpected] = useState<Income | null>(receive)
  const [text, setText] = useState(receive ? amountText(receive.amount) : '')
  const [source, setSource] = useState<IncomeSource>(receive?.source ?? 'stipend')
  const [saving, setSaving] = useState(false)
  const [before, setBefore] = useState<number | null>(null)

  const amount = parseMoney(text)
  const valid = amount !== null && amount > 0
  const balance = calculateBudget(toBudgetInput(data, today)).balance

  const pickExpected = (income: Income) => {
    setExpected(income)
    setText(amountText(income.amount))
    setSource(income.source)
  }

  const confirm = async () => {
    if (amount === null || amount <= 0 || saving) return
    setSaving(true)
    const start = balance
    const r = expected ? await receiveIncome(expected.id, amount, today) : await addIncome(receivedToday(source, amount, newId(), today))
    onResult(r)
    if (!r.ok) return setSaving(false)
    setBefore(start)
    window.setTimeout(onDone, DONE_MS)
  }

  return (
    <div className="space-y-5">
      {suggestion && !expected && (
        <div className="flex items-center gap-3 rounded-[22px] bg-raised p-4">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{suggestion.name}</p>
            <p className="text-sm text-muted tabular-nums">
              {money(suggestion.amount)} expected {shortDate(suggestion.date)}
            </p>
          </div>
          <button type="button" onClick={() => pickExpected(suggestion)} className="pillow-go shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold">
            It came
          </button>
        </div>
      )}

      {expected && (
        <p className="rounded-[22px] bg-raised p-4 text-muted">
          <span className="font-semibold text-ink">{expected.name}</span>, expected {shortDate(expected.date)}. Change the amount if
          you got a different one.
          {expected.repeat.kind !== 'once' && ' The next one is added as expected.'}
        </p>
      )}

      <MoneyField label="How much?" value={text} onChange={setText} currency={currency} />

      {!expected && (
        <fieldset>
          <legend className="font-semibold">Where is it from?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {CHIPS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-pressed={source === c.value}
                onClick={() => setSource(c.value)}
                className={`h-10 rounded-full px-4 text-[15px] font-medium transition active:scale-95 ${source === c.value ? 'pillow-go' : 'bg-raised text-ink'}`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="pt-2">
        {before !== null ? (
          <p role="status" className="pillow-go flex h-[62px] items-center justify-center gap-2 rounded-full text-base font-semibold tabular-nums">
            <CheckIcon className="size-5" />
            Balance <CountingMoney value={balance} start={before} duration={0.9} format={money} />
          </p>
        ) : (
          <SlideToConfirm disabled={!valid || saving} label={amount !== null && amount > 0 ? `Slide to add ${money(amount)}` : 'Type the amount first'} onConfirm={confirm} />
        )}
      </div>
    </div>
  )
}
