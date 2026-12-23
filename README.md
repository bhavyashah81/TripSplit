# TripSplit

A group trip planner and shared expense tracker. Plan a trip with friends, keep track of who paid for what, and figure out how much everyone owes without doing the math manually.

The app combines budgets, expenses, repayments and itineraries in one responsive dashboard. A sample Montréal trip is included so you can try it right away.

## Screenshots

Actual screenshots from a successful [GitHub Actions browser test](https://github.com/bhavyashah81/TripSplit/actions/runs/51182064676), using the sample Montréal trip after adding a $40.01 expense.

**Desktop — budget, balances and suggested repayments**

![TripSplit desktop dashboard](docs/screenshots/desktop.png)

**Mobile — the same shared trip in a 390px-wide browser**

<img src="docs/screenshots/mobile.png" alt="TripSplit mobile dashboard with expenses and suggested repayments" width="320">

## Features

- Create trips with dates, a group budget and travelers.
- Add, edit and remove expenses. Split the cost equally or enter exact shares.
- Automatically calculate each person's balance and suggest repayments.
- Record repayments that have already happened.
- Plan daily activities with times, locations and notes.
- Share a trip through an invite link and see changes from other travelers.
- Export expenses as a CSV file.
- Use the dashboard on desktop and mobile browsers.

## Tech stack

JavaScript · Node.js · SQLite · HTML · CSS · GitHub Actions

The hosted preview uses the same application logic with Cloudflare D1 storage.

## Run locally

Requires Node.js 22.13 or newer. The app has no third-party runtime dependencies.

```bash
git clone https://github.com/bhavyashah81/TripSplit.git
cd TripSplit
npm start
```

Open [http://localhost:3000](http://localhost:3000) **after** the server starts. Keep the terminal running.

1. Try the preloaded Montréal weekend, or select **New trip**.
2. Add an expense and choose who paid, then select who should split the cost.
3. See the updated balances and suggested repayments under Overview.
4. Open Itinerary to add activities.
5. Select **Share trip**, create an invite and open the link in a second tab. The shared trip is stored on the server rather than just in browser storage.

To test the mobile layout without a phone, open your browser’s developer tools and switch to a mobile viewport. For a separate physical device, use an HTTPS deployment (the browser needs a secure context for generating IDs). Do not expose the local development server to the internet.

## How splitting works

Suppose four travelers share a $123.45 dinner. The app assigns 3,087 cents to one traveler and 3,086 cents to each of the other three, for an exact total of 12,345 cents.

All accounting uses integer cents to avoid floating-point rounding errors. Each person's balance is what they paid minus their own share, adjusted for any recorded repayments. Suggested transfers match travelers who owe money with those who should receive money.

```mermaid
flowchart LR
    A[Browser: trip dashboard] -->|Create / retrieve / update| B[Node.js API]
    C[Another traveler] -->|Private invite link| B
    B --> D[(SQLite)]
```

An unguessable invite token grants access to a shared trip. The API checks a trip's version before updating it so simultaneous edits do not silently overwrite one another. Browser clients check for changes every four seconds. Local drafts stay in the current browser until shared.

## Testing

```bash
npm test
npm run check
```

The 12 automated tests cover exact splits, balances, repayment suggestions, invalid inputs, HTTP request handling, persistence, and simultaneous updates. An actual browser preview was also used to create a shared trip, add expenses from two tabs and verify that updates appeared in the first tab. A phone-sized viewport was checked for horizontal overflow, tab navigation and itinerary entry.

Optional repeatable browser test using Playwright:

```bash
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node scripts/browser-smoke.mjs
```

The browser script runs against the same Node.js server with an isolated SQLite database. It creates desktop and phone-sized Chromium sessions, adds an expense, opens a shared invite in a fresh browser context, adds an itinerary item from mobile, and verifies the desktop receives the update. It also checks for horizontal overflow and JavaScript errors. Screenshots are saved under `artifacts/`.

**Verified results:** all 12 automated tests, syntax checks and the Playwright browser test passed in [GitHub Actions](https://github.com/bhavyashah81/TripSplit/actions/runs/51182064676). Mobile testing used a simulated 390 × 844 viewport, not a physical phone. These checks cover the main workflows; they do not guarantee the absence of bugs.

## Deployment and limitations

The local Node server uses SQLite and persists shared trips in `data/trips.sqlite`. The optional D1 schema and adapter are in `deploy/`. The frontend is plain browser JavaScript, so it can also be served by a compatible HTTP backend.

- One supported currency per trip; there is no live currency conversion.
- Invite links allow anyone holding the link to view and edit that trip. There are no individual accounts, role permissions or invite revocation yet.
- Creating a new local draft replaces the old local draft; keep shared invite links to revisit shared trips.
- Repayments are records only. The app does not process payments or access bank accounts.
- Intended as a portfolio project and small-group trip utility, not a regulated payment service.
