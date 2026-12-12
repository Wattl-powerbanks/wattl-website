import { DateTime } from "luxon";
import { z } from "zod";
export const zone = "Australia/Sydney";
export const date = (s: string) => DateTime.fromISO(s, { zone });
export const money = (v: number) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(
    v / 100,
  );
const cents = z.number().int().min(0).max(1e10);
const rate = z.number().min(0).max(100);
const key = z
  .string()
  .min(1)
  .max(150)
  .refine((x) => !(x in Object.prototype));
const day = z.iso.date();
const month = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/);
export const schema = z.object({
  revision: z.number().int().nonnegative(),
  awsMonths: z.number().int().min(1).max(12),
  googleMonths: z.number().int().min(1).max(12),
  aws: z.record(month, cents),
  google: z.record(month, cents),
  replacement: cents,
  target: cents,
  standard: rate,
  rates: z.record(key, rate),
  starts: z.record(key, day),
  posts: z.record(key, day),
  notes: z.record(key, z.string().max(600)),
  reasons: z.record(key, z.string().max(300)),
  corrections: z.record(
    key,
    z.object({ kind: z.enum(["rental", "lost", "review"]), venue: key }),
  ),
  payments: z.array(
    z.object({
      venue: key,
      date: day,
      amount: cents.positive(),
      note: z.string().max(200),
    }),
  ),
  extras: z.array(
    z.object({ label: key, date: day, amount: cents, monthly: z.boolean() }),
  ),
  lookback: z.number().int().min(0).max(365),
});
export type Settings = z.infer<typeof schema>;
export type Entry = {
  date: string;
  id: string;
  group: string;
  order: string;
  venue: string;
  kind: "rental" | "lost" | "other" | "review";
  category: string;
  amount: number;
  fee: number;
  reason: string;
  refund: string;
};
export type Snapshot = {
  start: string;
  updated: string;
  entries: Entry[];
  rentals: { id: string; date: string; venue: string; outcome: number }[];
};
export function ledger(data: Snapshot, s: Settings) {
  const balances = new Map<string, { net: number; share: number }>();
  const replaced = new Set<string>();
  return data.entries.map((e) => {
    const x: Entry = { ...e, ...s.corrections[e.group] };
    const previous = balances.get(x.group) ?? { net: 0, share: 0 };
    const net = previous.net + x.amount - x.fee;
    const rate = x.kind === "rental" ? (s.rates[x.venue] ?? s.standard) : 0;
    const share = Math.round((Math.max(net, 0) * rate) / 100);
    balances.set(x.group, { net, share });
    const device = x.order || x.group;
    const lost =
      x.kind === "lost" && x.category === "charge" && !replaced.has(device);
    if (lost) replaced.add(device);
    return {
      ...x,
      commission: share - previous.share,
      replacement: lost ? s.replacement : 0,
      isRefund: ["refund", "refund_failure"].includes(x.category),
    };
  });
}
export type Rows = ReturnType<typeof ledger>;
export function total<T>(rows: T[], f: (r: T) => number) {
  return rows.reduce((n, x) => n + f(x), 0);
}
export function totals(rows: Rows) {
  const gross = (kind: string) =>
    total(rows, (x) => (x.kind === kind && !x.isRefund ? x.amount : 0));
  const rental = gross("rental"),
    lost = gross("lost"),
    review = gross("review");
  const refunds = total(rows, (x) => (x.isRefund ? -x.amount : 0));
  const fees = total(
    rows,
    (x) => x.fee - (x.category === "fee" ? x.amount : 0),
  );
  const adjustments = total(rows, (x) =>
    x.kind === "other" && x.category !== "fee" ? x.amount : 0,
  );
  const commission = total(rows, (x) => x.commission),
    replacement = total(rows, (x) => x.replacement);
  const sales = rental + lost + review;
  return {
    sales,
    rental,
    lost,
    review,
    fees,
    adjustments,
    refunds,
    commission,
    replacement,
    kept: sales - refunds - fees + adjustments - commission - replacement,
  };
}
export function invoice(values: Record<string, number>, m: string, n: number) {
  if (values[m] !== undefined)
    return { value: values[m], actual: true, count: 1 };
  const prior = Array.from(
    { length: n },
    (_, i) =>
      values[
        date(m)
          .minus({ months: i + 1 })
          .toFormat("yyyy-MM")
      ],
  ).filter((v) => v !== undefined);
  return {
    value: prior.length ? Math.round(total(prior, (x) => x) / prior.length) : 0,
    actual: false,
    count: prior.length,
  };
}
export function costs(s: Settings, start: string, end: string) {
  const months = [];
  for (
    let d = date(start).startOf("month");
    d <= date(end);
    d = d.plus({ months: 1 })
  ) {
    const m = d.toFormat("yyyy-MM");
    const aws = invoice(s.aws, m, s.awsMonths),
      google = invoice(s.google, m, s.googleMonths);
    const first = DateTime.max(d, date(start)),
      last = DateTime.min(d.endOf("month").startOf("day"), date(end));
    const fraction = (last.diff(first, "days").days + 1) / d.daysInMonth!;
    const extras = total(s.extras, (x) =>
      x.monthly
        ? x.date.slice(0, 7) <= m
          ? Math.round(x.amount * fraction)
          : 0
        : x.date >= start && x.date <= end && x.date.startsWith(m)
          ? x.amount
          : 0,
    );
    months.push({
      m,
      aws,
      google,
      extras,
      cost: Math.round((aws.value + google.value) * fraction) + extras,
      missing: !aws.count || !google.count,
    });
  }
  return months;
}
export function schedule(
  rows: Rows,
  s: Settings,
  venue: string,
  anchor: string,
  today: string,
) {
  const start = date(anchor);
  let i = 1;
  const due = (n: number) => start.plus({ months: n * 3 }).toISODate()!;
  while (due(i) <= today) i++;
  const payments = s.payments.filter(
    (p) => p.venue === venue && p.date <= today,
  );
  const paid = total(payments, (p) => p.amount);
  const earned = (until: string) =>
    total(rows, (x) =>
      x.venue === venue && x.date < until ? x.commission : 0,
    );
  let overdue = "";
  for (let j = 1; j < i; j++)
    if (earned(due(j)) > paid) {
      overdue = due(j);
      break;
    }
  const balance = earned(date(today).plus({ days: 1 }).toISODate()!) - paid;
  return {
    paid,
    balance,
    next: due(i),
    overdue,
    dueNow: Math.max(0, (i > 1 ? earned(due(i - 1)) : 0) - paid),
  };
}
export function forecast(rows: Rows, gap: number) {
  const rentals = rows.filter((x) => x.kind === "rental");
  const t = totals(rentals);
  const sales = t.rental - t.refunds;
  const paid = new Map<string, number>();
  for (const x of rentals)
    paid.set(
      x.order || x.group,
      (paid.get(x.order || x.group) || 0) + x.amount,
    );
  const count = [...paid.values()].filter((v) => v > 0).length;
  if (gap <= 0) return { required: 0, count: 0 };
  if (t.kept <= 0 || sales <= 0) return null;
  return {
    required: Math.ceil((gap * sales) / t.kept),
    count: Math.ceil((gap * count) / t.kept),
  };
}
