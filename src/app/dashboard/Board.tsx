"use client";
import { useState, type ReactNode } from "react";
import { DateTime } from "luxon";
import {
  LayoutDashboard,
  Wallet,
  Store,
  ReceiptText,
  Undo2,
  Settings2,
  LogOut,
  Zap,
  CalendarDays,
} from "lucide-react";
import {
  date,
  zone,
  money as cash,
  ledger,
  totals,
  costs,
  total,
  schedule,
  forecast,
  type Settings,
  type Snapshot,
  type Rows,
} from "./model";
import Editors from "./Editors";
const tabs = [
  "Overview",
  "Revenue",
  "Venues",
  "Expenses",
  "Refunds",
  "Settings",
];
const icons = [LayoutDashboard, Wallet, Store, ReceiptText, Undo2, Settings2];
const day = (d: DateTime) => d.toISODate()!;
const label = (d: string) => date(d).toFormat("d LLL yy");
const pct = (n: number) => Math.round(n * 1000) / 10 + "%";
const ranges = [
  "This month",
  "Today",
  "Yesterday",
  "This week",
  "Last month",
  "Last 3 months",
  "Last 6 months",
  "Financial year",
  "All time",
  "Custom",
];
export function Table({
  headers,
  rows,
}: {
  headers: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i}>
              {cells.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No activity in this period.</p>}
    </div>
  );
}
function Cards({ items }: { items: [string, string | number][] }) {
  return (
    <div className="cards">
      {items.map(([title, n]) => (
        <section key={title}>
          <small>{title}</small>
          <strong>{n}</strong>
        </section>
      ))}
    </div>
  );
}
function Chart({
  rows,
  start,
  end,
  limit,
  through,
}: {
  rows: Rows;
  start: string;
  end: string;
  limit: number;
  through: string;
}) {
  const days = Math.round(date(end).diff(date(start), "days").days) + 1;
  const points: number[] = [0];
  for (let i = 0; i < days; i++) {
    const d = day(date(start).plus({ days: i }));
    if (d > through) break;
    points.push(points.at(-1)! + totals(rows.filter((x) => x.date === d)).kept);
  }
  const min = Math.min(...points),
    max = Math.max(...points, limit, 1);
  const y = (n: number) => 148 - (132 * (n - min)) / (max - min);
  const path = points
    .map((n, i) => (i ? "L" : "M") + (i / days) * 600 + " " + y(n))
    .join(" ");
  return (
    <section className="chart">
      <h2>Break-even progress</h2>
      <div className="spread">
        <b>● Retained {cash(points.at(-1)!)}</b>
        <span>┄ Costs {cash(limit)}</span>
      </div>
      <svg
        viewBox="0 0 600 164"
        preserveAspectRatio="none"
        role="img"
        aria-label="Cumulative retained revenue against operating costs"
      >
        {[16, 49, 82, 115, 148].map((n) => (
          <path
            key={n}
            d={"M0 " + n + "H600"}
            stroke="currentColor"
            opacity=".12"
          />
        ))}
        <path
          d={"M0 " + y(limit) + "H600"}
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="6 5"
        />
        <path
          d={path + " L" + ((points.length - 1) * 600) / days + " 148 H0 Z"}
          fill="var(--yellow)"
          opacity=".42"
        />
        <path
          d={path}
          fill="none"
          stroke="var(--blue)"
          strokeWidth="4"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx={((points.length - 1) * 600) / days}
          cy={y(points.at(-1)!)}
          r="5"
          fill="var(--blue)"
        />
      </svg>
      <div className="spread">
        <span>{label(start)}</span>
        <span>{label(end)}</span>
      </div>
    </section>
  );
}
export default function Board({
  data,
  initial,
}: {
  data: Snapshot;
  initial: Settings;
}) {
  const [s, edit] = useState(initial),
    [saved, commit] = useState(initial);
  const [status, say] = useState(""),
    [busy, wait] = useState(false);
  const [tab, go] = useState(0),
    [period, choose] = useState(ranges[0]),
    [compare, toggle] = useState(false);
  const today = DateTime.now().setZone(zone).startOf("day"),
    month = today.startOf("month");
  const [a, from] = useState(day(month)),
    [b, to] = useState(day(today));
  const fy = today
    .set({ month: 7, day: 1 })
    .minus({ years: today.month < 7 ? 1 : 0 });
  const periods = [
    [month, month.endOf("month")],
    [today, today],
    [today.minus({ days: 1 }), today.minus({ days: 1 })],
    [today.startOf("week"), today],
    [month.minus({ months: 1 }), month.minus({ days: 1 })],
    [month.minus({ months: 3 }), month.minus({ days: 1 })],
    [month.minus({ months: 6 }), month.minus({ days: 1 })],
    [fy, today],
    [date(data.start), today],
    [date(a), date(b)],
  ];
  const [first, last] = periods[ranges.indexOf(period)];
  const valid =
    first.isValid &&
    last.isValid &&
    first <= last &&
    first.year >= 2000 &&
    last.year <= 2100 &&
    last.diff(first, "years").years <= 10;
  const start = valid ? day(first) : day(month),
    end = valid ? day(last) : day(today);
  const updated = date(data.updated),
    through = day(updated);
  const all = ledger(data, s).filter((x) => x.date >= data.start);
  const rows = all.filter((x) => x.date >= start && x.date <= end);
  const t = totals(rows),
    expenses = costs(s, start, end),
    cost = total(expenses, (x) => x.cost);
  const incomplete =
    expenses.some((x) => x.missing) || start < data.start || start > through;
  const profit = t.kept - cost;
  const venues = [
    ...new Set([
      ...data.rentals.map((x) => x.venue),
      ...all.map((x) => x.venue).filter(Boolean),
    ]),
  ].sort();
  const payments = new Map<string, number>();
  for (const x of all)
    if (x.kind === "rental")
      payments.set(x.order, (payments.get(x.order) || 0) + x.amount);
  const rentals = data.rentals.filter((x) => x.date >= start && x.date <= end);
  const paid = rentals.filter((x) => (payments.get(x.id) || 0) > 0);
  const stats = venues.map((v) => {
    const history = data.rentals.filter((x) => x.venue === v);
    const anchor = s.starts[v] || s.posts[v] || history[0]?.date || data.start;
    const n = rentals.filter((x) => x.venue === v).length,
      p = paid.filter((x) => x.venue === v).length;
    return {
      v,
      n,
      p,
      anchor,
      rate: s.rates[v] ?? s.standard,
      ...totals(rows.filter((x) => x.venue === v)),
      ...schedule(all, s, v, anchor, day(today)),
    };
  });
  const basisEnd = end < through ? end : through;
  const basis = s.lookback
    ? all.filter(
        (x) =>
          x.date >= day(date(basisEnd).minus({ days: s.lookback - 1 })) &&
          x.date <= basisEnd,
      )
    : rows;
  const estimate = forecast(basis, -profit);
  const remaining = Math.max(
    0,
    Math.round(date(end).diff(date(basisEnd), "days").days),
  );
  const elapsed = Math.max(
    1,
    date(basisEnd).diff(date(start), "days").days + 1,
  );
  const projection =
    profit +
    (totals(rows.filter((x) => x.kind === "rental")).kept * remaining) /
      elapsed;
  const previousEnd =
    period === "This month"
      ? month.minus({ months: 1 }).set({
          day: Math.min(today.day, month.minus({ months: 1 }).daysInMonth!),
        })
      : date(start).minus({ days: 1 });
  const previousStart =
    period === "This month"
      ? month.minus({ months: 1 })
      : previousEnd.minus({ days: elapsed - 1 });
  const prev = totals(
    all.filter(
      (x) => x.date >= day(previousStart) && x.date <= day(previousEnd),
    ),
  );
  const history = costs(s, data.start, day(month.endOf("month"))).map(
    (item) => ({
      ...item,
      ...totals(all.filter((x) => x.date.startsWith(item.m))),
    }),
  );
  const peak = Math.max(
    1,
    ...history.flatMap((x) => [x.kept, x.cost, x.sales]),
  );
  const dirty = s !== saved;
  const update = (patch: Partial<Settings>) => {
    edit({ ...s, ...patch });
    say("");
  };
  async function send(body: object) {
    return fetch("/dashboard/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  async function save() {
    wait(true);
    try {
      const r = await send({ settings: s });
      if (!r.ok) {
        say(
          r.status === 409
            ? "Newer changes exist. Refresh before editing."
            : r.status === 401
              ? "Session expired. Sign in again."
              : "Unable to save. Check your values.",
        );
        return;
      }
      const next = await r.json();
      commit(next);
      edit(next);
      say("Changes saved");
    } catch {
      say("Connection lost. Retry saving.");
    } finally {
      wait(false);
    }
  }
  const tx = [...rows].reverse(),
    refunds = tx.filter((x) => x.isRefund);
  return (
    <div className="wrap">
      <header>
        <div className="brand">
          <Zap fill="currentColor" /> Wattl. <span>Finance</span>
        </div>
        <button
          onClick={async () => {
            if (dirty && !confirm("Discard changes?")) return;
            if ((await send({ logout: true })).ok) location.reload();
          }}
        >
          <LogOut size={17} />
          Sign out
        </button>
      </header>
      <nav aria-label="Finance">
        {tabs.map((x, i) => {
          const Icon = icons[i];
          return (
            <button
              aria-current={i === tab ? "page" : undefined}
              key={x}
              onClick={() => go(i)}
            >
              <Icon size={18} />
              {x}
            </button>
          );
        })}
      </nav>
      <div className="spread tools">
        <div>
          <h1>{tabs[tab]}</h1>
          <p>Updated {updated.toFormat("d LLL yyyy, h:mm a")} Sydney · AUD</p>
        </div>
        {tab !== 5 && (
          <div className="filters">
            <label>
              <input
                type="checkbox"
                checked={compare}
                onChange={() => toggle(!compare)}
              />{" "}
              Compare
            </label>
            <CalendarDays size={18} />
            <select
              aria-label="Reporting period"
              value={period}
              onChange={(e) => choose(e.target.value)}
            >
              {ranges.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            {period === "Custom" && (
              <>
                <input
                  aria-label="From"
                  type="date"
                  value={a}
                  onChange={(e) => from(e.target.value)}
                />
                <input
                  aria-label="To"
                  type="date"
                  value={b}
                  onChange={(e) => to(e.target.value)}
                />
              </>
            )}
          </div>
        )}
      </div>
      {DateTime.now().diff(updated, "hours").hours > 2 && (
        <p className="notice">
          Snapshot is over two hours old. Sync before relying on these totals.
        </p>
      )}
      {dirty && (
        <div className="notice spread">
          Unsaved changes · previewing new values
          <div>
            <button
              disabled={busy}
              onClick={() => {
                edit(saved);
                say("");
              }}
            >
              Discard
            </button>
            <button className="primary" disabled={busy} onClick={save}>
              Save changes
            </button>
          </div>
        </div>
      )}
      <div role="status">{status}</div>
      <fieldset disabled={busy}>
        {!valid && tab !== 5 ? (
          <p>Choose a valid date range of up to ten years.</p>
        ) : (
          <>
            {tab !== 5 && incomplete && (
              <p className="notice">
                Incomplete period. Records start {label(data.start)}. Check
                invoice coverage in Expenses.
              </p>
            )}
            {compare && tab !== 5 && (
              <p className="notice">
                Previous period · {label(day(previousStart))} –{" "}
                {label(day(previousEnd))} ·{" "}
                {day(previousStart) < data.start
                  ? "Incomplete history"
                  : cash(prev.kept) +
                    " retained · " +
                    cash(t.kept - prev.kept) +
                    " change"}
              </p>
            )}
            {tab === 0 && (
              <>
                <article className="hero">
                  <div>
                    <small>
                      {profit >= 0
                        ? "Operating surplus"
                        : "Rental sales needed to break even"}
                    </small>
                    <strong>
                      {incomplete
                        ? "Incomplete"
                        : profit >= 0
                          ? cash(profit)
                          : estimate
                            ? cash(estimate.required)
                            : "No estimate"}
                    </strong>
                    <p>
                      {profit < 0
                        ? cash(-profit) + " net shortfall"
                        : "Operating costs covered"}
                      {estimate && profit < 0
                        ? " · About " + estimate.count + " more paid rentals"
                        : ""}
                    </p>
                  </div>
                  <div className="meter">
                    <div className="spread">
                      <b>{cost ? pct(t.kept / cost) : "—"} covered</b>
                      <span>{cash(cost)} costs</span>
                    </div>
                    <progress
                      max={Math.max(cost, 1)}
                      value={Math.max(0, t.kept)}
                    />
                    <p>
                      {remaining && estimate && profit < 0
                        ? cash(Math.ceil(estimate.required / remaining)) +
                          " rental sales per remaining day"
                        : cash(t.kept) + " retained"}
                      {s.target > 0
                        ? " · " +
                          cash(Math.max(0, s.target - profit)) +
                          " to profit target"
                        : ""}
                    </p>
                  </div>
                </article>
                {rows.some((x) => x.kind === "review") && (
                  <button className="notice" onClick={() => go(1)}>
                    {cash(t.review)} needs classification in Revenue. Commission
                    is provisional. →
                  </button>
                )}
                <Cards
                  items={[
                    ["Gross revenue", cash(t.sales)],
                    ["Refunds", cash(t.refunds)],
                    ["Wattl retained", cash(t.kept)],
                    [
                      remaining ? "Projected result" : "Operating result",
                      incomplete ? "—" : cash(Math.round(projection)),
                    ],
                  ]}
                />
                <div className="split">
                  <Chart
                    rows={rows}
                    start={start}
                    end={end}
                    through={through}
                    limit={cost}
                  />
                  <section>
                    <h2>Where the money goes</h2>
                    {(
                      [
                        ["Rentals", t.rental],
                        ["Lost devices", t.lost],
                        ["Unclassified", t.review],
                        ["Refunds", -t.refunds],
                        ["Stripe costs", -t.fees],
                        ["Other adjustments", t.adjustments],
                        ["Venue share", -t.commission],
                        ["Replacements", -t.replacement],
                        ["Operating expenses", -cost],
                        ["Operating result", profit],
                      ] as [string, number][]
                    ).map(([title, n]) => (
                      <div className="line" key={title}>
                        <span>{title}</span>
                        <b>{cash(n)}</b>
                      </div>
                    ))}
                  </section>
                </div>
                <p>
                  Projection uses the period’s daily rental contribution. The
                  sales target uses{" "}
                  {s.lookback
                    ? "the last " + s.lookback + " days"
                    : "this period"}{" "}
                  of rental fees and venue shares. Future lost devices are
                  excluded.
                </p>
                <section>
                  <h2>Monthly performance</h2>
                  <div className="key">
                    <b>Gross</b> · <b>Retained</b> · <b>Costs</b>
                  </div>
                  <Table
                    headers={[
                      "Month",
                      "Trend",
                      "Gross",
                      "Retained",
                      "Costs",
                      "Result",
                    ]}
                    rows={[...history].reverse().map((x) => [
                      date(x.m).toFormat("LLL yyyy"),
                      <div key={x.m} className="bars">
                        {[x.sales, x.kept, x.cost].map((n, i) => (
                          <div
                            key={i}
                            style={{
                              width: Math.max(0, (n / peak) * 100) + "%",
                            }}
                          />
                        ))}
                      </div>,
                      cash(x.sales),
                      cash(x.kept),
                      x.missing ? "—" : cash(x.cost),
                      x.missing ? "—" : cash(x.kept - x.cost),
                    ])}
                  />
                </section>
              </>
            )}
            {tab === 1 && (
              <>
                <Cards
                  items={[
                    ["Rental charges", cash(t.rental)],
                    ["Lost devices", cash(t.lost)],
                    ["Stripe costs", cash(t.fees)],
                    ["Unclassified", cash(t.review)],
                  ]}
                />
                <section>
                  <h2>Transaction history</h2>
                  <Table
                    headers={[
                      "Date",
                      "Venue",
                      "Type",
                      "Amount",
                      "Fee",
                      "Share",
                      "Retained",
                      "Classify payment",
                    ]}
                    rows={tx.map((x) => [
                      label(x.date),
                      x.venue || "—",
                      x.isRefund
                        ? x.category
                        : x.kind === "other"
                          ? x.category
                          : x.kind,
                      cash(x.amount),
                      cash(x.fee),
                      cash(x.commission),
                      cash(totals([x]).kept),
                      x.kind === "other" ? (
                        "—"
                      ) : (
                        <select
                          key={x.id}
                          aria-label="Payment classification"
                          value={
                            s.corrections[x.group]
                              ? JSON.stringify([x.kind, x.venue])
                              : ""
                          }
                          onChange={(e) => {
                            const corrections = { ...s.corrections };
                            if (!e.target.value) delete corrections[x.group];
                            else {
                              const [kind, venue] = JSON.parse(e.target.value);
                              corrections[x.group] = { kind, venue };
                            }
                            update({ corrections });
                          }}
                        >
                          <option value="">Automatic</option>
                          {venues.flatMap((v) =>
                            ["rental", "lost", "review"].map((k) => (
                              <option
                                key={k + v}
                                value={JSON.stringify([k, v])}
                              >
                                {v} · {k}
                              </option>
                            )),
                          )}
                        </select>
                      ),
                    ])}
                  />
                </section>
              </>
            )}
            {tab === 2 && (
              <>
                <Cards
                  items={[
                    ["Total rentals", rentals.length],
                    ["Revenue generating", paid.length],
                    [
                      "Paid rental rate",
                      rentals.length ? pct(paid.length / rentals.length) : "—",
                    ],
                    ["Venue share", cash(t.commission)],
                  ]}
                />
                <section>
                  <h2>Rental activity</h2>
                  <p>
                    Paid rentals count distinct orders started in the period
                    with positive rental income after refunds. Lost-device
                    payments are separate.
                  </p>
                  <Table
                    headers={[
                      "Venue",
                      "Rentals",
                      "Paid",
                      "Paid %",
                      "Rental gross",
                      "Lost gross",
                      "Share",
                      "Wattl keeps",
                    ]}
                    rows={stats.map((x) => [
                      x.v,
                      x.n,
                      x.p,
                      x.n ? pct(x.p / x.n) : "—",
                      cash(x.rental),
                      cash(x.lost),
                      cash(x.commission),
                      cash(x.kept),
                    ])}
                  />
                </section>
                <section>
                  <h2>Quarterly payments · all time</h2>
                  <p>
                    Due every three months from launch. Estimates use Instagram
                    posts or first activity. Confirm dates in Settings. Balances
                    include earlier activity and assume no prior payments until
                    logged.
                  </p>
                  <Table
                    headers={[
                      "Venue",
                      "Start",
                      "Source",
                      "Rate",
                      "Paid",
                      "Balance",
                      "Due now",
                      "Due date",
                    ]}
                    rows={stats.map((x) => [
                      x.v,
                      label(x.anchor),
                      s.starts[x.v]
                        ? "Manual"
                        : s.posts[x.v]
                          ? "Instagram"
                          : "First activity",
                      x.rate + "%",
                      cash(x.paid),
                      cash(x.balance),
                      cash(x.dueNow),
                      x.rate
                        ? x.dueNow
                          ? "Overdue · " + label(x.overdue || x.next)
                          : label(x.next)
                        : "No share",
                    ])}
                  />
                </section>
              </>
            )}
            {tab === 3 && (
              <section>
                <h2>Operating expenses</h2>
                <p>
                  Estimates use available invoices from the preceding months.
                  Partial periods prorate monthly costs. Website hosting, domain
                  registration, Google Play and Apple Developer memberships are
                  excluded. No GST adjustment.
                </p>
                <Table
                  headers={[
                    "Month",
                    "AWS",
                    "Workspace",
                    "Additional",
                    "Period total",
                  ]}
                  rows={expenses.map((x) => [
                    x.m,
                    ...[x.aws, x.google].map((v) =>
                      v.count
                        ? cash(v.value) +
                          (v.actual ? " actual" : " est. · " + v.count + " mo")
                        : "Missing",
                    ),
                    cash(x.extras),
                    x.missing ? "Incomplete" : cash(x.cost),
                  ])}
                />
                <p>
                  Stripe costs {cash(t.fees)} · Device replacements{" "}
                  {cash(t.replacement)} · Both already deducted from retained
                  revenue.
                </p>
              </section>
            )}
            {tab === 4 && (
              <section>
                <h2>Refund history · {cash(t.refunds)}</h2>
                {!refunds.length && <p>No refunds this period.</p>}
                {refunds.map((x) => {
                  const c = data.entries.find(
                    (y) => y.group === x.group && y.category === "charge",
                  );
                  return (
                    <div className="refund" key={x.id}>
                      <div>
                        <strong>
                          {cash(-x.amount)} · {x.venue || "Unclassified"}
                        </strong>
                        <p>
                          {label(x.date)} ·{" "}
                          {x.isRefund && x.category === "refund_failure"
                            ? "Reversed"
                            : c?.amount === -x.amount
                              ? "Full"
                              : "Partial"}{" "}
                          refund
                        </p>
                        {c && (
                          <p>
                            Original {cash(c.amount)} · {label(c.date)}
                          </p>
                        )}
                        <p>
                          Share adjustment {cash(x.commission)} · Wattl impact{" "}
                          {cash(totals([x]).kept)}
                        </p>
                        {x.group.startsWith("ch_") && (
                          <a
                            href={
                              "https://dashboard.stripe.com/payments/" + x.group
                            }
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open in Stripe ↗
                          </a>
                        )}
                      </div>
                      <label>
                        Reason
                        <input
                          maxLength={300}
                          value={s.reasons[x.id] ?? x.reason}
                          placeholder="Reason missing"
                          onChange={(e) =>
                            update({
                              reasons: { ...s.reasons, [x.id]: e.target.value },
                            })
                          }
                        />
                      </label>
                      <label>
                        Internal notes
                        <textarea
                          maxLength={600}
                          value={s.notes[x.id] || ""}
                          onChange={(e) =>
                            update({
                              notes: { ...s.notes, [x.id]: e.target.value },
                            })
                          }
                        />
                      </label>
                    </div>
                  );
                })}
              </section>
            )}
            <Editors
              s={s}
              update={update}
              venues={venues}
              today={day(today)}
              tab={tab}
              firstDates={Object.fromEntries(stats.map((x) => [x.v, x.anchor]))}
            />
          </>
        )}
      </fieldset>
    </div>
  );
}
