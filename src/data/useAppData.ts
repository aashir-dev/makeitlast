import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { localToday, type ISODate } from '../lib/dates'
import { loadAll, type Result } from './db'
import type { AppData } from '../lib/model'

/**
 * Today's local date. Updates after midnight and when the app comes back to the
 * front, so "safe today" is recalculated on a new day without a reload.
 */
export function useToday(): ISODate {
  const [today, setToday] = useState(localToday)
  useEffect(() => {
    const check = () => setToday(localToday())
    const timer = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}

/**
 * All app data, kept live: any save anywhere in the app re-renders the screens
 * that use it. `undefined` while loading.
 */
export function useAppData(today: ISODate): Result<AppData> | undefined {
  return useLiveQuery(() => loadAll(today), [today])
}
