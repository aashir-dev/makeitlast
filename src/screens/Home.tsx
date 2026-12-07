import { useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react'
import type { Result } from '../data/db'
import { QuickSpend } from './Spending'
import { calculateBudget, LATE_INCOME_ASSUMED_DAYS, type BudgetResult } from '../lib/budget'
import type { ISODate } from '../lib/dates'
import { nextIncomeDate, toBudgetInput, type AppData } from '../lib/model'
import { formatMoney, splitAmount } from '../lib/money'
import { billDate, billReminders, dueText, shortDate, unsureBills } from '../lib/reminders'
import { GotMoneySheet } from './GotMoney'
import { CountingMoney } from '../ui/CountingMoney'
import { BellIcon, BillIcon, ClockIcon, MoneyIcon, SettingsIcon } from '../ui/icons'

type Screen = 'bills' | 'insights' | 'money' | 'settings' | 'late'

interface HomeProps {
  data: AppData
  today: ISODate
  onResult: (r: Result<unknown>) => void
  /** Opens another screen; each has a Back button to Today. */
  go: (screen: Screen) => void
}

export function Home({ data, today, onResult, go }: HomeProps) {
  const budget = calculateBudget(toBudgetInput(data, today))
  const money = (minor: number) => formatMoney(minor, data.settings.currency)
  const [gotMoney, setGotMoney] = useState(false)

  return (
    <div className="space-y-5">
      <Hero budget={budget} money={money} today={today} onOpenSettings={() => go('settings')} onOpenMoney={() => go('money')} />
      <QuickSpend
        data={data}
        today={today}
        onResult={onResult}
        onOpenBills={() => go('bills')}
        onOpenInsights={() => go('insights')}
        onGotMoney={() => setGotMoney(true)}
      >
        <Banners data={data} today={today} budget={budget} money={money} onOpenLate={() => go('late')} onOpenBills={() => go('bills')} />
        <LeftAfterBills budget={budget} money={money} unsureIds={new Set(unsureBills(data.bills).map((b) => b.id))} />
        {nextIncomeDate(data.incomes) && !budget.incomeLate && (
          <button type="button" onClick={() => go('late')} className="card flex w-full items-center gap-4 p-4 text-left active:scale-[0.99]">
            <span aria-hidden="true" className="pillow grid size-11 shrink-0 place-items-center rounded-full">
              <ClockIcon />
            </span>
            <span>
              <span className="block font-semibold">What if my money is late?</span>
              <span className="mt-0.5 block text-sm text-muted">See how long it lasts and which bills can wait.</span>
            </span>
          </button>
        )}
      </QuickSpend>
      <GotMoneySheet open={gotMoney} onClose={() => setGotMoney(false)} data={data} today={today} onResult={onResult} />
    </div>
  )
}

type Money = (minor: number) => string

/** Keeps the big number on one line on a phone: smaller text for longer amounts. */
function bigNumberSize(text: string): string {
  if (text.length <= 9) return 'text-[64px]'
  if (text.length <= 12) return 'text-[50px]'
  return 'text-[40px]'
}

/** "Tue, 8 Dec" */
function heroDate(today: ISODate): string {
  return new Date(`${today}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** The green hero: Settings and My money buttons, today's date and the safe amount. */
function Hero({ budget, money, today, onOpenSettings, onOpenMoney }: { budget: BudgetResult; money: Money; today: ISODate; onOpenSettings: () => void; onOpenMoney: () => void }) {
  const { safeToday, spentToday, leftToday, daysLeft, untilDate, needsPeriod } = budget
  const text = money(safeToday)
  const { main, decimals, rest } = splitAmount(text)
  const chip = 'grid size-11 place-items-center rounded-full bg-white/15 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] active:scale-95'

  // As Today scrolls, the big number shrinks and fades; once the card is gone a slim bar keeps it in view.
  const ref = useRef<HTMLElement>(null)
  const [compact, setCompact] = useState(false)
  const { scrollY } = useScroll()
  useMotionValueEvent(scrollY, 'change', (y) => setCompact(y > (ref.current?.offsetHeight ?? 320) - 40))
  const still = useReducedMotion()
  const scale = useTransform(scrollY, [0, 240], [1, 0.86])
  const opacity = useTransform(scrollY, [0, 240], [1, 0.35])

  return (
    <>
      <AnimatePresence>
        {compact && (
          <motion.div
            initial={{ y: '-100%' }}
            animate={{ y: 0 }}
            exit={{ y: '-100%' }}
            transition={{ type: 'spring', stiffness: 520, damping: 42 }}
            className="fixed inset-x-0 top-0 z-30 mx-auto max-w-md px-3"
          >
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' })}
              className="hero flex w-full items-center justify-between gap-3 rounded-t-none rounded-b-[24px] px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3"
            >
              <span className="text-lg font-semibold tracking-tight tabular-nums">
                {main}
                {decimals && <span className="text-white/60">{decimals}</span>}
                {rest && <span className="ml-1 text-sm">{rest.trim()}</span>}
                <span className="ml-2 text-sm font-medium text-white/85">safe today</span>
              </span>
              {spentToday > 0 && (
                <span className="shrink-0 text-sm text-white/85 tabular-nums">
                  {leftToday >= 0 ? `${money(leftToday)} left` : `${money(-leftToday)} over`}
                </span>
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <section ref={ref} aria-labelledby="safe-today" className="hero px-4 pt-4 pb-[72px]">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onOpenSettings} aria-label="Settings" className={chip}>
            <SettingsIcon className="size-[19px]" />
          </button>
          <p className="text-sm font-medium text-white/90">{heroDate(today)}</p>
          <button type="button" onClick={onOpenMoney} aria-label="My money" className={chip}>
            <MoneyIcon className="size-[19px]" />
          </button>
        </div>

        <motion.div style={still ? undefined : { scale, opacity }} className="mt-4 flex origin-top flex-col items-center text-center">
          <h1 id="safe-today" className="rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-[0.08em] uppercase shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]">
            Safe to spend today
          </h1>
          <p
            className={`mt-3 leading-none font-semibold tracking-[-0.035em] whitespace-nowrap tabular-nums ${bigNumberSize(text)}`}
            data-testid="safe-today"
            aria-label={text}
          >
            {main}
            {decimals && <span className="text-white/55">{decimals}</span>}
            {rest && <span className="ml-1.5 align-[0.12em] text-[0.5em] font-medium text-white/85">{rest.trim()}</span>}
          </p>
          {spentToday > 0 && (
            <p className="mt-3 text-base text-white/90 tabular-nums">
              {leftToday >= 0 ? (
                <>
                  <span className="font-semibold text-white">
                    <CountingMoney value={leftToday} format={money} />
                  </span>{' '}
                  left today · spent {money(spentToday)}
                </>
              ) : (
                <>Spent {money(spentToday)} today, {money(-leftToday)} over.</>
              )}
            </p>
          )}
          {!needsPeriod && untilDate && (
            <p className="mt-2 text-sm text-white/85">{daysLeft === 1 ? 'For today' : `a day · ${daysLeft} days until ${shortDate(untilDate)}`}</p>
          )}
        </motion.div>
      </section>
    </>
  )
}

function LeftAfterBills({ budget, money, unsureIds }: { budget: BudgetResult; money: Money; unsureIds: Set<string> }) {
  const { balance, leftAfterAllBills, timeline, untilDate } = budget
  return (
    <section aria-labelledby="after-bills" className="card px-5 pt-5 pb-2">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="after-bills" className="font-bold">
          Left after all bills
        </h2>
        <span className="text-sm text-muted tabular-nums">You have {money(balance)}</span>
      </div>
      <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums">
        <CountingMoney value={leftAfterAllBills} format={money} />
      </p>

      {timeline.length > 0 ? (
        <ol className="mt-3">
          {timeline.map((t) => (
            <li
              key={`${t.billId}-${t.dueDate}`}
              className="flex items-center gap-3 border-t border-line py-3 tabular-nums"
            >
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-raised">
                <BillIcon name={t.name} className="size-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{t.name}</p>
                <p className="text-sm text-muted">
                  {billDate(t.dueDate, unsureIds.has(t.billId))} · {money(t.amount)}
                  {unsureIds.has(t.billId) && ' · date not sure'}
                </p>
              </div>
              <p className="shrink-0 text-right">
                <span className="font-bold">{money(t.leftAfter)}</span>
                <span className="block text-sm text-muted">left</span>
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 mb-3 text-muted">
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
        <button type="button" onClick={onOpenLate} className="mt-3 block w-full rounded-full bg-warn-chip py-2.5 font-bold">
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
      <Banner key={`bill-${bill.id}`} tone="warn" icon={<BellIcon className="size-[18px]" />}>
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
        <button type="button" onClick={onOpenBills} className="mt-3 block w-full rounded-full bg-accent py-2.5 font-bold text-on-accent">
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

/** Warnings are amber (never red); information uses a plain card. */
function Banner({ tone, title, icon, children }: { tone: 'warn' | 'info'; title?: string; icon?: ReactNode; children: ReactNode }) {
  const style = tone === 'warn' ? 'bg-warn-bg text-warn-ink ring-warn-line' : 'bg-card text-ink ring-line shadow-[var(--card-shadow)]'
  return (
    <div className={`flex gap-3 rounded-[22px] p-4 ring-1 ${style}`}>
      {icon && (
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-warn-chip">
          {icon}
        </span>
      )}
      <div className={`min-w-0 flex-1 ${icon && !title ? 'self-center' : ''}`}>
        {title && <p className="font-bold">{title}</p>}
        <div className={title ? 'mt-1' : ''}>{children}</div>
      </div>
    </div>
  )
}
