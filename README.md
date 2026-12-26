# TripSplit

Plan a group trip, split expenses and work out who pays whom. The itinerary, budget and balances stay together, even when only some travelers split a bill.

[**Try TripSplit**](https://bhavyashah81.github.io/TripSplit/) · The public demo saves trips on this device. To use group invites, run the Node.js version below.

![TripSplit trip dashboard with group expenses and balances](docs/screenshots/desktop.png)

## How to Run

Run the app with Node.js 22.13 or newer. No additional packages are needed for the app.

```sh
git clone https://github.com/bhavyashah81/TripSplit.git
cd TripSplit
npm start
```

Open [localhost:3000](http://localhost:3000). **Create a trip** starts with your group. **Try a demo** opens a sample trip. [See the welcome screen](docs/screenshots/welcome.png) or [the trip form](docs/screenshots/create-trip.png).

## Example Use Case: A Weekend in Montréal

Four friends agree to split a $480 hotel, a $160 dinner and an $80 ride equally. Each person owes $180 of the $720 total.

| Traveler | Paid | How to settle |
| --- | ---: | --- |
| Alex | $480 | Receives $300 |
| Maya | $160 | Pays Alex $20 |
| Jordan | $80 | Pays Alex $100 |
| Sam | $0 | Pays Alex $180 |

For a dinner that Sam skips, leave Sam out of that expense or enter exact shares. Each payment changes the group balances. After sending money separately, select **Record paid**. Export a CSV to keep a copy of the expenses.

## How Trip Sharing Works

Trips start in browser storage. **Share trip** creates a copy in SQLite. Open the invite in a second tab and add an expense to see both views update. Anyone with the invite can view and edit that trip. Keep links within the group and use HTTPS when hosting for other people.

```mermaid
flowchart TD
  A[Trip editor] --> B{Shared?}
  B -->|No| C[Browser storage]
  B -->|Yes| D[Node.js API]
  D --> E{Version matches?}
  E -->|Yes| F[Save to SQLite]
  E -->|No| G[Refresh and retry]
```

[The split calculator](public/core.js) works in whole cents and distributes the remainder in a predictable order. [The server](server.mjs) checks the saved version in the same database statement that updates it. If two people save the same version, one of them gets a chance to review and retry.

<details>
<summary>Mobile screenshots</summary>

<img src="docs/screenshots/mobile-welcome.png" alt="Create a trip on mobile" width="260"> <img src="docs/screenshots/mobile.png" alt="Mobile trip dashboard" width="260">

</details>

## Testing

```sh
npm test
npm run check
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node scripts/browser-smoke.mjs
```

[GitHub Actions](https://github.com/bhavyashah81/TripSplit/actions/workflows/ci.yml) checks the calculations, HTTP API, conflicting updates and persistence. Playwright exercises the app at desktop and phone-sized viewports.
