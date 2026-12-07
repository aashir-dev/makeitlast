import { useRef, useState } from 'react'
import { ScreenHeader } from '../ui/ScreenHeader'
import { HeroCard } from '../ui/HeroCard'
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
      <ScreenHeader title="Late Money Mode" onBack={onBack}>
        Plan for your money arriving late, so you're ready if it happens.
      </ScreenHeader>

      {!plan ? (
        <p className="rounded-[28px] bg-raised p-6 text-muted">
          Add the income you're expecting on the Money tab first, then come back here.
        </p>
      ) : (
        <>
          <HeroCard label="Survival budget" amount={money(plan.survivalDaily)}>
            a day for {plan.days} days if it's {weeks} {weeks === 1 ? 'week' : 'weeks'} late, paying only must-pay bills
          </HeroCard>

          <section className="card p-4">
            <h3 id="late-weeks" className="px-1 font-semibold">
              What if it's late by…
            </h3>
            <div role="radiogroup" aria-labelledby="late-weeks" className="mt-3 flex gap-2 rounded-full bg-field p-1.5">
              {LATE_WEEKS.map((w, i) => (
                <button
                  key={w}
                  type="button"
                  role="radio"
                  aria-checked={step === i}
                  onClick={() => {
                    setStep(i)
                    setCopied('no')
                  }}
                  className={`h-11 flex-1 rounded-full text-[15px] font-medium transition active:scale-95 ${step === i ? 'pillow-go' : 'text-muted'}`}
                >
                  {w} {w === 1 ? 'week' : 'weeks'}
                </button>
              ))}
            </div>
            <p className="mt-3 px-1 text-sm text-muted">
              Expected {shortDate(plan.expectedOn)} → would arrive around{' '}
              <span className="font-semibold text-ink">{shortDate(plan.arrivesOn)}</span>. That's {plan.days} days to cover.
            </p>
          </section>

          <Survival plan={plan} money={money} />

          <BillGroups data={data} plan={plan} money={money} onResult={onResult} />

          <section className="space-y-3">
            <h3 className="text-xl font-bold">A note you can show</h3>
            <p className="text-muted">
              For your dorm office, coordinator or family. Add your name before sending.
            </p>
            <pre
              ref={noteRef}
              className="card p-5 font-sans text-[15px] leading-relaxed whitespace-pre-wrap select-text"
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
              <p role="status" className="text-sm text-muted">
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
    <section aria-label="What this means" className="card p-5">
      <ul className="space-y-2">
        {plan.canWaitTotal > 0 && (
          <li>
            If you pay the bills that can wait too: <span className="font-semibold tabular-nums">{money(plan.dailyIfAllPaid)}</span> a day.
          </li>
        )}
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
          <li className="text-muted">
            You also have {money(plan.inGoals)} in savings goals you could use in an emergency.
          </li>
        )}
      </ul>

      {belowFood && (
        <div className="mt-4 rounded-2xl bg-warn-bg p-4 text-warn-ink ring-1 ring-warn-line">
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
    return <p className="text-muted">No bills are due before {shortDate(plan.arrivesOn)}.</p>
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
    <div className="card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-semibold">{title}</h3>
        <span className="font-semibold tabular-nums">{money(total)}</span>
      </div>
      <p className="text-sm text-muted">{hint}</p>
      {items.length === 0 ? (
        <p className="mt-2 text-muted">Nothing here.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {items.map((b) => {
            const first = !seen.has(b.billId)
            seen.add(b.billId)
            return (
              <li key={`${b.billId}-${b.dueDate}`} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate">{b.name}</span>
                  <span className="text-sm text-muted tabular-nums">
                    {billDate(b.dueDate, unsureIds.has(b.billId))} · {money(b.amount)}
                  </span>
                </span>
                {first && (
                  <button type="button" onClick={() => onMove(b.billId)} className="pillow shrink-0 rounded-full px-3.5 py-2 text-sm font-medium active:scale-95" aria-label={`Move ${b.name} to ${action}`}>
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
