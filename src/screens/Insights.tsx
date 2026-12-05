import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  categoryTotals,
  compareWithPrevious,
  daysWithinSafe,
  periods as getPeriods,
  type Period,
  type PeriodKind,
} from '../lib/analytics'
import { addDays, type ISODate } from '../lib/dates'
import type { AppData, ExpenseCategory } from '../lib/model'
import { formatMoney } from '../lib/money'
import { CategoryIcon, CheckIcon } from '../ui/icons'
import { ScreenHeader } from '../ui/ScreenHeader'

const SHORT_CATEGORY: Record<ExpenseCategory, string> = {
  food: 'Food',
  groceries: 'Groceries',
  transport: 'Transport',
  medicine: 'Medicine',
  bills: 'Bills',
  other: 'Other',
}

/** The current period, unless it has only just started; then the one before. */
function defaultIndex(list: Period[], kind: PeriodKind): number {
  const last = list.length - 1
  return list[last].days >= (kind === 'month' ? 7 : 2) || last === 0 ? last : last - 1
}

export function Insights({ data, today }: { data: AppData; today: ISODate }) {
  const [kind, setKind] = useState<PeriodKind>('month')
  const list = getPeriods(kind, data.expenses, today)
  const [picked, setPicked] = useState<number | null>(null)
  const index = picked ?? defaultIndex(list, kind)
  const p = list[index]
  const money = (m: number) => formatMoney(m, data.settings.currency)
  const hasSpending = data.expenses.some((e) => !e.billId)

  const switchKind = (k: PeriodKind) => {
    setKind(k)
    setPicked(null)
  }

  return (
    <div className="space-y-4">
      <ScreenHeader title="Insights" action={<span className="text-sm text-muted">Last 6 {kind === 'month' ? 'months' : 'weeks'}</span>} />

      <Chart list={list} index={index} kind={kind} money={money} onPick={setPicked} onKind={switchKind} />

      {!hasSpending ? (
        <p className="card p-5 text-muted">
          Your months will appear here as you log spending. Tap the quick buttons on Today when you spend something.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Saved data={data} p={p} kind={kind} money={money} />
            <WithinSafe data={data} p={p} />
          </div>
          <Categories data={data} p={p} money={money} />
          <BillsVsEveryday p={p} money={money} />
        </>
      )}
    </div>
  )
}

