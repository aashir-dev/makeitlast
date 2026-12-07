# MakeItLast: student money runway app

Name: **MakeItLast** (package name `makeitlast`, used in the PWA manifest and
GitHub Pages URL). Works for scholarship and non-scholarship students alike.

## What this is
An offline, privacy-first web app that answers one question for students:
**"How much can I safely spend today and still make it to my next income?"**

Built for **all** students, with or without a scholarship: stipend, part-time job,
money from home, or any mix.
No login, no server, no ads, no bank connection. Data stays on the device.

## The developer
- Aashir, full-stack and AI developer, comfortable with React and Python.
- Explain new tools and terminal commands step by step, in English.
- Work in small steps: one feature at a time, run it, then move on.

## Tech stack
- React + Vite + TypeScript
- Tailwind CSS
- State saved in IndexedDB (via `idb` or Dexie). Wrap storage calls in try/catch.
- PWA: installable, works offline (`vite-plugin-pwa`)
- Unit tests with Vitest, especially for all money calculations
- Hosting: GitHub Pages (via GitHub Actions)
- License: MIT

## Money rules
- Store all amounts as **integers in the smallest currency unit** (kopecks, cents). Never floats.
- Currency is user-selectable; default RUB (₽).
- Dates are local dates (no time zone surprises): use `YYYY-MM-DD` strings.

## Core calculation
```
balance   = starting balance + received income − logged expenses
spendable = balance (as of the start of today, i.e. excluding today's expenses)
          − unpaid bills due on or before the next income date
          − buffer
          − money set aside in savings goals

days_left  = next_income_date − today, in days (today counts as day 1; minimum 1)
safe_today = spendable ÷ days_left
left_today = safe_today − expenses logged today
```
- Only **received** income counts. **Expected** income does not.
- **Starting balance:** set once during onboarding (money the student has right now),
  so the app works without entering past income.
- **Today included:** income in 22 days → `days_left = 22` (today through the day
  before the income date). Income tomorrow → 1.
- **Late income:** if the income date has passed and the money hasn't come, assume it
  arrives **7 days from today** (`days_left = 7`, bills due within those 7 days count),
  show that income is late, and point to Late Money Mode. Never "spend it all today".
  On the income date itself it is not late yet (`days_left = 1`).
- **Bills due on the income date itself count as due before income.** Income can
  arrive late in the day or be late, so we stay on the safe side.
- **Expenses:** `safe_today` is fixed for the day (based on the start-of-day balance).
  Logging spending lowers `left_today`, not `safe_today`. Tomorrow recalculates, so
  overspending today spreads across the remaining days automatically.
- **Bill payments** are saved as expenses (category `bills`, with `billId`) but are
  **not** "spent today": that money was already set aside, so a payment leaves the
  balance at once and the bill leaves the bills list. Paying early doesn't change
  `safe_today` except by any difference in the amount.
- If there is no next income date, the user picks a "make it last N days" period.
- **Food minimum:** user sets a daily food amount. If `safe_today` is below it,
  show a clear warning with options (cut other spending, ask for help, review bills).
  Never suggest eating less.
- Put all of this in `src/lib/budget.ts` as pure functions, with full Vitest coverage
  (normal case, late income, zero or negative money, bills due today, bill due on the
  income date, income tomorrow, overspending today, no income date).

## Version 1 features (frozen)
1. **My Money**: add income manually (scholarship/stipend, part-time job, freelance,
   parents, gift, other). One-time or repeating. Status: expected or received.
   **Savings goals** with a name, target and amount set aside.
