# MakeItLast

**How much can I safely spend today and still make it to my next income?**

MakeItLast is a small, offline money app for students: with a scholarship or stipend, a
part-time job, money from home, or any mix. You tell it how much you have, when your next
money comes and which bills are due. It gives you one big number: what's safe to spend today.

No login, no server, no ads, no bank connection. Your data stays on your device.

**Live app:** https://aashir-dev.github.io/makeitlast/ (install it from your browser's menu: "Add to Home Screen" / "Install app")

<p>
  <img src="docs/screenshots/today.png" width="200" alt="Today: safe to spend today, quick spending buttons and recent spending, in dark mode">
  <img src="docs/screenshots/insights.png" width="200" alt="Insights: monthly spending chart, saved vs last month, days within your safe amount">
  <img src="docs/screenshots/bills.png" width="200" alt="Bills: what's due before your next money, with due dates and paid ticks">
  <img src="docs/screenshots/late-money.png" width="200" alt="Late Money Mode with a survival daily budget">
</p>
<p>
  <img src="docs/screenshots/money.png" width="200" alt="My money: balance, income coming in and savings goals">
  <img src="docs/screenshots/today-light.png" width="200" alt="Today screen in light mode">
  <img src="docs/screenshots/insights-light.png" width="200" alt="Insights in light mode">
</p>

## Features

- **Safe to spend today**: big and clear on the home screen. Spending lowers what's left
  today; tomorrow recalculates, so overspending spreads over the remaining days.
- **Bills**: monthly, every N days, yearly or one-time, with reminders. Amounts can change
  each time you pay (like a metro pass). See **"Left after all bills"** and a timeline of
  what's left after each bill.
- **Calendar export**: save your bills as an `.ics` file with alarms, so Google or Apple
  Calendar reminds you.
- **My Money**: income from a stipend, job, freelance, family, gifts. Expected or received;
  only received money counts. **Savings goals** keep money aside.
- **Two-tap spending**: quick buttons (Canteen, Groceries, Transport…) with your own amounts.
- **Insights**: your spending over the last 6 months or weeks. Tap a bar to see the daily
  average and where most of it went. See how much you **saved vs last month**, how many days
  you stayed within your safe amount, spending by category, and bills vs everyday spending.
- **Food minimum**: a kind warning if your daily amount drops below what you need for food.
- **Late Money Mode**: "what if my money is 1, 2 or 4 weeks late?" Shows how long your money
  lasts, which bills must be paid and which can wait, a survival daily budget, and a short
  note you can show a dorm office or coordinator.
- **Medical insurance**: fully covered, partly covered or self-paid; yearly payments get a
  savings goal so they're never a surprise.
- **Works offline**, installable as an app, light and dark mode, with a cat buddy whose mood follows your money.
- **Smooth, calm motion**: screens slide, sheets spring up and swipe away, spending floats
  off. It's all switched off if your phone is set to reduce motion.
- **Backup**: export and import everything as a JSON file.

## How the number is worked out

```
spendable  = money you have (at the start of today)
           − unpaid bills due on or before your next income date
           − buffer
           − money in savings goals
days_left  = days until your next income (today counts)
safe_today = spendable ÷ days_left
```

If your income is late, the app assumes it arrives in 7 more days and points you to
Late Money Mode. The full rules are in [`src/lib/budget.ts`](src/lib/budget.ts), with tests.

## Privacy

Everything is saved in your browser's storage (IndexedDB) on your device. Nothing is sent
anywhere. Clearing your browser data deletes it, so use **Settings → Save backup** now and then.

## Development

You need [Node.js](https://nodejs.org/) 22 or newer.

```bash
npm install        # install dependencies
npm run dev        # start at http://localhost:5173/makeitlast/
npm test           # run the unit tests (Vitest)
npm run coverage   # tests with a coverage report for the money logic
npm run lint       # check the code (oxlint)
npm run build      # production build into dist/
npm run preview    # serve the production build (to test offline/install)
npm run icons      # regenerate app icons from public/favicon.svg
```

Built with React, TypeScript, Vite, Tailwind CSS, Motion, Dexie (IndexedDB) and vite-plugin-pwa.
The font (Fredoka) is bundled with the app, so it works offline.
All money is stored as whole numbers in the smallest unit (kopecks, cents), never decimals.

## Deploy to GitHub Pages

The workflow in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) lints, tests,
builds and publishes the app on every push to `main`.

1. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push to `main`. The app appears at `https://<your-username>.github.io/makeitlast/`.

GitHub Pages on the free plan needs a **public** repository. If you rename the repository,
change `base` in `vite.config.ts` and the paths in `index.html` to match.

## License

[MIT](LICENSE)
