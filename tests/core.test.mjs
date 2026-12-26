import { test } from "node:test";
import assert from "node:assert/strict";
import {
  equalSplit,
  balances,
  suggestPayments,
  totals,
  toCents,
  validateTrip,
  sampleTrip,
  newTrip,
  validateDate,
} from "../public/core.js";
test("cent conversion rejects invalid, negative and excess precision", () => {
  assert.equal(toCents("12.34"), 1234);
  assert.equal(toCents("0.01"), 1);
  assert.equal(toCents("12"), 1200);
  for (const n of ["0", "-1", "1.234", "abc", "1e2", "Infinity", "1000000.01"])
    assert.throws(() => toCents(n));
});
test("equal split preserves every cent and assigns remainder deterministically", () => {
  assert.deepEqual(equalSplit(100, ["c", "a", "b"]), [
    { member: "a", cents: 34 },
    { member: "b", cents: 33 },
    { member: "c", cents: 33 },
  ]);
  assert.throws(() => equalSplit(100, []));
  assert.throws(() => equalSplit(100, ["a", "a"]));
  for (let n = 1; n < 40; n++)
    for (let amt = 1; amt < 100; amt += 7) {
      const split = equalSplit(
        amt,
        Array.from({ length: n }, (_, i) => "m" + i),
      );
      assert.equal(
        split.reduce((s, x) => s + x.cents, 0),
        amt,
      );
      assert.ok(
        Math.max(...split.map((x) => x.cents)) - Math.min(...split.map((x) => x.cents)) <= 1,
      );
    }
});
test("all balances sum to zero and suggested transfers settle them exactly", () => {
  const trip = sampleTrip();
  const original = balances(trip);
  assert.equal(
    Object.values(original).reduce((s, n) => s + n, 0),
    0,
  );
  const transfers = suggestPayments(original);
  trip.settlements = transfers.map((x, i) => ({ ...x, id: "p" + i, date: trip.start }));
  assert.deepEqual(Object.values(balances(trip)), [0, 0, 0, 0]);
  assert.deepEqual(suggestPayments(balances(trip)), []);
});
test("payer included in split is credited only for the other travelers", () => {
  const t = newTrip("Trip", "City", "CAD", "2027-05-01", "2027-05-02", 20000, ["A", "B"]);
  const [a, b] = t.members.map((m) => m.id);
  t.expenses.push({
    id: "e",
    title: "Dinner",
    date: t.start,
    category: "Food",
    payer: a,
    amount: 12000,
    shares: [
      { member: a, cents: 4000 },
      { member: b, cents: 8000 },
    ],
  });
  assert.deepEqual(balances(t), { [a]: 8000, [b]: -8000 });
  assert.deepEqual(suggestPayments(balances(t)), [{ from: b, to: a, amount: 8000 }]);
  assert.equal(totals(t).remaining, 8000);
  assert.equal(totals(t).perPerson, 6000);
});
test("validation rejects mismatched shares, unknown payers and bogus dates", () => {
  const t = sampleTrip();
  assert.deepEqual(validateTrip(t), t);
  const a = structuredClone(t);
  a.expenses[0].shares[0].cents++;
  assert.throws(() => validateTrip(a));
  const b = structuredClone(t);
  b.expenses[0].payer = "unknown";
  assert.throws(() => validateTrip(b));
  const c = structuredClone(t);
  c.start = "2027-02-30";
  assert.throws(() => validateTrip(c));
  assert.equal(validateDate("2028-02-29"), true);
  assert.equal(validateDate("2027-02-29"), false);
});
test("validation rejects duplicate member ids, self repayments and invalid times", () => {
  const a = sampleTrip();
  a.members.push(a.members[0]);
  assert.throws(() => validateTrip(a));
  const b = sampleTrip();
  b.settlements.push({ id: "p", from: "alex", to: "alex", amount: 101, date: b.start });
  assert.throws(() => validateTrip(b));
  const c = sampleTrip();
  c.itinerary[0].time = "25:00";
  assert.throws(() => validateTrip(c));
});
test("validation removes extra fields and handles literal markup safely as data", () => {
  const t = sampleTrip();
  t.title = "<img src=x onerror=alert(1)>";
  t.injected = "ignored";
  const v = validateTrip(t);
  assert.equal(v.title, t.title);
  assert.equal(v.injected, undefined);
});

test("new trips contain only user-provided travelers and no demo activity", () => {
  const t = newTrip("Toronto weekend", "Toronto", "CAD", "2027-07-01", "2027-07-03", 100000, [
    "Alex",
    "Maya",
    "Jordan",
    "Sam",
  ]);
  assert.equal(t.title, "Toronto weekend");
  assert.deepEqual(
    t.members.map((m) => m.name),
    ["Alex", "Maya", "Jordan", "Sam"],
  );
  assert.equal(new Set(t.members.map((m) => m.id)).size, 4);
  assert.deepEqual([t.expenses, t.settlements, t.itinerary], [[], [], []]);
  assert.equal(totals(t).remaining, 100000);
  assert.equal(totals(t).spent, 0);
});
