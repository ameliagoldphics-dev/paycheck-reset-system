# Paycheck Reset System

A small web app that shows how much you can safely spend today and still reach payday.

It is made for beginners in Nigeria, the USA, the UK and Canada. You type the pay that lands in your account. There is no tax math and no bank linking.

Version 1 uses plain HTML, CSS and JavaScript. There are no packages, no accounts, no backend and no tracking.

---

## Run it

You need [Node.js](https://nodejs.org/) version 18 or newer.

Open a terminal in this folder and run:

```bash
npm start
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

- There is nothing to install first. The server uses only built-in Node.js modules.
- Press `Ctrl+C` in the terminal to stop the server.
- To use a different port, run `PORT=8080 npm start` (macOS/Linux) or `$env:PORT=8080; npm start` (Windows PowerShell).
- You can also run `node server.js` directly.

### Check the JavaScript files

```bash
npm run check
```

### Put it online

The app already runs on Freebuff Sites at [https://paycheck-reset-system-h8o9o6.freebuff.site](https://paycheck-reset-system-h8o9o6.freebuff.site).

The hosted copy uses the files in `public/`, the small `worker.js` file, and the `freebuff-site.json` manifest. The worker only serves the static files.

---

## What it does

1. **Setup** — pick your country and currency (Nigeria / NGN, USA / USD, UK / GBP, Canada / CAD), your pay cycle (once a month or every two weeks), your next payday, your take-home pay and an optional savings amount.
2. **Bills** — add a bill with a name, amount and a due day or date. Edit or delete it at any time.
3. **Safe to spend** — the Home screen shows one big daily amount.
4. **Log a spend** — add an amount and an optional note. The "Safe to spend today" amount goes down as you log spends.
5. **Spends** — see every spend in this pay period and delete a wrong entry.
6. **Past periods** — start a new period when payday comes. The old period stays in a simple list.
7. **Copy plan** — copy your payday, bills and daily amount as plain text. The rows use tabs, so you can paste them into a spreadsheet.

The app also works offline after the first load. See "Your data and offline use" below.

---

## How the daily amount works

```
Safe to spend per day =
  (take-home pay − fixed bills − savings set aside) ÷ days until payday
```

- The daily amount is set when you first save Setup, when you edit Setup, when you add, edit or delete a bill, and when you start a new period. It stays the same from day to day until one of those things changes.
- "Safe to spend today" is your daily amount minus the spends you have logged today. It starts fresh each day.
- "Days until payday" counts today as a spending day. If payday is tomorrow, you have 1 day left. If payday is today, the app asks you to start a new period.
- If your bills and savings are more than your pay, the daily amount can be negative. The app shows a clear warning so you can fix the plan.
- Logging a spend does not change your daily amount. It only lowers "Safe to spend today". Other days are not changed by today's spending.
- Bill amounts are all counted in the current period, whether the bill is due this week or later. "Day of month" bills stay in the list when you start a new period. "Exact date" bills leave the list after their date has passed when you start a new period.

### Country defaults

- Nigeria: once a month
- USA: every two weeks
- UK: once a month
- Canada: once a month

Changing the country in Setup fills in that country's usual cycle. You can always pick the other cycle.

The first Setup screen guesses your country from your browser language. If it cannot, it starts with Nigeria. You can change it before you save.

---

## When payday arrives

When today is your next payday (or later), the Home screen changes to **"Payday is here!"** and shows a clear **"Start new pay period"** button.

When you start a new period:

- The current period is saved in **Past periods**.
- Your take-home pay and savings stay the same.
- "Day of month" bills stay. "Exact date" bills stay only if their date has not passed.
- Your spends start fresh.
- Your next payday moves forward by your pay cycle: 14 days for every two weeks, or one calendar month for monthly.
- If you have not reset for a while, the app moves your next payday to the next pay date after today.
- Your new daily amount is worked out from the days left until that new payday.

You can also start a new period before payday from the **"When payday comes"** card on Home. This closes the period early and keeps the same next payday. The app asks you to confirm first.

If you open the app after several days and have not reset, the old period is still shown as "Payday has passed" until you start a new period.

---

## Your data and offline use

- All data is saved in your browser with `localStorage`. The key is `paycheck-reset-system-v1`.
- Nothing is sent to a server. There is no sign-in and no analytics.
- Your data stays on this device and in this browser. Clearing browser data erases it.
- If your browser blocks local storage, the app still works for the open session and shows a warning that data will not be saved.
- After the first load, a service worker (`public/sw.js`) saves the app files in the browser cache. After that, the app opens without a network connection.
- If you change `public/index.html`, `public/styles.css` or `public/app.js`, change `CACHE_VERSION` in `public/sw.js` so returning visitors get the new files.

---

## Files

| File | What it does |
| --- | --- |
| `public/index.html` | The page shell, dialogs and message bar |
| `public/styles.css` | All styling (mobile first) |
| `public/app.js` | All app logic: setup, bills, spends, history, reset, copy, saving |
| `public/sw.js` | Service worker for offline use |
| `public/favicon.svg` | Browser tab icon |
| `server.js` | Small local static file server with no dependencies; serves `public/` |
| `worker.js` | Small hosting worker that serves `public/` on Freebuff Sites |
| `freebuff-site.json` | Hosting manifest for Freebuff Sites |
| `package.json` | `npm start` and `npm run check` scripts |

---

## Make it your own

- **Colours and spacing:** change the CSS variables at the top of `public/styles.css`.
- **Words:** headings and labels are plain text inside `public/app.js` and `public/index.html`.
- **Countries or currencies:** edit `COUNTRIES` and `SYMBOLS` at the top of `public/app.js`.
- **Default cycle for a country:** edit `defaultCycle` and `cycleHint` in `COUNTRIES`.
- **Where data is saved:** change `STORAGE_KEY` in `public/app.js`. Version 1 has no migration code, so a new key starts a fresh plan.
- **After any file change:** change `CACHE_VERSION` in `public/sw.js`.

---

## Limits of version 1

- One plan per browser.
- Spends are for today only. There is no back-dated spend entry.
- The "Safe to spend today" amount resets each day. Overspending on one day is not carried to the next day.
- Bills are fixed amounts for the pay period. There is no separate monthly or weekly bill frequency. For an every-two-weeks cycle, add the bills that come out of each pay.
- Past periods are read-only and cannot be deleted.
- Dates use the local time on your device.
- Amounts use a dot for decimals (for example, `1250.50`). Commas as thousand separators are accepted.
- Take-home pay, bills and savings can each be up to 1 trillion in the selected currency, with two decimal places.
