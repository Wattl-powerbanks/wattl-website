// Local, read-only reporting process. The web server never needs these credentials.
import mysql from "mysql2/promise";
import { DateTime } from "luxon";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
const zone = "Australia/Sydney",
  start = "2026-10-01";
const from = DateTime.fromISO(start, { zone }).minus({ days: 45 });
const now = DateTime.now().setZone(zone);
const local = async (name) =>
  (await readFile(process.env.HOME + "/" + name, "utf8")).trim();
const key = await local(".wattl_stripe_ro");
const password = (await local(".wattl_ro.cnf"))
  .match(/^password\s*=\s*(.+)$/m)?.[1]
  .trim()
  .replace(/^['"]|['"]$/g, "");
async function list(resource) {
  const rows = [];
  const params = new URLSearchParams({
    limit: "100",
    "created[gte]": String(from.toUnixInteger()),
    "created[lt]": String(now.toUnixInteger()),
  });
  for (;;) {
    const res = await fetch(
      "https://api.stripe.com/v1/" + resource + "?" + params,
      {
        headers: { Authorization: "Bearer " + key },
        signal: AbortSignal.timeout(30000),
      },
    );
    if (!res.ok) throw Error(resource + " HTTP " + res.status);
    const page = await res.json();
    rows.push(...page.data);
    if (!page.has_more) return rows;
    params.set("starting_after", page.data.at(-1).id);
  }
}
const db = await mysql.createConnection({
  host: "127.0.0.1",
  port: 13306,
  user: "reporting_ro",
  password,
  database: "vs_charge",
  dateStrings: true,
  bigNumberStrings: true,
  supportBigNumbers: true,
});
await db.query("SET SESSION TRANSACTION READ ONLY");
const [orders] = await db.execute(
  `SELECT o.order_number,o.rent_site_name venue,o.using_status outcome,o.create_time,o.pay_number,s.pay_number security_ref
 FROM vl_baby_order o LEFT JOIN vl_baby_security_order s ON s.id=o.security_order_id AND s.tenant_id=1
 WHERE o.tenant_id=1 AND o.del_flag=0 AND o.using_status IS NOT NULL AND o.create_time>=? ORDER BY o.create_time`,
  [from.toUTC().toFormat("yyyy-MM-dd HH:mm:ss")],
);
await db.end();
const aliases = JSON.parse(
  await readFile(".env.finance/aliases.json", "utf8").catch((error) => {
    if (error.code === "ENOENT") return "{}";
    throw error;
  }),
);
const refs = new Map(),
  rentals = [];
for (const o of orders) {
  if (!o.venue || /test|测试/i.test(o.venue)) continue;
  if (Object.hasOwn(aliases, o.venue)) o.venue = aliases[o.venue];
  o.id = createHash("sha256").update(o.order_number).digest("hex").slice(0, 24);
  for (const ref of [o.order_number, o.pay_number, o.security_ref])
    if (ref) refs.set(ref, o);
  const date = DateTime.fromSQL(o.create_time, { zone: "utc" })
    .setZone(zone)
    .toISODate();
  if (date >= start)
    rentals.push({
      date,
      id: o.id,
      venue: o.venue,
      outcome: Number(o.outcome),
    });
}
const [balance, charges, refunds] = await Promise.all(
  ["balance_transactions", "charges", "refunds"].map(list),
);
const index = (rows) => new Map(rows.map((x) => [x.id, x]));
const cm = index(charges),
  rm = index(refunds);
const entries = [];
for (const b of balance.reverse()) {
  const category = b.reporting_category;
  if (category.startsWith("payout")) continue;
  if (b.currency !== "aud") throw Error("Currency needs review");
  const refund = rm.get(b.source);
  const c = cm.get(refund?.charge || b.source);
  const o = refs.get(c?.metadata?.orderNumber) || refs.get(c?.payment_intent);
  const payment = [
    "charge",
    "partial_capture_reversal",
    "refund",
    "refund_failure",
  ].includes(category);
  const kind = !payment
    ? "other"
    : !o
      ? "review"
      : [2, 3, 4].includes(Number(o.outcome))
        ? "lost"
        : "rental";
  entries.push({
    date: DateTime.fromSeconds(b.created, { zone }).toISODate(),
    id: b.id,
    group: c?.id || refund?.charge || b.source || b.id,
    order: o?.id || "",
    venue: o?.venue || "",
    kind,
    category,
    amount: b.amount,
    fee: b.fee,
    reason: refund?.reason || "",
    refund: refund?.id || "",
  });
}
const snapshot = JSON.stringify({
  start,
  updated: now.toISO(),
  entries,
  rentals,
});
await mkdir(".env.finance", { recursive: true, mode: 0o700 });
await writeFile(".env.finance/snapshot.tmp", snapshot, { mode: 0o600 });
await rename(".env.finance/snapshot.tmp", ".env.finance/snapshot.json");
console.log(
  "Synced",
  rentals.length,
  "rentals and",
  entries.length,
  "ledger entries",
);
