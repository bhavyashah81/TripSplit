# TripSplit

## Overview

TripSplit is a web app for friends and families traveling together, allowing them to plan their itinerary, keep track of their trip budget and automatically split shared expenses based on who paid and who was included.

## Why I built TripSplit

I wanted to build TripSplit because planning a trip with a group can quickly become confusing when different people are booking hotels, paying for meals and covering transportation. Rather than going through receipts, spreadsheets and group chats at the end of the trip to figure out who owes what, everyone can add expenses as they happen and see exactly how much they need to pay or get back. TripSplit also brings the itinerary and budget into the same app, so the group can stay organized before and during the trip.

## Screenshots

First-time visitors can create their own trip, with a small **Try a demo** link underneath for anyone who wants to explore the app first.

![TripSplit welcome screen](docs/screenshots/welcome.png)

[View the trip creation form](docs/screenshots/create-trip.png)

Sample trip dashboard on desktop:

![TripSplit desktop dashboard](docs/screenshots/desktop.png)

Welcome screen and sample dashboard on mobile:

<img src="docs/screenshots/mobile-welcome.png" alt="TripSplit mobile welcome screen" width="290"> <img src="docs/screenshots/mobile.png" alt="TripSplit mobile dashboard" width="290">

## Features

- **Expense splitting:** Split the cost of an expense equally between friends, or enter everyone's individual share if some people need to pay more than others.
- **Balances and repayments:** See how much each person owes or should get back, along with suggestions on who needs to pay whom to settle up.
- **Budget tracking:** Keep track of how much the group has spent, how much is left in the budget, and where the money is going.
- **Shared trips:** Invite friends to the same trip so everyone can add expenses and see updates from the group.
- **Itinerary planning:** Organize activities by day, with times, locations and notes so everyone knows what's planned.
- **Expense export:** Download a CSV file of the group's expenses to keep a record or review the spending in a spreadsheet.
- **Desktop and mobile support:** Access the same dashboard from a computer or a phone without having to install a separate app.

## Tech stack

JavaScript, HTML, CSS, Node.js, SQLite and GitHub Actions.

## Run locally

You'll need Node.js 22.13 or newer.

```bash
git clone https://github.com/bhavyashah81/TripSplit.git
cd TripSplit
npm start
```

Once the server is running, open [http://localhost:3000](http://localhost:3000) and select **Create a trip** to enter your own details. If you'd rather look around first, click **Try a demo** underneath to explore a sample trip.

If you want to try sharing, click **Share trip**, create an invite and open it in a second browser tab, then add an expense in one tab and watch it appear in the other.

If you'd like to use the app with friends on separate devices, you'll need to deploy it over HTTPS so everyone can reach the same server without exposing the local development server to the internet.

## How it works

### Example: a weekend in Montréal

Let's say Alex, Maya, Jordan and Sam are going to Montréal for a weekend with a $1,000 group budget.

1. **Create a trip:** Before leaving, Alex selects **Create a trip**, enters the destination and dates, adds all four friends and sets their budget.
2. **Share the trip:** Alex uses **Share trip** to send everyone the invite link, so the group can update the same trip and use the itinerary to plan each day's activities.
3. **Add expenses:** Throughout the weekend, each friend uses **Add expense** whenever they pay for something, enters the amount and chooses who should split the cost.

   | Expense | Paid by | Amount |
   | --- | --- | ---: |
   | Hotel | Alex | $480.00 |
   | Dinner | Maya | $160.00 |
   | Transportation | Jordan | $80.00 |
   | **Total** | | **$720.00** |

4. **Check the balance:** By the end of the weekend, everyone can open **Overview** to see that the group has spent $720.00 and has $280.00 left in the budget. Since all four friends agreed to split these expenses equally, each person's share comes to $180.00, and TripSplit works out the repayments for them:

   - Maya pays Alex $20.00.
   - Jordan pays Alex $100.00.
   - Sam pays Alex $180.00.

5. **Settle up:** After the friends send their payments outside the app, Alex selects **Record paid** for each repayment, which updates their balances until everyone is settled up.

Instead of keeping receipts and trying to remember who paid for everything at the end of the trip, the group can track expenses as they happen and use TripSplit to figure out exactly what everyone owes.

## Behind the scenes

To work out who owes whom, TripSplit compares how much each person has paid with their share of the expenses, taking any repayments into account and handling rounding so the individual shares add up to the original total.

The app saves a trip in your browser until you decide to share it, at which point it saves a copy in a SQLite database so everyone with the invite link can view and update the same trip. Since friends can make changes at the same time, the app checks for updates every few seconds and asks you to retry if your edit would overwrite someone else's changes. SQLite keeps the shared trip data available even after the local server is restarted, without requiring a separate database server.

## Testing

```bash
npm test
npm run check
```

All 13 automated tests passed, including checks for new trip creation, expense calculations, saving data, sharing trips and handling simultaneous edits. The desktop and mobile browser tests also passed, covering the welcome screen, creating a trip from scratch, reopening it, sharing it, syncing changes and choosing the optional sample trip. The screenshots above were captured during that successful [GitHub Actions run](https://github.com/bhavyashah81/TripSplit/actions/runs/51449372936).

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
