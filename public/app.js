import {
  sampleTrip,
  newTrip,
  validateTrip,
  currencies,
  categories,
  toCents,
  equalSplit,
  balances,
  suggestPayments,
  totals,
  money,
} from "./core.js";
// The public demo keeps data in this browser. Only a server-backed trip can issue invites.
const localOnly = document.documentElement.hasAttribute("data-local-demo");
const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const uid = () => crypto.randomUUID();
const today = () => new Date().toISOString().slice(0, 10);
const shortDate = (d) =>
  new Intl.DateTimeFormat("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(d + "T00:00:00Z"));
const categoryIcons = {
  Food: "♨",
  Stay: "⌂",
  Transport: "↗",
  Activities: "✧",
  Shopping: "▣",
  Other: "•••",
};
let trip = null,
  key = null,
  version = 0,
  tab = "overview",
  filter = "All",
  modalAction = null,
  saving = false,
  refreshing = false;
const fmt = (c) => money(c, trip.currency);
const name = (id) => trip.members.find((m) => m.id === id)?.name ?? "Unknown";
const loadLocal = () => {
  try {
    const data = JSON.parse(localStorage.getItem("tripsplit-local"));
    if (data) trip = validateTrip(data);
  } catch {}
};
const storeLocal = () => {
  try {
    localStorage.setItem("tripsplit-local", JSON.stringify(trip));
  } catch {}
};
function announce(text, error = false) {
  $(trip ? "toast" : "welcome-toast").innerHTML = text
    ? '<div class="notice ' + (error ? "error" : "") + '">' + esc(text) + "</div>"
    : "";
}
const initials = (s) =>
  s
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase() || "")
    .join("");
const avatar = (id) =>
  '<span class="avatar av' +
  (Math.max(
    0,
    trip.members.findIndex((m) => m.id === id),
  ) %
    4) +
  '">' +
  esc(initials(name(id))) +
  "</span>";
const action = (label, cmd, id = "", cls = "ghost") =>
  '<button type="button" class="button ' +
  cls +
  '" data-action="' +
  cmd +
  '" data-id="' +
  esc(id) +
  '">' +
  esc(label) +
  "</button>";
const textBtn = (label, cmd, id, remove = false) =>
  '<button type="button" class="text-btn ' +
  (remove ? "remove" : "") +
  '" data-action="' +
  cmd +
  '" data-id="' +
  esc(id) +
  '">' +
  label +
  "</button>";
function modal(title, fields, handler, button = "Save") {
  $("modal-title").textContent = title;
  $("modal-fields").innerHTML = fields;
  $("modal-error").textContent = "";
  $("save-modal").textContent = button;
  $("save-modal").hidden = false;
  modalAction = handler;
  $("modal").showModal();
}
function closeModal() {
  if (saving) return;
  $("modal").close();
  modalAction = null;
}
const field = (label, id, value = "", type = "text", extra = "") =>
  "<label>" +
  label +
  '<input name="' +
  id +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  extra +
  " required></label>";
const select = (label, id, options, current) =>
  "<label>" +
  label +
  '<select name="' +
  id +
  '">' +
  options
    .map(
      ([v, t]) =>
        '<option value="' +
        esc(v) +
        '"' +
        (v === current ? " selected" : "") +
        ">" +
        esc(t) +
        "</option>",
    )
    .join("") +
  "</select></label>";
const amountField = (label, id, value) =>
  field(label, id, value, "number", 'min="0.01" max="1000000" step="0.01" inputmode="decimal"');
