import { useState } from 'react'
import { clearAll, importData } from './data/db'
import { demoData } from './data/demo'
import { useAppData, useToday } from './data/useAppData'
import type { AppData } from './lib/model'
import { Home } from './screens/Home'

function App() {
  const today = useToday()
  const result = useAppData(today)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<{ ok: boolean; error?: string }>) => {
    const r = await action()
    setError(r.ok ? null : (r.error ?? 'Something went wrong.'))
  }

  return (
    <div className="min-h-dvh bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <main className="mx-auto max-w-md px-5 pt-8 pb-16">
        <header className="mb-6 flex items-baseline justify-between">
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
        ) : isEmpty(result.value) ? (
          <Welcome onDemo={() => run(() => importData(JSON.stringify(demoData(today))))} />
        ) : (
          <>
            <Home data={result.value} today={today} />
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
    </div>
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
