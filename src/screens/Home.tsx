import type { ReactNode } from 'react'
import type { Result } from '../data/db'
import { QuickSpend } from './Spending'
import { calculateBudget, LATE_INCOME_ASSUMED_DAYS, type BudgetResult } from '../lib/budget'
import type { ISODate } from '../lib/dates'
import { nextIncomeDate, toBudgetInput, type AppData } from '../lib/model'
import { formatMoney } from '../lib/money'
import { billDate, billReminders, dueText, shortDate, unsureBills } from '../lib/reminders'

interface HomeProps {
  data: AppData
  today: ISODate
  onResult: (r: Result<unknown>) => void
  onOpenLate: () => void
  onOpenBills: () => void
}

export function Home({ data, today, onResult, onOpenLate, onOpenBills }: HomeProps) {
  const budget = calculateBudget(toBudgetInput(data, today))
  const money = (minor: number) => formatMoney(minor, data.settings.currency)

  return (
    <div className="space-y-6">
      <Banners data={data} today={today} budget={budget} money={money} onOpenLate={onOpenLate} onOpenBills={onOpenBills} />
      <SafeToday budget={budget} money={money} />
      <QuickSpend data={data} today={today} onResult={onResult} />
      <LeftAfterBills budget={budget} money={money} unsureIds={new Set(unsureBills(data.bills).map((b) => b.id))} />
      {nextIncomeDate(data.incomes) && !budget.incomeLate && (
        <button
          type="button"
          onClick={onOpenLate}
          className="w-full rounded-3xl border border-slate-200 p-5 text-left dark:border-slate-800"
        >
          <span className="block font-semibold">What if my money is late?</span>
          <span className="mt-1 block text-slate-600 dark:text-slate-400">
            See how long your money lasts and which bills can wait.
          </span>
        </button>
      )}
    </div>
  )
}

type Money = (minor: number) => string

/** Keeps the big number on one line on a phone: smaller text for longer amounts. */
function bigNumberSize(text: string): string {
  if (text.length <= 8) return 'text-6xl'
  if (text.length <= 11) return 'text-5xl'
  return 'text-4xl'
}

function SafeToday({ budget, money }: { budget: BudgetResult; money: Money }) {
  const { safeToday, spentToday, leftToday, daysLeft, untilDate, needsPeriod } = budget
  return (
    <section aria-labelledby="safe-today" className="rounded-3xl bg-slate-100 p-6 dark:bg-slate-900">
      <h2 id="safe-today" className="text-base font-medium text-slate-600 dark:text-slate-400">
        Safe to spend today
      </h2>
      <p className={`mt-2 font-bold tracking-tight whitespace-nowrap tabular-nums ${bigNumberSize(money(safeToday))}`} data-testid="safe-today">
        {money(safeToday)}
      </p>
      {spentToday > 0 && (
        <p className="mt-3 text-lg tabular-nums">
          {leftToday >= 0 ? (
            <>
              <span className="font-semibold">{money(leftToday)}</span> left today ·{' '}
              <span className="text-slate-600 dark:text-slate-400">spent {money(spentToday)}</span>
            </>
          ) : (
            <>
              Spent {money(spentToday)} today, {money(-leftToday)} over.{' '}
              <span className="text-slate-600 dark:text-slate-400">
                That's okay: the next days adjust automatically.
              </span>
            </>
          )}
        </p>
      )}
      {!needsPeriod && untilDate && (
        <p className="mt-3 text-slate-600 dark:text-slate-400">
          {daysLeft === 1 ? 'For today' : `Per day for ${daysLeft} days`}, until {shortDate(untilDate)}
        </p>
      )}
    </section>
  )
}