function fdata(form) {
  return Object.fromEntries(new FormData(form));
}
function update(fn) {
  const next = structuredClone(trip);
  fn(next);
  return save(next);
}
async function request(method, data = null) {
  const headers = { "Content-Type": "application/json" };
  if (key) headers.Authorization = "Bearer " + key;
  const r = await fetch("/api/trips", {
    method,
    headers,
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  const body = await r.json();
  if (!r.ok) {
    const error = new Error(body.error || "Request failed.");
    error.status = r.status;
    throw error;
  }
  return body;
}
async function save(next) {
  const valid = validateTrip(next);
  if (key) {
    try {
      const out = await request("PUT", { trip: valid, version });
      trip = out.trip;
      version = out.version;
    } catch (e) {
      if (e.status === 409) {
        await sync(true);
        throw new Error(
          "Another traveler saved a change. Your edit was not applied. Close this form and try again.",
        );
      }
      throw e;
    }
  } else {
    trip = valid;
    storeLocal();
  }
  render();
}
async function sync(force = false) {
  if (!key || refreshing || (!force && (saving || $("modal").open))) return;
  refreshing = true;
  const refreshKey = key;
  try {
    const out = await request("GET");
    if (key !== refreshKey) return;
    if (out.version > version) {
      trip = validateTrip(out.trip);
      version = out.version;
      render();
    }
    $("sync-status").textContent = "Shared trip · Synced";
  } catch (e) {
    $("sync-status").textContent = "Sync unavailable";
    if (force) announce(e.message, true);
  } finally {
    refreshing = false;
  }
}
function changeTab(next) {
  tab = next;
  filter = "All";
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}
function balanceRows() {
  const b = balances(trip);
  return trip.members
    .map((m) => {
      const n = b[m.id];
      return (
        '<div class="balance-row">' +
        avatar(m.id) +
        '<div class="balance-name">' +
        esc(m.name) +
        "<small>" +
        (n > 0 ? "Gets back" : n < 0 ? "Owes" : "All settled") +
        '</small></div><span class="amount ' +
        (n > 0 ? "positive" : n < 0 ? "negative" : "zero") +
        '">' +
        fmt(Math.abs(n)) +
        "</span></div>"
      );
    })
    .join("");
}
function payments() {
  const list = suggestPayments(balances(trip));
  return list.length
    ? list
        .map(
          (p) =>
            '<div class="payment">' +
            avatar(p.from) +
            '<div class="payment-person">' +
            esc(name(p.from)) +
            ' <span class="label-small">pays</span> ' +
            esc(name(p.to)) +
            '<small>Suggested repayment</small></div><span class="amount">' +
            fmt(p.amount) +
            "</span>" +
            action("Record paid", "settle", p.from + "|" + p.to + "|" + p.amount) +
            "</div>",
        )
        .join("")
    : '<p class="empty">Everyone is settled up!</p>';
}
function expenseRows(list, edit = false) {
  return list.length
    ? list
        .map(
          (e) =>
            '<div class="expense-row"><span class="category-icon">' +
            esc(categoryIcons[e.category]) +
            '</span><div><div class="expense-title">' +
            esc(e.title) +
            '</div><div class="expense-meta">' +
            esc(e.category) +
            " · Paid by " +
            esc(name(e.payer)) +
            " · " +
            shortDate(e.date) +
            '</div></div><div class="right"><span class="amount">' +
            fmt(e.amount) +
            "</span>" +
            (edit
              ? '<div class="row-actions">' +
                textBtn("Edit", "edit-expense", e.id) +
                textBtn("Delete", "delete-expense", e.id, true) +
                "</div>"
              : "") +
            "</div></div>",
        )
        .join("")
    : '<p class="empty">No expenses yet.</p>';
}
const panel = (title, body, buttons = "", subtitle = "") =>
  '<section class="panel"><div class="panel-head"><div><h2>' +
  title +
  "</h2>" +
  (subtitle ? "<p>" + subtitle + "</p>" : "") +
  "</div>" +
  buttons +
  "</div>" +
  body +
  "</section>";
function overview() {
  const t = totals(trip),
    pct = trip.budget ? Math.max(0, Math.min(100, (t.spent / trip.budget) * 100)) : 0;
  const categoryRows = categories
    .map((c) => [
      c,
      trip.expenses.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0),
    ])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  return (
    '<section class="cards"><article class="metric highlight"><div class="label">Total spent</div><strong>' +
    fmt(t.spent) +
    "</strong><small>" +
    trip.expenses.length +
    ' shared expenses</small></article><article class="metric"><div class="label">Cost per person</div><strong>' +
    fmt(t.perPerson) +
    "</strong><small>Average across " +
    trip.members.length +
    ' travelers</small></article><article class="metric"><div class="label">Budget remaining</div><strong>' +
    (trip.budget ? fmt(t.remaining) : "Not set") +
    "</strong><small>" +
    (trip.budget ? "of " + fmt(trip.budget) : "Set a budget in trip settings") +
    '</small></article></section><div class="grid-overview"><div><div>' +
    panel(
      "Trip budget",
      '<div class="budget-line"><strong>' +
        fmt(t.spent) +
        "</strong><span>" +
        (trip.budget ? fmt(trip.budget) : "No target") +
        '</span></div><div class="progress" role="progressbar" aria-label="Budget used" aria-valuenow="' +
        Math.round(pct) +
        '" aria-valuemin="0" aria-valuemax="100"><div class="fill" style="width:' +
        pct +
        '%"></div></div><div class="budget-line"><span>' +
        (trip.budget
          ? Math.round((t.spent / trip.budget) * 100) + "% used"
          : "Set a spending target") +
        "</span><span>" +
        (t.remaining !== null && t.remaining < 0 ? "Over budget" : "") +
        "</span></div>",
      action("Edit budget", "settings"),
    ) +
    '</div><div class="section-gap">' +
    panel(
      "Recent expenses",
      expenseRows(
        [...trip.expenses]
          .reverse()
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 5),
      ),
      action("View all", "go-expenses"),
    ) +
    '</div><div class="section-gap">' +
    panel(
      "Spending breakdown",
      categoryRows.length
        ? categoryRows
            .map(
              ([c, n]) =>
                '<div class="category-line"><span>' +
                esc(c) +
                '</span><div class="progress"><div class="fill" style="width:' +
                (n / t.spent) * 100 +
                '%"></div></div><span class="amount">' +
                fmt(n) +
                "</span></div>",
            )
            .join("")
        : '<p class="empty">Add an expense to see your breakdown.</p>',
    ) +
    "</div></div><div>" +
    panel("Balances", balanceRows(), "", "Who owes and who gets money back") +
    '<div class="section-gap">' +
    panel("Settle up", payments(), "", "Suggested transfers to clear balances") +
    "</div></div></div>"
  );
}
function expenses() {
  const list = [...trip.expenses]
    .reverse()
    .filter((e) => filter === "All" || e.category === filter)
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    panel(
      "Expenses",
      '<div class="tab-bar">' +
        ["All", ...categories]
          .map(
            (c) =>
              '<button class="chip ' +
              (c === filter ? "active" : "") +
              '" data-action="filter" data-id="' +
              esc(c) +
              '">' +
              esc(c) +
              "</button>",
          )
          .join("") +
        "</div>" +
        expenseRows(list, true),
      action("Export CSV", "export"),
      "Track everything the group has paid.",
    ) +
    '<div class="section-gap">' +
    panel(
      "Repayments",
      trip.settlements.length
        ? trip.settlements
            .map(
              (p) =>
                '<div class="repayment"><span>' +
                esc(name(p.from)) +
                " paid " +
                esc(name(p.to)) +
                '<small class="label-small"> · ' +
                shortDate(p.date) +
                '</small></span><span class="amount">' +
                fmt(p.amount) +
                " " +
                textBtn("Undo", "delete-settlement", p.id, true) +
                "</span></div>",
            )
            .join("")
        : '<p class="empty">No repayments recorded.</p>',
      action("Record repayment", "repayment"),
    ) +
    "</div>"
  );
}
function itinerary() {
  const items = [...trip.itinerary].sort((a, b) =>
    (a.date + a.time).localeCompare(b.date + b.time),
  );
  let last = "";
  return panel(
    "Itinerary",
    items.length
      ? items
          .map((i) => {
            const day =
              i.date === last ? "" : '<div class="day-label">' + shortDate(i.date) + "</div>";
            last = i.date;
            return (
              day +
              '<div class="activity-row"><span class="activity-time">' +
              esc(i.time) +
              '</span><div class="details"><strong>' +
              esc(i.title) +
              "</strong><small>" +
              esc(i.location) +
              "</small>" +
              (i.notes ? "<small>" + esc(i.notes) + "</small>" : "") +
              '</div><div class="row-actions">' +
              textBtn("Edit", "edit-activity", i.id) +
              textBtn("Delete", "delete-activity", i.id, true) +
              "</div></div>"
            );
          })
          .join("")
      : '<p class="empty">Nothing planned yet. Add your first activity.</p>',
    action("Add activity", "activity"),
    "Keep your group on the same schedule.",
  );
}
function travelers() {
  const b = balances(trip);
  return (
    panel(
      "Travelers",
      '<div class="traveler-grid">' +
        trip.members
          .map(
            (m) =>
              '<article class="traveler-card"><div class="top">' +
              avatar(m.id) +
              "<strong>" +
              esc(m.name) +
              '</strong></div><span class="label-small">' +
              (b[m.id] > 0 ? "Gets back" : b[m.id] < 0 ? "Owes" : "Settled") +
              '</span><div class="amount ' +
              (b[m.id] > 0 ? "positive" : b[m.id] < 0 ? "negative" : "zero") +
              '">' +
              fmt(Math.abs(b[m.id])) +
              '</div><div class="row-actions">' +
              textBtn("Rename", "edit-member", m.id) +
              textBtn("Remove", "delete-member", m.id, true) +
              "</div></article>",
          )
          .join("") +
        "</div>",
      action("Add traveler", "member"),
      "Everyone included in this trip.",
    ) +
    '<div class="section-gap">' +
    panel("Settle up", payments()) +
    "</div>"
  );
}
function render() {
  const hasTrip = Boolean(trip);
  $("welcome").hidden = hasTrip;
  $("trip-shell").hidden = !hasTrip;
  $("trip-actions").hidden = !hasTrip;
  if (!hasTrip) return;
  $("side-title").textContent = trip.title;
  $("side-destination").textContent = trip.destination;
  $("trip-title").textContent = trip.title;
  $("trip-meta").textContent = (key ? "SHARED TRIP" : "GROUP TRIP") + " · " + trip.currency;
  $("trip-dates").textContent =
    trip.destination + " · " + shortDate(trip.start) + " – " + shortDate(trip.end);
  $("sync-status").textContent = key
    ? "Shared trip · Synced"
    : localOnly
      ? "Demo · This device"
      : "Local trip";
  document.querySelectorAll("[data-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
    b.setAttribute("aria-current", b.dataset.tab === tab ? "page" : "false");
  });
  $("hero-actions").innerHTML =
    '<button class="button ghost mobile-settings" data-action="settings">Trip settings</button>' +
    action(
      tab === "itinerary" ? "Add activity" : tab === "travelers" ? "Add traveler" : "Add expense",
      tab === "itinerary" ? "activity" : tab === "travelers" ? "member" : "expense",
      "",
      "primary",
    );
  $("content").innerHTML = { overview, expenses, itinerary, travelers }[tab]();
}
function tripFields(t, brandNew = false) {
  return (
    field("Trip name", "title", t.title || "", "text", 'maxlength="100"') +
    field("Destination", "destination", t.destination || "", "text", 'maxlength="100"') +
    '<div class="form-grid">' +
    field("Start date", "start", t.start || today(), "date") +
    field("End date", "end", t.end || today(), "date") +
    '</div><div class="form-grid">' +
    select(
      "Currency",
      "currency",
      currencies.map((c) => [c, c]),
      t.currency || "CAD",
    ) +
    field(
      "Group budget (optional)",
      "budget",
      t.budget ? (t.budget / 100).toFixed(2) : "0",
      "number",
      'min="0" max="1000000" step="0.01" inputmode="decimal"',
    ) +
    "</div>" +
    (brandNew
      ? '<label>Travelers (comma-separated)<input name="names" placeholder="Alex, Maya, Jordan" required maxlength="500"></label>'
      : "")
  );
}
function parseBudget(x) {
  return Number(x) === 0 ? 0 : toCents(x);
}
function openNew() {
  modal(
    "Create a trip",
    tripFields({ currency: "CAD" }, true) +
      (trip ? '<p class="help">A new local trip replaces the previous local draft.</p>' : ""),
    async (f) => {
      const d = fdata(f);
      const names = d.names
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
      trip = newTrip(
        d.title,
        d.destination,
        d.currency,
        d.start,
        d.end,
        parseBudget(d.budget),
        names,
      );
      key = null;
      version = 0;
      history.replaceState(null, "", location.pathname);
      storeLocal();
      changeTab("overview");
      announce(
        localOnly ? "Trip saved on this device." : "Trip created. Share it when you're ready.",
      );
    },
    "Create trip",
  );
}
function editSettings() {
  modal("Trip settings", tripFields(trip), async (f) => {
    const d = fdata(f);
    await update((t) => {
      if (t.currency !== d.currency && (t.expenses.length || t.settlements.length))
        throw new Error("Currency cannot be changed after expenses or payments are recorded.");
      Object.assign(t, {
        title: d.title,
        destination: d.destination,
        currency: d.currency,
        start: d.start,
        end: d.end,
        budget: parseBudget(d.budget),
      });
    });
    announce("Trip settings saved.");
  });
}
function openExpense(id = "") {
  const old = trip.expenses.find((e) => e.id === id),
    checked = new Set(old ? old.shares.map((s) => s.member) : trip.members.map((m) => m.id));
  const equal = old
    ? JSON.stringify(old.shares.map((s) => [s.member, s.cents]).sort()) ===
      JSON.stringify(
        equalSplit(old.amount, [...checked])
          .map((s) => [s.member, s.cents])
          .sort(),
      )
    : true;
  const content =
    field("Description", "title", old?.title || "", "text", 'maxlength="100"') +
    '<div class="form-grid">' +
    amountField(
      "Amount (" + trip.currency + ")",
      "amount",
      old ? (old.amount / 100).toFixed(2) : "",
    ) +
    select(
      "Category",
      "category",
      categories.map((c) => [c, c]),
      old?.category || "Food",
    ) +
    '</div><div class="form-grid">' +
    select(
      "Paid by",
      "payer",
      trip.members.map((m) => [m.id, m.name]),
      old?.payer || trip.members[0].id,
    ) +
    field("Date", "date", old?.date || trip.start, "date") +
    "</div>" +
    select(
      "Split method",
      "method",
      [
        ["equal", "Split equally"],
        ["custom", "Exact amounts"],
      ],
      equal ? "equal" : "custom",
    ) +
    '<div id="split-controls"></div>';
  modal(old ? "Edit expense" : "Add expense", content, async (f) => {
    const d = fdata(f),
      amount = toCents(d.amount);
    let shares;
    if (d.method === "equal")
      shares = equalSplit(
        amount,
        [...f.querySelectorAll('input[name="member"]:checked')].map((x) => x.value),
      );
    else {
      shares = trip.members
        .map((m) => ({
          member: m.id,
          cents:
            f.elements["share_" + m.id].value.trim() === "" ||
            Number(f.elements["share_" + m.id].value) === 0
              ? 0
              : toCents(f.elements["share_" + m.id].value),
        }))
        .filter((s) => s.cents > 0);
      if (shares.reduce((n, s) => n + s.cents, 0) !== amount)
        throw new Error("Exact amounts must add up to the expense total.");
    }
    const e = {
      id: old?.id || uid(),
      title: d.title,
      amount,
      payer: d.payer,
      date: d.date,
      category: d.category,
      shares,
    };
    await update((t) => {
      if (old) t.expenses = t.expenses.map((x) => (x.id === old.id ? e : x));
      else t.expenses.push(e);
    });
    announce(old ? "Expense updated." : "Expense added.");
  });
  function splitControls() {
    const custom = $("modal-form").elements.method.value === "custom";
    $("split-controls").innerHTML = custom
      ? '<p class="help">Enter each traveler’s exact share. Leave others at zero.</p>' +
        trip.members
          .map(
            (m) =>
              '<div class="custom-share"><label for="share-' +
              esc(m.id) +
              '">' +
              esc(m.name) +
              '</label><input id="share-' +
              esc(m.id) +
              '" name="share_' +
              esc(m.id) +
              '" aria-label="Share for ' +
              esc(m.name) +
              '" type="number" min="0" max="1000000" step="0.01" inputmode="decimal" value="' +
              ((old?.shares.find((s) => s.member === m.id)?.cents ?? 0) / 100).toFixed(2) +
              '"></div>',
          )
          .join("")
      : '<p class="help">Split between selected travelers</p><div class="check-grid">' +
        trip.members
          .map(
            (m) =>
              '<label><input type="checkbox" name="member" value="' +
              esc(m.id) +
              '"' +
              (checked.has(m.id) ? " checked" : "") +
              ">" +
              esc(m.name) +
              "</label>",
          )
          .join("") +
        "</div>";
  }
  $("modal-form").elements.method.addEventListener("change", splitControls);
  splitControls();
}
function openActivity(id = "") {
  const item = trip.itinerary.find((i) => i.id === id);
  modal(
    item ? "Edit activity" : "Add activity",
    field("Activity", "title", item?.title || "", "text", 'maxlength="100"') +
      '<div class="form-grid">' +
      field("Date", "date", item?.date || trip.start, "date") +
      field("Time", "time", item?.time || "10:00", "time") +
      '</div><label>Location<input name="location" maxlength="100" value="' +
      esc(item?.location || "") +
      '"></label><label>Notes<textarea name="notes" maxlength="500">' +
      esc(item?.notes || "") +
      "</textarea></label>",
    async (f) => {
      const d = fdata(f);
      await update((t) => {
        const next = { ...d, id: item?.id || uid() };
        if (item) t.itinerary = t.itinerary.map((x) => (x.id === id ? next : x));
        else t.itinerary.push(next);
      });
      announce("Itinerary saved.");
    },
  );
}
function openMember(id = "") {
  const member = trip.members.find((m) => m.id === id);
  modal(
    member ? "Rename traveler" : "Add traveler",
    field("Name", "name", member?.name || "", "text", 'maxlength="50"'),
    async (f) => {
      const d = fdata(f);
      await update((t) => {
        if (member) t.members = t.members.map((x) => (x.id === id ? { ...x, name: d.name } : x));
        else t.members.push({ id: uid(), name: d.name });
      });
      announce("Traveler saved.");
    },
  );
}
function openRepayment(id = "") {
  let [from, to, amount] = id.split("|");
  from = from || trip.members[0]?.id;
  to = to || trip.members[1]?.id;
  if (trip.members.length < 2) {
    announce("Add another traveler first.", true);
    return;
  }
  modal(
    "Record repayment",
    select(
      "Paid by",
      "from",
      trip.members.map((m) => [m.id, m.name]),
      from,
    ) +
      select(
        "Paid to",
        "to",
        trip.members.map((m) => [m.id, m.name]),
        to,
      ) +
      amountField(
        "Amount (" + trip.currency + ")",
        "amount",
        amount ? (Number(amount) / 100).toFixed(2) : "",
      ) +
      field("Date", "date", today(), "date") +
      '<p class="help">Record a payment that already happened. TripSplit does not move money.</p>',
    async (f) => {
      const d = fdata(f);
      await update((t) =>
        t.settlements.push({
          id: uid(),
          from: d.from,
          to: d.to,
          amount: toCents(d.amount),
          date: d.date,
        }),
      );
      announce("Repayment recorded.");
    },
  );
}
async function share() {
  if (localOnly) return;
  if (!key) {
    modal(
      "Share this trip",
      '<p class="help">Create a shared copy on the server. Anyone with the private invite link can view and edit the trip. Share it only with your travel group.</p>',
      async () => {
        const out = await request("POST", { trip });
        key = out.key;
        version = out.version;
        trip = out.trip;
        history.replaceState(null, "", "#trip=" + key);
        render();
        announce("Shared trip created. Use Share trip again to copy the invite.");
      },
      "Create invite",
    );
  } else {
    const link = location.origin + location.pathname + "#trip=" + key;
    modal(
      "Invite travelers",
      '<p class="help">Anyone with this link can view and edit the trip. Keep it within your travel group.</p><label>Invite link<input readonly id="invite-link" value="' +
        esc(link) +
        '"></label>',
      async () => {
        const input = $("invite-link");
        try {
          await navigator.clipboard.writeText(input.value);
          announce("Invite link copied.");
        } catch {
          input.select();
          throw new Error("Copy the selected link manually.");
        }
      },
      "Copy link",
    );
  }
}
function csv() {
  const quote = (v) => {
    let s = String(v ?? "");
    if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const rows = [
    ["Description", "Category", "Date", "Paid by", "Amount", "Currency"],
    ...trip.expenses.map((e) => [
      e.title,
      e.category,
      e.date,
      name(e.payer),
      (e.amount / 100).toFixed(2),
      trip.currency,
    ]),
  ];
  const blob = new Blob([rows.map((r) => r.map(quote).join(",")).join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "tripsplit-expenses.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function openSample() {
  if (
    trip &&
    !confirm(
      "Open the sample trip? Your local draft will be replaced. Shared trips remain accessible through their invite links.",
    )
  )
    return;
  key = null;
  version = 0;
  trip = sampleTrip();
  history.replaceState(null, "", location.pathname);
  storeLocal();
  changeTab("overview");
  announce("");
}
async function handle(cmd, id) {
  if (cmd === "expense" || cmd === "edit-expense") openExpense(id);
  else if (cmd === "activity" || cmd === "edit-activity") openActivity(id);
  else if (cmd === "member" || cmd === "edit-member") openMember(id);
  else if (cmd === "repayment" || cmd === "settle") openRepayment(id);
  else if (cmd === "settings") editSettings();
  else if (cmd === "go-expenses") changeTab("expenses");
  else if (cmd === "filter") {
    filter = id;
    render();
  } else if (cmd === "export") csv();
  else if (cmd === "reset") openSample();
  else if (cmd.startsWith("delete-")) {
    const kind = cmd.slice(7),
      fieldName = {
        expense: "expenses",
        activity: "itinerary",
        member: "members",
        settlement: "settlements",
      }[kind];
    if (
      kind === "member" &&
      (trip.members.length === 1 ||
        trip.expenses.some((e) => e.payer === id || e.shares.some((s) => s.member === id)) ||
        trip.settlements.some((p) => p.from === id || p.to === id))
    ) {
      announce("Remove this traveler's expenses and repayments before removing them.", true);
      return;
    }
    if (confirm(kind === "settlement" ? "Undo this repayment?" : "Remove this " + kind + "?")) {
      await update((t) => {
        t[fieldName] = t[fieldName].filter((x) => x.id !== id);
      });
      announce("Removed successfully.");
    }
  }
}
$("nav").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]");
  if (b) changeTab(b.dataset.tab);
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  try {
    await handle(b.dataset.action, b.dataset.id || "");
  } catch (err) {
    announce(err.message, true);
  }
});
$("new-trip").addEventListener("click", openNew);
$("welcome-create").addEventListener("click", openNew);
$("welcome-sample").addEventListener("click", openSample);
$("share").addEventListener("click", share);
$("close-modal").addEventListener("click", closeModal);
$("cancel-modal").addEventListener("click", closeModal);
$("modal").addEventListener("cancel", (e) => {
  if (saving) e.preventDefault();
});
$("modal-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (saving || !modalAction) return;
  saving = true;
  $("save-modal").disabled = true;
  $("modal-error").textContent = "";
  try {
    await modalAction(e.currentTarget);
    $("modal").close();
    modalAction = null;
  } catch (err) {
    $("modal-error").textContent = err.message;
  } finally {
    saving = false;
    $("save-modal").disabled = false;
  }
});
async function init() {
  loadLocal();
  if (localOnly) {
    $("share").hidden = true;
    $("welcome")
      .querySelector(".welcome-note")
      .insertAdjacentHTML(
        "afterend",
        '<p class="welcome-note">This demo saves trips on this device. Group invites need the Node.js server.</p>',
      );
  }
  const match = !localOnly && location.hash.match(/^#trip=([A-Za-z0-9_-]{43})$/);
  if (match) {
    key = match[1];
    try {
      const out = await request("GET");
      trip = validateTrip(out.trip);
      version = out.version;
    } catch (e) {
      key = null;
      history.replaceState(null, "", location.pathname);
      announce("Could not open invite: " + e.message, true);
    }
  }
  render();
  if (!localOnly) setInterval(() => sync(), 4000);
}
init();
