import { useRef, useState } from 'react'
import { saveBill, type Result } from '../data/db'
import type { BillOccurrence } from '../lib/budget'
import type { ISODate } from '../lib/dates'
import { LATE_WEEKS, latePlan, lateSummary, type LatePlan } from '../lib/lateMoney'
import type { AppData } from '../lib/model'
import { formatMoney } from '../lib/money'
import { billDate, shortDate } from '../lib/reminders'
import { Button } from '../ui/fields'

interface Props {
  data: AppData
  today: ISODate
  onResult: (r: Result<unknown>) => void
  onBack: () => void
}

export function LateMoney({ data, today, onResult, onBack }: Props) {
  const [step, setStep] = useState(0)
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')
  const noteRef = useRef<HTMLPreElement>(null)
  const weeks = LATE_WEEKS[step]
  const money = (m: number) => formatMoney(m, data.settings.currency)
  const plan = latePlan(data, today, weeks)
  const note = plan ? lateSummary(plan, data, money) : ''
  const canShare = typeof navigator.share === 'function'

  return (
    <div className="space-y-6">
      <div>
        <button type="button" onClick={onBack} className="mb-2 text-slate-500 underline-offset-4 hover:underline">
          ← Back
        </button>
        <h2 className="text-2xl font-semibold">Late Money Mode</h2>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Plan for your money arriving late, so you're ready if it happens.
        </p>
      </div>

      {!plan ? (
        <p className="rounded-3xl bg-slate-100 p-6 text-slate-600 dark:bg-slate-900 dark:text-slate-400">
          Add the income you're expecting on the Money tab first, then come back here.
        </p>
      ) : (
        <>
          <section className="rounded-3xl bg-slate-100 p-5 dark:bg-slate-900">
            <label htmlFor="late-weeks" className="font-medium">
              What if it's <span className="font-bold">{weeks} {weeks === 1 ? 'week' : 'weeks'}</span> late?
            </label>
            <input
              id="late-weeks"
              type="range"
              min={0}
              max={LATE_WEEKS.length - 1}
              step={1}
              value={step}
              onChange={(e) => {
                setStep(Number(e.target.value))
                setCopied('no')
              }}
              aria-valuetext={`${weeks} ${weeks === 1 ? 'week' : 'weeks'} late`}
              className="mt-4 h-11 w-full accent-slate-900 dark:accent-white"
            />
            <div className="flex justify-between text-sm text-slate-500" aria-hidden>
              {LATE_WEEKS.map((w) => (
                <span key={w}>{w} wk</span>
              ))}
            </div>
            <p className="mt-3 text-slate-600 dark:text-slate-400">
              Expected {shortDate(plan.expectedOn)} → would arrive around{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">{shortDate(plan.arrivesOn)}</span>. That's{' '}
              {plan.days} days to cover.
            </p>
          </section>

          <Survival plan={plan} money={money} />

          <BillGroups data={data} plan={plan} money={money} onResult={onResult} />

          <section className="space-y-3">
            <h3 className="text-xl font-semibold">A note you can show</h3>
            <p className="text-slate-600 dark:text-slate-400">
              For your dorm office, coordinator or family. Add your name before sending.
            </p>
            <pre
              ref={noteRef}
              className="rounded-3xl border border-slate-200 p-5 font-sans text-[15px] leading-relaxed whitespace-pre-wrap select-text dark:border-slate-800"
            >
              {note}
            </pre>
            <div className={canShare ? 'grid grid-cols-2 gap-3' : ''}>
              <Button
                variant="secondary"
                className="w-full"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(note)
                    setCopied('yes')
                  } catch {
                    // Clipboard blocked: select the text so the student can copy it by hand.
                    const range = document.createRange()
                    if (noteRef.current) range.selectNodeContents(noteRef.current)
                    window.getSelection()?.removeAllRanges()
                    window.getSelection()?.addRange(range)
                    setCopied('failed')
                  }
                }}
              >
                {copied === 'yes' ? 'Copied' : 'Copy the note'}
              </Button>
              {canShare && (
                <Button variant="secondary" className="w-full" onClick={() => navigator.share({ text: note }).catch(() => {})}>
                  Share…
                </Button>
              )}
            </div>
            {copied === 'failed' && (
              <p role="status" className="text-sm text-slate-600 dark:text-slate-400">
                Couldn't copy automatically. The note is selected: copy it with your device's Copy option.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function Survival({ plan, money }: { plan: LatePlan; money: (m: number) => string }) {
  const belowFood = plan.foodMinimum > 0 && plan.survivalDaily < plan.foodMinimum
  return (
    <section aria-labelledby="survival" className="rounded-3xl border border-slate-200 p-5 dark:border-slate-800">
      <h3 id="survival" className="text-base font-medium text-slate-600 dark:text-slate-400">
        Survival daily budget
      </h3>
      <p className="mt-1 text-5xl font-bold tracking-tight tabular-nums">{money(plan.survivalDaily)}</p>
      <p className="mt-2 text-slate-600 dark:text-slate-400">
        a day for {plan.days} days, after paying only the must-pay bills.
        {plan.canWaitTotal > 0 && <> If you pay the others too: {money(plan.dailyIfAllPaid)} a day.</>}
      </p>

      <ul className="mt-4 space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <li>
          {plan.runsOutOn ? (
            <>
              At your usual daily amount, money runs out around <span className="font-semibold">{shortDate(plan.runsOutOn)}</span>.
            </>
          ) : (
            <>At your usual daily amount, your money lasts until it arrives.</>
          )}
        </li>
        {plan.inGoals > 0 && (
          <li className="text-slate-600 dark:text-slate-400">
            You also have {money(plan.inGoals)} in savings goals you could use in an emergency.
          </li>
        )}
      </ul>

      {belowFood && (
        <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900">
          <p className="font-semibold">Not enough for your food money</p>
          <p className="mt-1">
            You'd need about {money(plan.foodGap)} more to have {money(plan.foodMinimum)} a day for food. Food comes first:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Ask the dorm office or bill providers for a short delay. The note below helps.</li>
            <li>Ask family, friends or your university's student support office for help.</li>
            <li>Pause the "can wait" bills below.</li>
          </ul>
        </div>
      )}
    </section>
  )
}

function BillGroups({ data, plan, money, onResult }: { data: AppData; plan: LatePlan; money: (m: number) => string; onResult: (r: Result<unknown>) => void }) {
  const move = async (billId: string, essential: boolean) => {
    const bill = data.bills.find((b) => b.id === billId)
    if (bill) onResult(await saveBill({ ...bill, essential }))
  }
  if (plan.mustPay.length + plan.canWait.length === 0) {
    return <p className="text-slate-600 dark:text-slate-400">No bills are due before {shortDate(plan.arrivesOn)}.</p>
  }
  const unsureIds = new Set(data.bills.filter((b) => b.dateUnsure).map((b) => b.id))
  return (
    <section className="space-y-5">
      <Group title="Must pay" total={plan.mustPayTotal} hint="A roof, health and staying reachable." items={plan.mustPay} unsureIds={unsureIds} money={money} action="Can wait" onMove={(id) => move(id, false)} />
      <Group title="Can wait or cut" total={plan.canWaitTotal} hint="Pause, delay or ask to pay later." items={plan.canWait} unsureIds={unsureIds} money={money} action="Must pay" onMove={(id) => move(id, true)} />
    </section>
  )
}

function Group({ title, total, hint, items, unsureIds, money, action, onMove }: {
  title: string
  total: number
  hint: string
  items: BillOccurrence[]
  unsureIds: Set<string>
  money: (m: number) => string
  action: string
  onMove: (billId: string) => void
}) {
  // A repeating bill may appear more than once; offer to move it only on its first row.
  const seen = new Set<string>()
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-semibold">{title}</h3>
        <span className="font-semibold tabular-nums">{money(total)}</span>
      </div>
      <p className="text-sm text-slate-500">{hint}</p>
      {items.length === 0 ? (
        <p className="mt-2 text-slate-500">Nothing here.</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
          {items.map((b) => {
            const first = !seen.has(b.billId)
            seen.add(b.billId)
            return (
              <li key={`${b.billId}-${b.dueDate}`} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate">{b.name}</span>
                  <span className="text-sm text-slate-500 tabular-nums">
                    {billDate(b.dueDate, unsureIds.has(b.billId))} · {money(b.amount)}
                  </span>
                </span>
                {first && (
                  <button type="button" onClick={() => onMove(b.billId)} className="shrink-0 rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium dark:bg-slate-800" aria-label={`Move ${b.name} to ${action}`}>
                    → {action}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
