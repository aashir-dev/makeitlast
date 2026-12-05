import { useEffect, useState } from 'react'
import { clearAll, importData, type Result } from './data/db'
import { demoData } from './data/demo'
import { useAppData, useToday } from './data/useAppData'
import type { AppData } from './lib/model'
import { Bills } from './screens/Bills'
import { Home } from './screens/Home'
import { LateMoney } from './screens/LateMoney'
import { MyMoney } from './screens/MyMoney'

type Tab = 'home' | 'bills' | 'money' | 'late'
const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'Today' },
  { id: 'bills', label: 'Bills' },
  { id: 'money', label: 'Money' },
]
/** Screens reached by a link rather than the tab bar. */
const ROUTES: Tab[] = [...TABS.map((t) => t.id), 'late']

/** The current tab lives in the URL hash (#bills), so back/forward and reload work. */
function useTab(): [Tab, (t: Tab) => void] {
  const read = (): Tab => ROUTES.find((id) => `#${id}` === window.location.hash) ?? 'home'
  const [tab, setTab] = useState<Tab>(read)
  useEffect(() => {
    const onHash = () => setTab(read())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const go = (t: Tab) => {
    window.location.hash = t === 'home' ? '' : t
    window.scrollTo(0, 0)
  }
  return [tab, go]
}

function App() {
  const today = useToday()
  const result = useAppData(today)
  const [tab, go] = useTab()
  const [error, setError] = useState<string | null>(null)

  const onResult = (r: Result<unknown>) => setError(r.ok ? null : r.error)
  const run = async (action: () => Promise<Result<unknown>>) => onResult(await action())

  const ready = result?.ok && !isEmpty(result.value)

  return (
    <div className="min-h-dvh bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <main className="mx-auto max-w-md px-5 pt-8 pb-32">
        <header className="mb-6">
          <h1 className="text-xl font-semibold">MakeItLast</h1>
        </header>

        {error && (
          <p role="alert" className="mb-4 rounded-2xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900">
            {error}
          </p>
        )}

        {result === undefined ? (
          <p className="text-slate-500">Loading…</p>
        ) : !result.ok ? (
          <p role="alert" className="rounded-2xl bg-amber-50 p-4 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
            {result.error} If you're in private browsing, try a normal window.
          </p>
        ) : !ready ? (
          <Welcome onDemo={() => run(() => importData(JSON.stringify(demoData(today))))} />
        ) : tab === 'bills' ? (
          <Bills data={result.value} today={today} onResult={onResult} />
        ) : tab === 'late' ? (
          <LateMoney data={result.value} today={today} onResult={onResult} onBack={() => go('home')} />
        ) : tab === 'money' ? (
          <MyMoney data={result.value} today={today} onResult={onResult} />
        ) : (
          <>
            <Home data={result.value} today={today} onResult={onResult} onOpenLate={() => go('late')} />
            <button
              type="button"
              onClick={() => run(clearAll)}
              className="mt-10 w-full rounded-2xl py-3 text-sm text-slate-500 underline-offset-4 hover:underline"
            >
              Clear all data (temporary, moves to Settings later)
            </button>
          </>
        )}
      </main>

      {ready && <TabBar tab={tab} go={go} />}
    </div>
  )
}

function TabBar({ tab, go }: { tab: Tab; go: (t: Tab) => void }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-slate-800 dark:bg-slate-950/90"
    >
      <ul className="mx-auto flex max-w-md">
        {TABS.map((t) => (
          <li key={t.id} className="flex-1">
            <button
              type="button"
              onClick={() => go(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={`w-full py-4 text-base font-semibold ${
                tab === t.id ? 'text-slate-900 dark:text-white' : 'text-slate-500'
              }`}
            >
              {t.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function isEmpty(data: AppData): boolean {
  return !data.settings.onboarded && data.incomes.length === 0 && data.bills.length === 0
}

function Welcome({ onDemo }: { onDemo: () => void }) {
  return (
    <section className="rounded-3xl bg-slate-100 p-6 dark:bg-slate-900">
      <h2 className="text-2xl font-semibold">How much can I safely spend today?</h2>
      <p className="mt-3 text-slate-600 dark:text-slate-400">
        MakeItLast works it out from your money, your bills and your next income. Everything stays on this
        device: no account, no bank connection.
      </p>
      <button
        type="button"
        onClick={onDemo}
        className="mt-6 w-full rounded-2xl bg-slate-900 py-4 text-lg font-semibold text-white active:scale-[0.99] dark:bg-white dark:text-slate-900"
      >
        Try it with demo data
      </button>
      <p className="mt-3 text-center text-sm text-slate-500">Setting up your own money comes in a later step.</p>
    </section>
  )
}

export default App
