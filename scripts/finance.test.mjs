import assert from "node:assert/strict";
import test from "node:test";
import {
  ledger,
  totals,
  forecast,
  schedule,
  costs,
  invoice,
  schema,
} from "../src/app/dashboard/model.ts";
const s = schema.parse({
  revision: 0,
  awsMonths: 3,
  googleMonths: 3,
  aws: { "2026-08": 90000, "2026-09": 300, "2026-10": 600, "2026-11": 900 },
  google: { "2026-11": 100 },
  standard: 25,
  replacement: 0,
  target: 0,
  rates: { A: 40, B: 0 },
  starts: {},
  posts: {},
  reasons: {},
  notes: {},
  corrections: {},
  extras: [],
  payments: [],
  lookback: 0,
});
const entry = {
  kind: "rental",
  venue: "C",
  category: "charge",
  amount: 1000,
  fee: 47,
  group: "1",
  date: "2026-11-01",
  order: "one",
};
const rows = (...entries) =>
  ledger({ entries: entries.map((x) => ({ ...entry, ...x })) }, s);
test("rates are applied after fees, losses never share", () => {
  assert.deepEqual(
    rows(
      {},
      { venue: "A", group: "2" },
      { venue: "B", group: "3" },
      { kind: "lost", group: "4" },
    ).map((x) => x.commission),
    [238, 381, 0, 0],
  );
});
test("a later partial and full refund unwind commission, retaining Stripe cost", () => {
  const result = rows(
    {},
    { category: "refund", amount: -500, fee: 0, date: "2026-12-02" },
    { category: "refund", amount: -500, fee: 0, date: "2026-12-03" },
  );
  assert.deepEqual(
    result.map((x) => x.commission),
    [238, -125, -113],
  );
  assert.equal(totals(result).kept, -47);
  assert.equal(totals(result.slice(1)).commission, -238);
});
test("unused hold is neither a refund nor revenue", () => {
  const t = totals(
    rows(
      { amount: 4900 },
      { category: "partial_capture_reversal", amount: -3900, fee: 0 },
    ),
  );
  assert.equal(t.sales, 1000);
  assert.equal(t.commission, 238);
  assert.equal(t.refunds, 0);
});
test("rolling months, actual replacement, and no anomalous-month filter", () => {
  assert.equal(invoice(s.aws, "2026-12", 3).value, 600);
  assert.equal(invoice(s.aws, "2026-11", 3).value, 900);
  assert.equal(costs(s, "2026-12-01", "2026-12-31")[0].cost, 700);
});
test("quarter dates anchor to launch including month ends and paid amounts", () => {
  const q = schedule(
    rows({}),
    { ...s, payments: [{ venue: "C", amount: 100, date: "2027-02-01" }] },
    "C",
    "2026-10-31",
    "2027-02-02",
  );
  assert.equal(q.dueNow, 138);
  assert.equal(q.next, "2027-04-30");
  assert.equal(q.overdue, "2027-01-31");
});
test("gross target excludes future device income and accounts for fees and share", () => {
  assert.equal(
    forecast(rows({}, { kind: "lost", amount: 4900, group: "2" }), 715)
      .required,
    1000,
  );
  assert.equal(forecast([], 100), null);
});
