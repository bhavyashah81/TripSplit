# TripSplit

TripSplit is a web app for planning trips with friends and splitting expenses. Keep track of your budget, see who paid for what, and find out who owes whom without doing the math yourself.

## How to use it

1. Create a trip with your destination, dates, budget and travelers.
2. Add expenses for things like hotels, food and transportation. Choose who paid and how to split the cost.
3. Check the dashboard to see how much you've spent, how much is left in your budget and who needs to pay whom.
4. Use the itinerary to plan activities for each day.
5. Share your trip with friends using an invite link so everyone can add expenses and activities.
6. When someone pays you back, mark the repayment as paid.

### Example

Four friends go to Montréal and split their expenses equally:

| Expense | Paid by | Amount |
| --- | --- | ---: |
| Hotel | Alex | $480.00 |
| Dinner | Maya | $160.00 |
| Transportation | Jordan | $80.00 |
| **Total** | | **$720.00** |

Everyone's share is $180.00. TripSplit works out that Maya owes Alex $20.00, Jordan owes Alex $100.00, and Sam owes Alex $180.00.

## Screenshots

Desktop dashboard:

![TripSplit desktop dashboard](docs/screenshots/desktop.png)

Mobile dashboard:

<img src="docs/screenshots/mobile.png" alt="TripSplit mobile dashboard" width="320">

## Run locally

You'll need Node.js 22.13 or newer.

```bash
git clone https://github.com/bhavyashah81/TripSplit.git
cd TripSplit
npm start
```

Open [http://localhost:3000](http://localhost:3000) once the server is running. There's a sample Montréal trip ready to try, or you can create your own.

To test sharing, click **Share trip**, create an invite and open it in a second browser tab. Try adding an expense in one tab and watch it appear in the other.

To use the app on separate devices, deploy it over HTTPS so everyone can reach the same server. Keep the local development server private.

## Features

- Equal or custom expense splits
- Automatic balances and suggested repayments
- Budget tracking and spending breakdowns
- Shared trips and itinerary planning
- CSV export
- Desktop and mobile layouts

## Tech stack

JavaScript, HTML, CSS, Node.js, SQLite and GitHub Actions.

## How it works

TripSplit subtracts each person's share of the expenses from what they've paid, then accounts for any repayments. It handles rounding so the splits always add up to the original total.

Trips are saved in your browser until you share them. Shared trips are saved in SQLite. Any friend with the invite link can edit the trip, and updates appear every few seconds. If two changes conflict, the app asks you to try again instead of overwriting someone else's changes.

## Testing

```bash
npm test
npm run check
```

All 12 automated tests passed, covering expense calculations, saving data, sharing and concurrent edits. The [GitHub Actions run](https://github.com/bhavyashah81/TripSplit/actions/runs/51182064676) also passed the desktop and mobile browser tests. The screenshots above came from that run.

To run the browser tests yourself:

```bash
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node scripts/browser-smoke.mjs
```

Mobile testing was done in a phone-sized browser window, not on a physical phone.

## Limitations

- Each trip uses one currency.
- Anyone with the invite link can view and edit the trip; there are no separate user accounts or invite revocation.
- Only one unshared trip is saved per browser. Keep your invite links to revisit shared trips.
- The app tracks repayments but does not transfer money.