function LeftAfterBills({ budget, money, unsureIds }: { budget: BudgetResult; money: Money; unsureIds: Set<string> }) {
  const { balance, leftAfterAllBills, timeline, untilDate } = budget
  return (
    <section aria-labelledby="after-bills" className="rounded-3xl border border-slate-200 p-6 dark:border-slate-800">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="after-bills" className="text-base font-medium text-slate-600 dark:text-slate-400">
          Left after all bills
        </h2>
        <span className="text-sm text-slate-500 tabular-nums">You have {money(balance)}</span>
      </div>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{money(leftAfterAllBills)}</p>

      {timeline.length > 0 ? (
        <ol className="mt-5 space-y-3">
          {timeline.map((t) => (
            <li
              key={`${t.billId}-${t.dueDate}`}
              className="flex items-center gap-3 border-t border-slate-200 pt-3 tabular-nums dark:border-slate-800"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{t.name}</p>
                <p className="text-sm text-slate-500">
                  {billDate(t.dueDate, unsureIds.has(t.billId))} · {money(t.amount)}
                  {unsureIds.has(t.billId) && ' · date not sure'}
                </p>
              </div>
              <p className="shrink-0 text-right">
                <span className="font-semibold">{money(t.leftAfter)}</span>
                <span className="block text-sm text-slate-500">left</span>
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-slate-600 dark:text-slate-400">
          {untilDate ? `No bills due before ${shortDate(untilDate)}.` : 'No bills to show yet.'}
        </p>
      )}
    </section>
  )
}

interface BannersProps {
  data: AppData
  today: ISODate
  budget: BudgetResult
  money: Money
  onOpenLate: () => void
  onOpenBills: () => void
}

function Banners({ data, today, budget, money, onOpenLate, onOpenBills }: BannersProps) {
  const banners: ReactNode[] = []
  const expectedOn = nextIncomeDate(data.incomes)

  if (budget.incomeLate && expectedOn) {
    banners.push(
      <Banner key="late" tone="warn" title="Your income is late">
        It was expected on {shortDate(expectedOn)}. Until it arrives, the numbers assume it comes in{' '}
        {LATE_INCOME_ASSUMED_DAYS} days.
        <button type="button" onClick={onOpenLate} className="mt-3 block w-full rounded-xl bg-amber-100 py-2.5 font-semibold dark:bg-amber-900/60">
          Plan for longer in Late Money Mode
        </button>
      </Banner>,
    )
  }

  if (budget.needsPeriod) {
    banners.push(
      <Banner key="period" tone="info" title="When is your next income?">
        Add your next income, or choose how many days your money should last. Until then, today's amount
        assumes it has to last only today.
      </Banner>,
    )
  }

  if (budget.shortfall > 0) {
    banners.push(
      <Banner key="short" tone="warn" title={`${money(budget.shortfall)} short for bills and savings`}>
        Your bills, buffer and savings goals add up to more than you have right now. Some options:
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Check which bills can wait until after your income arrives.</li>
          <li>Use some of the money set aside in savings goals or the buffer.</li>
          <li>Ask for help: family, your university's student support office or dorm office.</li>
        </ul>
      </Banner>,
    )
  } else if (budget.belowFoodMinimum) {
    banners.push(
      <Banner key="food" tone="warn" title="Today's amount is below your food money">
        You set {money(data.settings.foodMinimum)} a day for food, and today's safe amount is{' '}
        {money(budget.safeToday)}. Food comes first. Some options:
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Cut other spending for the next few days.</li>
          <li>Ask for help: family, your university's student support office or dorm office.</li>
          <li>Review your bills: some may be able to wait.</li>
        </ul>
      </Banner>,
    )
  }

  for (const { bill, daysUntil } of billReminders(data.bills, today)) {
    banners.push(
      <Banner key={`bill-${bill.id}`} tone={daysUntil < 0 ? 'warn' : 'info'}>
        <span className="font-semibold">{bill.name}</span> {money(bill.amount)} is {dueText(daysUntil)}.
      </Banner>,
    )
  }

  const unsure = unsureBills(data.bills)
  if (unsure.length > 0) {
    const names = unsure.map((b) => b.name)
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
    banners.push(
      <Banner key="unsure" tone="info" title={`When ${unsure.length === 1 ? 'is' : 'are'} ${list} due?`}>
        You weren't sure of the date, so {unsure.length === 1 ? "it's" : "they're"} counted as due around{' '}
        {shortDate(unsure[0].dueDate)} to keep the money aside. Set the real date when you find out.
        <button type="button" onClick={onOpenBills} className="mt-3 block w-full rounded-xl bg-sky-100 py-2.5 font-semibold dark:bg-sky-900/60">
          Set the date in Bills
        </button>
      </Banner>,
    )
  }

  if (banners.length === 0) return null
  return (
    <div className="space-y-3" role="status">
      {banners}
    </div>
  )
}

function Banner({ tone, title, children }: { tone: 'warn' | 'info'; title?: string; children: ReactNode }) {
  const style =
    tone === 'warn'
      ? 'bg-amber-50 text-amber-950 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900'
      : 'bg-sky-50 text-sky-950 ring-sky-200 dark:bg-sky-950/40 dark:text-sky-100 dark:ring-sky-900'
  return (
    <div className={`rounded-2xl p-4 ring-1 ${style}`}>
      {title && <p className="font-semibold">{title}</p>}
      <div className={title ? 'mt-1' : ''}>{children}</div>
    </div>
  )
}
