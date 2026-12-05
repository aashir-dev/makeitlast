/**
 * Demo data for trying the app and for screenshots. Made-up numbers only
 * (see CLAUDE.md → Sample data). Dates are relative to today.
 */

import { addDays, type ISODate } from '../lib/dates'
import { defaultSettings, type AppData } from '../lib/model'

const rub = (n: number) => n * 100

export function demoData(today: ISODate): AppData {
  return {
    settings: {
      ...defaultSettings(today),
      startingBalance: rub(25000),
      foodMinimum: rub(300),
      onboarded: true,
    },
    incomes: [
      {
        id: 'demo-stipend',
        source: 'stipend',
        name: 'Stipend',
        amount: rub(20000),
        date: addDays(today, 22),
        status: 'expected',
        repeat: { kind: 'monthly' },
      },
    ],
    bills: [
      { id: 'demo-dorm', name: 'Dorm', amount: rub(1800), dueDate: addDays(today, 2), repeat: { kind: 'monthly' }, paid: false, remindDaysBefore: 3 },
      { id: 'demo-metro', name: 'Metro pass', amount: rub(900), dueDate: addDays(today, 11), repeat: { kind: 'monthly' }, paid: false, remindDaysBefore: 3 },
      { id: 'demo-mobile', name: 'Mobile', amount: rub(450), dueDate: addDays(today, 15), repeat: { kind: 'monthly' }, paid: false, remindDaysBefore: 1 },
      { id: 'demo-vpn', name: 'VPN', amount: rub(500), dueDate: addDays(today, 20), repeat: { kind: 'monthly' }, paid: false, remindDaysBefore: 1 },
    ],
    expenses: [],
    goals: [],
  }
}
