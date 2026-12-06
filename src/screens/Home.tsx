import { useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react'
import type { Result } from '../data/db'
import { QuickSpend } from './Spending'
import { calculateBudget, LATE_INCOME_ASSUMED_DAYS, type BudgetResult } from '../lib/budget'
import type { ISODate } from '../lib/dates'
import { nextIncomeDate, toBudgetInput, type AppData } from '../lib/model'
import { formatMoney, splitAmount } from '../lib/money'
import { billDate, billReminders, dueText, shortDate, unsureBills } from '../lib/reminders'
import { catMood, type CatMood, type MoodReason } from '../lib/mood'
import { CatBuddy } from '../ui/CatBuddy'
import { CountingMoney } from '../ui/CountingMoney'
import { BellIcon, BillIcon, ClockIcon, SettingsIcon } from '../ui/icons'

interface HomeProps {
  data: AppData
  today: ISODate
  onResult: (r: Result<unknown>) => void
  onOpenLate: () => void
  onOpenBills: () => void
  onOpenSettings: () => void
}

export function Home({ data, today, onResult, onOpenLate, onOpenBills, onOpenSettings }: HomeProps) {
  const budget = calculateBudget(toBudgetInput(data, today))
  const money = (minor: number) => formatMoney(minor, data.settings.currency)
  const mood = catMood(budget, data.settings.foodMinimum)

  return (
    <div className="space-y-5">
      <Hero budget={budget} mood={mood} money={money} onOpenLate={onOpenLate} onOpenSettings={onOpenSettings} />
      <Banners data={data} today={today} budget={budget} money={money} onOpenLate={onOpenLate} onOpenBills={onOpenBills} />
      <QuickSpend data={data} today={today} onResult={onResult} />
      <LeftAfterBills budget={budget} money={money} unsureIds={new Set(unsureBills(data.bills).map((b) => b.id))} />
      {nextIncomeDate(data.incomes) && !budget.incomeLate && (
        <button type="button" onClick={onOpenLate} className="card flex w-full items-center gap-4 p-5 text-left active:scale-[0.99]">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-accent/15 text-link">
            <ClockIcon />
          </span>
          <span>
            <span className="block font-bold">What if my money is late?</span>
            <span className="mt-0.5 block text-sm text-muted">See how long your money lasts and which bills can wait.</span>
          </span>
        </button>
      )}
    </div>
  )
}

type Money = (minor: number) => string

/** Keeps the big number on one line on a phone: smaller text for longer amounts. */
function bigNumberSize(text: string): string {
  if (text.length <= 9) return 'text-[68px]'
  if (text.length <= 12) return 'text-[52px]'
  return 'text-[40px]'
}

/** What the cat says, kind and short, for each reason behind its mood. */
function catLine(reason: MoodReason, budget: BudgetResult): string {
  const { untilDate, daysLeft, needsPeriod } = budget
  switch (reason) {
    case 'late':
      return "Your income is late. Let's plan for a longer wait together."
    case 'short':
      return "Bills don't quite fit right now. Let's look at the options below."
    case 'food':
      return 'Today is below your food money. Food comes first: see the options below.'
    case 'empty':
      return "Nothing safe to spend today. Let's see what can wait."
    case 'over':
      return "A bit over today. That's okay: the next days adjust on their own."
    case 'tight':
      return "Money's a little tight. Easy does it and we'll make it."
    case 'fine':
      if (needsPeriod || !untilDate) return "We're comfy today!"
      if (daysLeft === 1) return "We're comfy! Just today to go."
      return `We're comfy! Stick to this and we make it to ${shortDate(untilDate)}.`
  }
}

/** The lilac top: Settings and Late Money buttons, the cat buddy and today's safe amount. */
function Hero({ budget, mood, money, onOpenLate, onOpenSettings }: { budget: BudgetResult; mood: CatMood; money: Money; onOpenLate: () => void; onOpenSettings: () => void }) {
  const { safeToday, spentToday, leftToday, daysLeft, untilDate, needsPeriod } = budget
  const text = money(safeToday)
  const { main, decimals, rest } = splitAmount(text)
  const roundButton = 'grid size-11 place-items-center rounded-full border-2 border-night bg-white text-night shadow-[3px_3px_0_#1b1530] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'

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
              className="flex w-full items-center justify-between gap-3 rounded-b-[24px] bg-night/95 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 text-milk shadow-xl shadow-night/30 backdrop-blur-xl"
            >
              <span className="text-lg font-semibold tracking-tight tabular-nums">
                {main}
                {decimals && <span className="text-dusk">{decimals}</span>}
                {rest && <span className="ml-1 text-sm font-semibold text-haze">{rest.trim()}</span>}
                <span className="ml-2 text-sm font-medium text-haze">safe today</span>
              </span>
              {spentToday > 0 && (
                <span className="shrink-0 text-sm text-haze tabular-nums">
                  {leftToday >= 0 ? `${money(leftToday)} left` : `${money(-leftToday)} over`}
                </span>
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <section ref={ref} aria-labelledby="safe-today" className="-mx-5 -mt-5 rounded-b-[36px] bg-lilac px-5 pt-5 pb-7 text-night">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onOpenSettings} aria-label="Settings" className={roundButton}>
            <SettingsIcon />
          </button>
          <h1 className="text-lg font-semibold">MakeItLast</h1>
          <button type="button" onClick={onOpenLate} aria-label="Late Money Mode" className={roundButton}>
            <ClockIcon />
          </button>
        </div>

        <p aria-live="polite" className="mt-5 rounded-[24px_24px_24px_6px] border-2 border-night bg-white px-4 py-3 text-[17px] leading-snug font-medium shadow-[4px_4px_0_#1b1530]">
          {catLine(mood.reason, budget)}
        </p>
        <CatBuddy mood={mood.mood} bump={spentToday} className="mx-auto mt-1 block w-full max-w-[340px]" />

        <motion.div style={still ? undefined : { scale, opacity }} className="flex origin-top flex-col items-center text-center">
          <h2 id="safe-today" className="font-medium">
            Safe to spend today
          </h2>
          <p
            className={`mt-1 leading-none font-bold tracking-[-0.03em] whitespace-nowrap tabular-nums ${bigNumberSize(text)}`}
            data-testid="safe-today"
            aria-label={text}
          >
            {main}
            {decimals && <span className="text-night/50">{decimals}</span>}
            {rest && <span className="ml-1 align-[0.12em] text-[0.5em] font-semibold text-night/80">{rest.trim()}</span>}
          </p>
          {spentToday > 0 && (
            <p className="mt-3 text-lg tabular-nums">
              {leftToday >= 0 ? (
                <>
                  <span className="font-semibold">
                    <CountingMoney value={leftToday} format={money} />
                  </span>{' '}
                  left today <span className="text-night/70">· spent {money(spentToday)}</span>
                </>
              ) : (
                <>Spent {money(spentToday)} today, {money(-leftToday)} over.</>
              )}
            </p>
          )}
          {!needsPeriod && untilDate && (
            <p className="mt-4 rounded-full bg-night px-4 py-2 text-sm text-milk">
              {daysLeft === 1 ? 'For today' : `Per day · ${daysLeft} days until ${shortDate(untilDate)}`}
            </p>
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
