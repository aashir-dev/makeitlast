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

type Tab = 'home' | 'bills' | 'insights' | 'money' | 'settings' | 'late'
/**
 * There is no tab bar: every screen opens from Today (Bills and Insights from the
 * bottom row, Settings and Money from the top of the hero, Late Money from its card)
 * and has a round Back button.
 */
const ROUTES: Tab[] = ['home', 'bills', 'insights', 'money', 'settings', 'late']
/** Left-to-right order: Settings slides in from the left, everything else from the right. */
const ORDER: Tab[] = ['settings', 'home', 'bills', 'insights', 'money', 'late']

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
        <main className={`mx-auto max-w-md px-4 pt-4 ${ready && (tab === 'home' || tab === 'bills' || tab === 'money') ? 'pb-32' : 'pb-12'}`}>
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
                <Bills data={result.value} today={today} onResult={onResult} onBack={() => go('home')} />
              ) : tab === 'late' ? (
                <LateMoney data={result.value} today={today} onResult={onResult} onBack={() => go('home')} />
              ) : tab === 'settings' ? (
                <Settings data={result.value} today={today} onResult={onResult} onBack={() => go('home')} />
              ) : tab === 'insights' ? (
                <Insights data={result.value} today={today} onBack={() => go('home')} />
              ) : tab === 'money' ? (
                <MyMoney data={result.value} today={today} onResult={onResult} onBack={() => go('home')} onOpenSettings={() => go('settings')} />
              ) : (
                <Home data={result.value} today={today} onResult={onResult} go={go} />
              )}
            </motion.div>
          )}
        </main>

      </div>
    </MotionConfig>
  )
}

function isEmpty(data: AppData): boolean {
  return !data.settings.onboarded && data.incomes.length === 0 && data.bills.length === 0
}

export default App