function Chart({ list, index, kind, money, onPick, onKind }: {
  list: Period[]
  index: number
  kind: PeriodKind
  money: (m: number) => string
  onPick: (i: number) => void
  onKind: (k: PeriodKind) => void
}) {
  const p = list[index]
  const max = Math.max(1, ...list.map((x) => x.spent))
  const center = ((index + 0.5) / list.length) * 100
  const still = useReducedMotion()
  return (
    <section aria-label="Spending chart" className="relative overflow-hidden rounded-[28px] bg-night px-4 pt-5 pb-4 text-white">
      <div aria-hidden="true" className="wine-glow pointer-events-none absolute -top-28 -left-40 h-72 w-[36rem]" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 px-1">
          <p className="text-sm text-zinc-300">
            Spent {kind === 'month' ? 'in' : ''} {p.long}
            {p.current && ' so far'}
          </p>
          <p className="mt-1 text-[32px] leading-tight font-extrabold tracking-tight tabular-nums" aria-live="polite">
            {money(p.spent)}
          </p>
        </div>
        <div role="group" aria-label="Period" className="flex shrink-0 rounded-full bg-white/[0.08] p-1">
          {(['month', 'week'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => onKind(k)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${kind === k ? 'bg-accent text-white' : 'text-zinc-300'}`}
            >
              {k === 'month' ? 'Monthly' : 'Weekly'}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-3 h-56">
        <div
          className="absolute top-0 z-10 w-[148px] rounded-2xl border border-white/10 bg-zinc-800/95 px-3 py-2.5 shadow-xl shadow-black/40 transition-[left] duration-300"
          style={{ left: `clamp(0px, calc(${center}% - 74px), calc(100% - 148px))` }}
        >
          <p className="text-[13px] font-bold">{p.long}</p>
          <p className="mt-1 flex justify-between text-xs text-zinc-300">
            <span>Per day</span>
            <span className="font-semibold text-white tabular-nums">{money(p.perDay)}</span>
          </p>
          <p className="mt-0.5 flex justify-between text-xs text-zinc-300">
            <span>Most on</span>
            <span className="font-semibold text-white">{p.topCategory ? SHORT_CATEGORY[p.topCategory] : '—'}</span>
          </p>
        </div>
        {/* Keyed on the period kind, so the bars grow again when switching Monthly/Weekly. */}
        <div key={kind} className="absolute inset-x-0 bottom-0 grid h-[132px] items-stretch gap-2.5 border-b border-white/10" style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>
          {list.map((x, i) => {
            const selected = i === index
            return (
              <button
                key={x.start}
                type="button"
                onClick={() => onPick(i)}
                aria-pressed={selected}
                aria-label={`${x.long}: ${money(x.spent)}`}
                className="flex h-full items-end"
              >
                <motion.span
                  initial={still ? false : { height: 0 }}
                  animate={{ height: Math.max(6, Math.round((x.spent / max) * 118)) }}
                  transition={{ type: 'spring', stiffness: 260, damping: 26, delay: still ? 0 : i * 0.045 }}
                  className={`relative block w-full rounded-t-[14px] rounded-b-md transition-[box-shadow] duration-300 ${
                    selected ? 'bg-linear-to-b from-[#ff4d50] to-accent-deep shadow-[0_0_32px_rgba(229,56,59,0.55)]' : 'bg-linear-to-b from-zinc-700 to-zinc-800'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="bar-check"
                      transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                      aria-hidden="true"
                      className="absolute -top-3 left-1/2 grid size-6 -translate-x-1/2 place-items-center rounded-full bg-white text-accent shadow-[0_0_0_4px_rgba(229,56,59,0.35)]">
                      <CheckIcon className="size-3.5" />
                    </motion.span>
                  )}
                </motion.span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="relative mt-2 grid gap-2.5" style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>
        {list.map((x, i) => (
          <span key={x.start} className={`text-center text-[11px] font-bold tracking-wide ${i === index ? 'text-[#ff6b6e]' : 'text-zinc-400'}`}>
            {x.short}
          </span>
        ))}
      </div>
    </section>
  )
}

function Saved({ data, p, kind, money }: { data: AppData; p: Period; kind: PeriodKind; money: (m: number) => string }) {
  const c = compareWithPrevious(data.expenses, p, kind)
  const pct = c.previous > 0 ? Math.round((Math.abs(c.saved) / c.previous) * 100) : null
  const vs = c.sameDays ? `the same days of ${c.previousLabel}` : c.previousLabel
  return (
    <section className="card p-4">
      <h3 className="text-[13px] text-muted">Saved vs {c.previousLabel}</h3>
      {c.previous === 0 && c.current === 0 ? (
        <p className="mt-2 text-sm text-muted">Nothing to compare yet.</p>
      ) : (
        <>
          <p className={`mt-1.5 text-2xl font-extrabold tracking-tight tabular-nums ${c.saved >= 0 ? 'text-good' : ''}`}>
            {c.saved >= 0 ? `+${money(c.saved)}` : money(-c.saved)}
          </p>
          <p className="mt-1 text-xs leading-snug text-muted">
            {c.saved >= 0 ? `Spent ${pct ?? 100}% less than ${vs}` : `More than ${vs}${pct !== null ? ` (+${pct}%)` : ''}`}
          </p>
        </>
      )}
    </section>
  )
}

function WithinSafe({ data, p }: { data: AppData; p: Period }) {
  const { within, counted } = daysWithinSafe(data.days ?? [], data.expenses, p)
  const r = 23
  const length = 2 * Math.PI * r
  const share = counted > 0 ? within / counted : 0
  return (
    <section className="card flex items-center gap-3 p-4">
      <svg viewBox="0 0 56 56" className="size-14 shrink-0" role="img" aria-label={`${within} of ${counted} days within your safe amount`}>
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="7" className="stroke-raised" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          className="stroke-accent transition-[stroke-dasharray] duration-500"
          strokeDasharray={`${share * length} ${length}`}
          transform="rotate(-90 28 28)"
        />
      </svg>
      <div className="min-w-0">
        {counted > 0 ? (
          <p className="text-xl font-extrabold tabular-nums">
            {within}
            <span className="text-sm text-muted">/{counted}</span>
          </p>
        ) : (
          <p className="text-sm font-bold">Counting</p>
        )}
        <p className="text-xs leading-snug text-muted">{counted > 0 ? 'days within your safe amount' : 'starts from your first full day'}</p>
      </div>
    </section>
  )
}

function Categories({ data, p, money }: { data: AppData; p: Period; money: (m: number) => string }) {
  const last = p.current ? addDays(p.start, p.days - 1) : p.end
  const cats = categoryTotals(data.expenses, p.start, last)
  const top = cats[0]?.amount ?? 1
  return (
    <section className="card px-5 pt-5 pb-3">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="font-bold">By category</h3>
        <span className="text-sm text-muted">{p.long}</span>
      </div>
      {cats.length === 0 ? (
        <p className="pb-2 text-muted">No spending logged {p.current ? 'yet' : 'then'}.</p>
      ) : (
        <ul>
          {cats.map((c, i) => (
            <li key={c.category} className="flex items-center gap-3 py-2">
              <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center rounded-full ${i === 0 ? 'bg-accent text-white' : 'bg-raised'}`}>
                <CategoryIcon category={c.category} className="size-[17px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex justify-between gap-3 text-sm">
                  <span className="font-semibold">{SHORT_CATEGORY[c.category]}</span>
                  <span className="text-muted tabular-nums">{money(c.amount)}</span>
                </p>
                <div className="mt-1.5 h-2 rounded-full bg-raised">
                  <div className={`h-2 rounded-full transition-[width] duration-500 ${i === 0 ? 'bg-accent' : 'bg-zinc-400 dark:bg-zinc-600'}`} style={{ width: `${Math.max(3, Math.round((c.amount / top) * 100))}%` }} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function BillsVsEveryday({ p, money }: { p: Period; money: (m: number) => string }) {
  const total = p.bills + p.spent
  if (total === 0) return null
  const billsPct = Math.round((p.bills / total) * 100)
  return (
    <section className="card p-5">
      <h3 className="font-bold">Bills vs everyday</h3>
      <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-raised" aria-hidden="true">
        <div className="bg-zinc-400 dark:bg-zinc-600" style={{ width: `${billsPct}%` }} />
        <div className="flex-1 bg-accent" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <p>
          <span className="mr-1.5 inline-block size-2.5 rounded-full bg-zinc-400 dark:bg-zinc-600" aria-hidden="true" />
          Bills <span className="block font-bold tabular-nums">{money(p.bills)}</span>
        </p>
        <p>
          <span className="mr-1.5 inline-block size-2.5 rounded-full bg-accent" aria-hidden="true" />
          Everyday <span className="block font-bold tabular-nums">{money(p.spent)}</span>
        </p>
      </div>
    </section>
  )
}
