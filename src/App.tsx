import { useEffect, useState } from 'react'
import { motion, MotionConfig } from 'motion/react'
import { importData, saveDayRecord, type Result } from './data/db'
import { demoData } from './data/demo'
import { useAppData, useToday } from './data/useAppData'
import { calculateBudget } from './lib/budget'
import { toBudgetInput, type AppData } from './lib/model'
import { Bills } from './screens/Bills'
import { Home } from './screens/Home'
import { Insights } from './screens/Insights'
import { LateMoney } from './screens/LateMoney'
import { MyMoney } from './screens/MyMoney'
import { Settings } from './screens/Settings'
import { Setup } from './screens/Setup'
import { BillsIcon, InsightsIcon, MoneyIcon, TodayIcon } from './ui/icons'

type Tab = 'home' | 'bills' | 'insights' | 'money' | 'settings' | 'late'
const TABS: { id: Tab; label: string; Icon: typeof TodayIcon }[] = [
  { id: 'home', label: 'Today', Icon: TodayIcon },
  { id: 'bills', label: 'Bills', Icon: BillsIcon },
  { id: 'insights', label: 'Insights', Icon: InsightsIcon },
  { id: 'money', label: 'Money', Icon: MoneyIcon },
]
/** Settings and Late Money are opened from the buttons at the top of Today. */
const ROUTES: Tab[] = [...TABS.map((t) => t.id), 'settings', 'late']
/** Left-to-right order, so a new screen slides in from the side of the tab that was tapped. */
const ORDER: Tab[] = ['settings', ...TABS.map((t) => t.id), 'late']

/** The current tab lives in the URL hash (#bills), so back/forward and reload work. */
function useTab(): [Tab, (t: Tab) => void, number] {
  const read = (): Tab => ROUTES.find((id) => `#${id}` === window.location.hash) ?? 'home'
  const [{ tab, dir }, setState] = useState(() => ({ tab: read(), dir: 0 }))
  useEffect(() => {
    const onHash = () =>
      setState((prev) => {
        const next = read()
        return { tab: next, dir: Math.sign(ORDER.indexOf(next) - ORDER.indexOf(prev.tab)) }
      })
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const go = (t: Tab) => {
    window.location.hash = t === 'home' ? '' : t
    window.scrollTo(0, 0)
  }
  return [tab, go, dir]
}

function App() {
  const today = useToday()
  const result = useAppData(today)
  const [tab, go, dir] = useTab()
  const [error, setError] = useState<string | null>(null)

  const onResult = (r: Result<unknown>) => setError(r.ok ? null : r.error)
  const run = async (action: () => Promise<Result<unknown>>) => onResult(await action())

  const ready = result?.ok && !isEmpty(result.value)

  // Remember today's safe amount, so Insights can show the days spending stayed within it.
  const data = result?.ok ? result.value : null
  const safeToday = data && ready ? calculateBudget(toBudgetInput(data, today)).safeToday : null
  const recorded = data?.days?.find((d) => d.date === today)?.safe
  useEffect(() => {
    if (safeToday !== null && recorded !== safeToday) void saveDayRecord({ date: today, safe: safeToday })
  }, [today, safeToday, recorded])

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh overflow-x-clip bg-page text-ink">
        <main className="mx-auto max-w-md px-5 pt-5 pb-36">
          {result === undefined && (
            <header className="mb-6 flex h-11 items-center">
              <h1 className="text-lg font-bold">MakeItLast</h1>
            </header>
          )}

          {error && (
            <p role="alert" className="mb-4 rounded-2xl bg-warn-bg p-4 text-warn-ink ring-1 ring-warn-line">
              {error}
            </p>
          )}

          {result === undefined ? (
            <p className="text-muted">Loading…</p>
          ) : !result.ok ? (
            <p role="alert" className="rounded-2xl bg-warn-bg p-4 text-warn-ink">
              {result.error} If you're in private browsing, try a normal window.
            </p>
          ) : !ready ? (
            <Setup today={today} onResult={onResult} onDemo={() => run(() => importData(JSON.stringify(demoData(today, { history: true }))))} />
          ) : (
            // The new screen slides in from the side of the tab that was tapped.
            <motion.div
              key={tab}
              initial={{ opacity: 0, x: dir * 28 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 38, mass: 0.8 }}
            >
              {tab === 'bills' ? (
                <Bills data={result.value} today={today} onResult={onResult} />
              ) : tab === 'late' ? (
                <LateMoney data={result.value} today={today} onResult={onResult} onBack={() => go('home')} />
              ) : tab === 'settings' ? (
                <Settings data={result.value} today={today} onResult={onResult} onBack={() => go('home')} />
              ) : tab === 'insights' ? (
                <Insights data={result.value} today={today} />
              ) : tab === 'money' ? (
                <MyMoney data={result.value} today={today} onResult={onResult} />
              ) : (
                <Home data={result.value} today={today} onResult={onResult} onOpenLate={() => go('late')} onOpenBills={() => go('bills')} onOpenSettings={() => go('settings')} />
              )}
            </motion.div>
          )}
        </main>

        {ready && <TabBar tab={tab} go={go} />}
      </div>
    </MotionConfig>
  )
}

/** Floating pill at the bottom; the current tab is a crimson pill with its label. */
function TabBar({ tab, go }: { tab: Tab; go: (t: Tab) => void }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 bg-linear-to-t from-page from-55% to-transparent px-6 pt-10 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <ul className="mx-auto flex h-16 max-w-sm gap-1 rounded-full border border-cream/10 bg-nav p-1.5 shadow-2xl shadow-espresso/40 backdrop-blur-xl">
        {TABS.map(({ id, label, Icon }) => {
          const current = tab === id
          return (
            <li key={id} className={current ? 'flex-[1.35]' : 'flex-1'}>
              <button
                type="button"
                onClick={() => go(id)}
                aria-current={current ? 'page' : undefined}
                className={`relative flex h-full w-full items-center justify-center rounded-full font-bold transition-colors ${
                  current ? 'gap-1.5 text-sm text-espresso' : 'flex-col gap-0.5 text-[11px] text-taupe active:scale-95'
                }`}
              >
                {/* The crimson pill glides to the tapped tab. */}
                {current && (
                  <motion.span
                    layoutId="tab-pill"
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-cream shadow-lg shadow-espresso/30"
                    transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                  />
                )}
                <Icon className={`relative ${current ? 'size-[18px]' : 'size-5'}`} />
                <span className="relative">{label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function isEmpty(data: AppData): boolean {
  return !data.settings.onboarded && data.incomes.length === 0 && data.bills.length === 0
}

export default App