2. **Safe-to-spend-today** number, big, on the home screen.
3. **Bills**: add, edit, delete. Name, amount, due date, repeat (monthly,
   every N days, yearly, one-time), remind-me (1, 3 or 7 days before), paid tick.
   Ticking paid moves a repeating bill to its next due date.
   - **Due date not known:** "I'm not sure of the date" assumes 7 days from today, or
     the date the money must last until if sooner (so it's always set aside). The bill
     is marked `dateUnsure`: shown as `~12 Dec, date not sure`, with a home banner
     asking for the real date instead of a "due in N days" reminder. Paying it counts
     repeats from the payment day and drops the mark.
   - **Amounts change month to month** (e.g. metro pass price). When ticking paid,
     let the user enter the amount actually paid and confirm or edit the next
     amount (prefilled with the last one). Nothing is hard-coded.
   - Home screen shows **"Left after all bills"** and a timeline computed from the
     user's own bills, e.g. `10 Dec · Dorm 1,800 → 23,200 left`,
     `16 Dec · Metro pass 900 → 22,300 left`.
   - In-app banner for bills due within their reminder window.
   - **Export bills to calendar** as an `.ics` file with alarms (VALARM),
     so Google/Apple Calendar sends the notifications.
4. **Food minimum** (see above).
5. **Late Money Mode**: slider "what if my income is 1, 2 or 4 weeks late?".
   Shows how many days the money lasts, splits bills into "must pay" and
   "can wait or cut", gives a survival daily budget, and generates a short
   text summary the student can show a dorm office or coordinator.
   Buffer size is a user setting (suggest: monthly bills + 7 days of food).
   - Logic in `src/lib/lateMoney.ts`. Late date = expected date (or today, if
     already late) + N weeks. Bills due up to that date, repeats included.
   - "Must pay" is guessed from the bill name (dorm, rent, medical, insurance,
     mobile, utilities…) and can be changed per bill (`bill.essential`).
   - Survival daily = (balance − savings goals − must-pay bills) ÷ days. The buffer
     is spent here (that's its purpose); goal money is shown as an emergency backup.
   - The note never includes personal details; the student adds their name.
6. **Two-tap expense entry**: quick buttons (e.g. "Canteen", "Groceries",
   "Transport") with editable default amounts; full form optional.
7. **Medical insurance**: one onboarding question, "Is your medical insurance
   covered (e.g. by your scholarship)?"
   - **Fully covered** → nothing is tracked or reserved. Done.
   - **Partly covered** or **I pay myself** → enter your amount, due date and repeat
     (monthly or yearly). It is stored as a normal **bill** named "Medical insurance".
   - If the next payment is **after** the next income date (e.g. yearly), also create
     a **savings goal** for it with a suggested monthly set-aside, so the big payment
     never comes as a surprise.
   Medicine (pharmacy, doctor visits) is a separate expense category for everyone.
8. **Offline + backup**: export and import all data as a JSON file.

**First-time setup** (`src/screens/Setup.tsx`): one page asking currency, money now,
next income date (or "make it last N days"), daily food money and the medical
question. Bills are added afterwards. Demo data stays available from there and
from Settings → Start over.

## Not in version 1
(Insights, below under Design, was added after version 1.)
Roommate splitting, document/visa deadlines, Russian language, Telegram bot,
push notifications, AI advice, bank sync.

## Sample data (for demo mode and screenshots only)
Use made-up numbers, never real personal data, in the repo. These are demo values
only; in the app every amount is entered and edited by the user:
- Starting balance 25,000 ₽, next income in 22 days
- Bills: Dorm 1,800 · Metro pass 900 · Mobile 450 · VPN 500 (total 3,650 → 21,350 left)

## Build order
1. Scaffold the project, Tailwind, Vitest. Confirm `npm run dev` works.
2. `budget.ts` + tests.
3. Data model + storage (income, bills, expenses, goals, settings).
4. Home screen: safe today, left after all bills, timeline, banners.
5. Bills screen + `.ics` export.
6. My Money screen + savings goals.
7. Quick expense entry.
8. Late Money Mode.
9. Settings: currency, buffer, food minimum, medical coverage, export/import.
10. PWA + GitHub Pages deploy + README with screenshots.

## Design
Mobile-first, one-hand use, large numbers, high contrast. Dark only for now.
Calm tone: no guilt messages, no red everywhere. Warnings are clear and kind.

### Current look: "green pillow" (version 3, from Aashir's own references)
Replaced "cat buddy" after the first round of tester feedback ("make it less Claudy").
- Mockups canvas: https://claude.ai/artifact/TZtYnMxXuSXtQFhhZawzoo (the green row is the pick).
- **Dark only for now** (light mode may come back later). `dark:` classes always apply.
- **Palette:** page `#0A0D0C` with a faint green glow at the top, panels `#141817`,
  hero green gradient `#2FAE68 → #168A4D → #0D6B3A`, bright green `#3FCF80` for the main
  action (near-black text on it), graphite `#26292B → #16181A` for round buttons.
- **Surfaces look slightly puffy:** a light inner highlight on top, a soft shadow below.
  CSS utilities in `src/index.css`: `hero`, `pillow` (graphite), `pillow-go` (green), `card`.
- The old palette names (`lilac`, `night`, `sun`, `haze`, `dusk`) are kept and now point at
  the green theme, so older screens follow it. **Warnings stay soft gold, never red.**
- Font: **Inter**, stored in the app so it works offline. Big numbers dim the decimals.
- **No tab bar (layout B).** Today's hero has round Settings (left) and My money (right)
  buttons. The quick-spend circles sit half on the hero's bottom edge. A fixed bottom row
  holds Bills and Insights (round icons), **Got money ↓** and **Spent ↑** (green).
  Every other screen has a round Back button to Today.
- **Got money** (`src/screens/GotMoney.tsx`) is the one place money is added: from Today and
  from "It arrived" on My money (filled in; it marks the expected income received, never
  adds it twice). Type the amount, pick where it came from, then **slide to add**
  (`src/ui/SlideToConfirm.tsx`, on the Radix slider; letting go early springs back). The
  balance then counts up. Expected money that is late or due within 3 days is offered first.
- shadcn/ui is set up (`components.json`, `src/components/ui/`); its colour names point at
  this theme. In shadcn, `muted`/`accent` are backgrounds: use `text-muted-foreground`.
- Still open: an avatar or character, chosen by Aashir from his own references.
- `src/lib/mood.ts` (the old cat's moods) is kept, tested, for a future character.

### Insights tab (monthly analytics)
- Rounded bar chart of the last 6 months (Monthly / Weekly toggle). Tapping a bar makes it
  glow bright green and shows total spent, daily average and biggest category.
- **Saved vs last month**, spending by category, "days within your safe amount" ring,
  bills vs everyday spending.
- Pure functions in `src/lib/analytics.ts` with Vitest tests.
- "Spent" means everyday spending; bill payments are shown separately. The app records
  each day's safe amount (Dexie table `days`) so it can count days within it. The chart is drawn by hand
  (no chart library). A kind empty state while there's little history.

### Motion
- Motion library (`motion`) for springs; plain CSS for simple fades. All under ~300 ms,
  all off under `prefers-reduced-motion`, nothing slows down two-tap spending.
- Screen change: slides in from the right (Settings from the left) + fade.
- Today scroll: the hero card shrinks into a slim sticky bar ("970 ₽ safe today").
- Spending: buttons squish on press, "left today" counts down, a "−250 ₽" floats away.
- Sheets spring up over a dimmed, blurred background; swipe down to close.
- Insights bars grow from zero one by one; the selected glow and popup glide between bars.
- The floating "−250 ₽" lasts ~0.9 s so it can be read; it never blocks the next tap.
- Got money: the slide knob springs back if let go early; after adding, the balance counts up (~0.9 s).

### Version 2 build order
1. Mockups on a design canvas (Today, Bills, Insights; dark and light; two fonts). User picks.
2. Theme in the app: colors, font, cards, buttons, tab bar, icon.
3. Insights: `analytics.ts` + tests, then the screen.
4. Animations.
5. New screenshots, README, deploy.
