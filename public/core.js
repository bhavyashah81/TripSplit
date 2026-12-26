// Monetary arithmetic is performed in integer minor units (cents).
export const currencies = ["CAD", "USD", "EUR", "GBP", "AUD", "NZD", "CHF", "SGD"];
export const categories = ["Food", "Stay", "Transport", "Activities", "Shopping", "Other"];
export const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const idPattern = /^[a-zA-Z0-9_-]{1,80}$/;
const safeInt = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
const maxMoney = 100_000_000;
export function validateDate(date) {
  if (typeof date !== "string" || !datePattern.test(date)) return false;
  const parsed = new Date(date + "T00:00:00Z");
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date;
}
export function toCents(input) {
  const str = String(input).trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(str))
    throw new Error("Enter an amount with up to two decimal places.");
  const [whole, decimals = ""] = str.split(".");
  const cents = Number(whole) * 100 + Number(decimals.padEnd(2, "0"));
  if (!safeInt(cents, 1, maxMoney)) throw new Error("Enter a positive amount up to 1,000,000.");
  return cents;
}
export function money(cents, currency) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency }).format(cents / 100);
}
export function equalSplit(cents, memberIds) {
  if (
    !safeInt(cents, 1, maxMoney) ||
    !Array.isArray(memberIds) ||
    !memberIds.length ||
    new Set(memberIds).size !== memberIds.length ||
    memberIds.some((id) => !idPattern.test(id))
  )
    throw new Error("Select at least one person.");
  const sorted = [...memberIds].sort();
  const base = Math.floor(cents / sorted.length),
    remainder = cents % sorted.length;
  return sorted.map((member, index) => ({ member, cents: base + (index < remainder ? 1 : 0) }));
}
export function balances(trip) {
  const amounts = Object.fromEntries(trip.members.map((m) => [m.id, 0]));
  for (const expense of trip.expenses) {
    amounts[expense.payer] += expense.amount;
    for (const share of expense.shares) amounts[share.member] -= share.cents;
  }
  // A debtor paying a creditor increases the debtor's balance and decreases the creditor's.
  for (const settlement of trip.settlements) {
    amounts[settlement.from] += settlement.amount;
    amounts[settlement.to] -= settlement.amount;
  }
  return amounts;
}
export function suggestPayments(amounts) {
  const debtors = Object.entries(amounts)
    .filter(([, n]) => n < 0)
    .map(([id, n]) => ({ id, n: -n }))
    .sort((a, b) => b.n - a.n || a.id.localeCompare(b.id));
  const creditors = Object.entries(amounts)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => ({ id, n }))
    .sort((a, b) => b.n - a.n || a.id.localeCompare(b.id));
  const result = [];
  let i = 0,
    j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].n, creditors[j].n);
    result.push({ from: debtors[i].id, to: creditors[j].id, amount });
    debtors[i].n -= amount;
    creditors[j].n -= amount;
    if (debtors[i].n === 0) i++;
    if (creditors[j].n === 0) j++;
  }
  return result;
}
export function totals(trip) {
  const spent = trip.expenses.reduce((sum, e) => sum + e.amount, 0);
  return {
    spent,
    remaining: trip.budget ? trip.budget - spent : null,
    perPerson: trip.members.length ? Math.round(spent / trip.members.length) : 0,
  };
}
function validText(value, max, allowEmpty = false) {
  return (
    typeof value === "string" && value.length <= max && (allowEmpty || value.trim().length > 0)
  );
}
function validId(id) {
  return typeof id === "string" && idPattern.test(id);
}
function array(list, max, name) {
  if (!Array.isArray(list) || list.length > max) throw new Error("Invalid " + name + ".");
  if (
    list.some((row) => !row || !validId(row.id)) ||
    new Set(list.map((row) => row.id)).size !== list.length
  )
    throw new Error("Invalid " + name + " identifiers.");
}
export function validateTrip(trip) {
  if (!trip || typeof trip !== "object" || Array.isArray(trip)) throw new Error("Invalid trip.");
  if (
    !validText(trip.title, 100) ||
    !validText(trip.destination, 100) ||
    !currencies.includes(trip.currency) ||
    !validateDate(trip.start) ||
    !validateDate(trip.end) ||
    trip.start > trip.end ||
    !safeInt(trip.budget, 0, maxMoney)
  )
    throw new Error("Check the trip details and dates.");
  array(trip.members, 40, "members");
  array(trip.expenses, 1000, "expenses");
  array(trip.settlements, 1000, "settlements");
  array(trip.itinerary, 1000, "itinerary items");
  if (!trip.members.length || trip.members.some((m) => !validText(m.name, 50)))
    throw new Error("Add at least one named traveler.");
  const ids = new Set(trip.members.map((m) => m.id));
  for (const e of trip.expenses) {
    if (
      !validText(e.title, 100) ||
      !categories.includes(e.category) ||
      !validateDate(e.date) ||
      !ids.has(e.payer) ||
      !safeInt(e.amount, 1, maxMoney) ||
      !Array.isArray(e.shares) ||
      !e.shares.length ||
      e.shares.length > ids.size ||
      e.shares.some((s) => !s || !ids.has(s.member) || !safeInt(s.cents, 0, maxMoney)) ||
      new Set(e.shares.map((s) => s.member)).size !== e.shares.length ||
      e.shares.reduce((sum, s) => sum + s.cents, 0) !== e.amount
    )
      throw new Error("Each expense must have valid participants and shares totaling its amount.");
  }
  for (const p of trip.settlements) {
    if (
      !ids.has(p.from) ||
      !ids.has(p.to) ||
      p.from === p.to ||
      !safeInt(p.amount, 1, maxMoney) ||
      !validateDate(p.date)
    )
      throw new Error("Invalid repayment.");
  }
  for (const item of trip.itinerary) {
    if (
      !validText(item.title, 100) ||
      !validateDate(item.date) ||
      typeof item.time !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time) ||
      !validText(item.location, 100, true) ||
      !validText(item.notes, 500, true)
    )
      throw new Error("Invalid itinerary activity.");
  }
  // Return only known fields; never persist unexpected input.
  return {
    title: trip.title.trim(),
    destination: trip.destination.trim(),
    currency: trip.currency,
    start: trip.start,
    end: trip.end,
    budget: trip.budget,
    members: trip.members.map(({ id, name }) => ({ id, name: name.trim() })),
    expenses: trip.expenses.map(({ id, title, category, date, payer, amount, shares }) => ({
      id,
      title: title.trim(),
      category,
      date,
      payer,
      amount,
      shares: shares.map(({ member, cents }) => ({ member, cents })),
    })),
    settlements: trip.settlements.map(({ id, from, to, amount, date }) => ({
      id,
      from,
      to,
      amount,
      date,
    })),
    itinerary: trip.itinerary.map(({ id, title, date, time, location, notes }) => ({
      id,
      title: title.trim(),
      date,
      time,
      location: location.trim(),
      notes: notes.trim(),
    })),
  };
}
export function sampleTrip() {
  const members = [
    { id: "alex", name: "Alex" },
    { id: "maya", name: "Maya" },
    { id: "jordan", name: "Jordan" },
    { id: "sam", name: "Sam" },
  ];
  const make = (id, title, category, payer, amount, date, who = members.map((m) => m.id)) => ({
    id,
    title,
    category,
    payer,
    amount,
    date,
    shares: equalSplit(amount, who),
  });
  return {
    title: "Montréal weekend",
    destination: "Montréal, Québec",
    currency: "CAD",
    start: "2027-06-18",
    end: "2027-06-21",
    budget: 120000,
    members,
    expenses: [
      make("e1", "Apartment booking", "Stay", "alex", 48000, "2027-06-18"),
      make("e2", "Dinner in Old Montréal", "Food", "maya", 15680, "2027-06-18"),
      make("e3", "Airport taxi", "Transport", "jordan", 6800, "2027-06-18"),
      make("e4", "Museum tickets", "Activities", "sam", 9600, "2027-06-19"),
      make("e5", "Coffee & pastries", "Food", "alex", 3240, "2027-06-19", ["alex", "maya"]),
    ],
    settlements: [],
    itinerary: [
      {
        id: "i1",
        title: "Check in & explore",
        date: "2027-06-18",
        time: "15:00",
        location: "Old Montréal",
        notes: "Drop bags at the apartment.",
      },
      {
        id: "i2",
        title: "Dinner reservation",
        date: "2027-06-18",
        time: "19:00",
        location: "Saint-Paul Street",
        notes: "Table for four.",
      },
      {
        id: "i3",
        title: "Montréal Museum of Fine Arts",
        date: "2027-06-19",
        time: "10:30",
        location: "1380 Sherbrooke St W",
        notes: "Meet in the lobby.",
      },
    ],
  };
}
export function newTrip(title, destination, currency, start, end, budget, names) {
  return validateTrip({
    title,
    destination,
    currency,
    start,
    end,
    budget,
    members: names.map((name) => ({ id: crypto.randomUUID(), name })),
    expenses: [],
    settlements: [],
    itinerary: [],
  });
}
