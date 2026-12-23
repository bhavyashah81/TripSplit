# TripSplit

TripSplit is a web app that makes it easier to plan group trips and split expenses with friends, so instead of keeping track of everything in a spreadsheet or group chat, everyone can manage the itinerary, stay within budget and see who owes whom in one place.

## How to use it

1. Start by creating a trip with your destination, travel dates, group budget and the names of everyone who is going.
2. As people pay for things like hotels, meals and transportation, add each expense and choose who paid and how the cost should be split.
3. Once expenses have been added, check the dashboard to see how much you've spent, what's left in the budget and who needs to pay whom.
4. You can also plan activities for each day using the itinerary, then share the trip with friends so they can add their own expenses and activities.
5. When someone pays another traveler back, record the repayment so their balances stay up to date.

### Example

Four friends go to Montréal and split their expenses equally:

| Expense | Paid by | Amount |
| --- | --- | ---: |
| Hotel | Alex | $480.00 |
| Dinner | Maya | $160.00 |
| Transportation | Jordan | $80.00 |
| **Total** | | **$720.00** |

Since everyone is splitting the expenses equally, each person's share comes to $180.00, which means Maya owes Alex $20.00, Jordan owes Alex $100.00 and Sam owes Alex $180.00.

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

Once the server is running, open [http://localhost:3000](http://localhost:3000), where you'll find a sample Montréal trip to explore before creating your own.

If you want to try sharing, click **Share trip**, create an invite and open it in a second browser tab, then add an expense in one tab and watch it appear in the other.

If you'd like to use the app with friends on separate devices, you'll need to deploy it over HTTPS so everyone can reach the same server without exposing the local development server to the internet.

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

To work out who owes whom, TripSplit compares how much each person has paid with their share of the expenses, taking any repayments into account and handling rounding so the individual shares add up to the original total.

The app saves a trip in your browser until you decide to share it, at which point it saves a copy in a SQLite database so everyone with the invite link can view and update the same trip. Since friends can make changes at the same time, the app checks for updates every few seconds and asks you to retry if your edit would overwrite someone else's changes. SQLite keeps the shared trip data available even after the local server is restarted, without requiring a separate database server.

## Testing

```bash
npm test
npm run check
```

All 12 automated tests passed, including checks for expense calculations, saving data, sharing trips and handling simultaneous edits. In addition, the desktop and mobile browser tests passed in [GitHub Actions](https://github.com/bhavyashah81/TripSplit/actions/runs/51182064676), which is where the screenshots above were captured.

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
