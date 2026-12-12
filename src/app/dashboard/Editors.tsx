import type { Settings } from "./model";
import { money } from "./model";
import type { FormEvent } from "react";
const amount = (v: FormDataEntryValue | null) => Math.round(Number(v) * 100);
export default function Editors({
  s,
  update,
  venues,
  today,
  tab,
  firstDates,
}: {
  s: Settings;
  update: (p: Partial<Settings>) => void;
  venues: string[];
  today: string;
  tab: number;
  firstDates: Record<string, string>;
}) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      date = String(f.get("date")),
      value = amount(f.get("amount"));
    if (tab === 2)
      update({
        payments: [
          ...s.payments,
          {
            venue: String(f.get("venue")),
            date,
            amount: value,
            note: String(f.get("note")),
          },
        ],
      });
    else if (f.has("label"))
      update({
        extras: [
          ...s.extras,
          {
            label: String(f.get("label")),
            date,
            amount: value,
            monthly: f.has("monthly"),
          },
        ],
      });
    else {
      const k = f.get("vendor") === "aws" ? "aws" : "google";
      update({ [k]: { ...s[k], [date]: value } });
    }
    e.currentTarget.reset();
  }
  const dollars = (
    <label>
      Amount ($)
      <input required name="amount" type="number" min="0.01" step=".01" />
    </label>
  );
  if (tab === 2)
    return (
      <section>
        <h2>Record a payment</h2>
        <p>Records a completed transfer only. No money is sent.</p>
        <form onSubmit={submit}>
          <label>
            Venue
            <select name="venue">
              {venues.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Paid on
            <input
              required
              type="date"
              max={today}
              name="date"
              defaultValue={today}
            />
          </label>
          {dollars}
          <label>
            Reference
            <input name="note" maxLength={200} />
          </label>
          <button>Record payment</button>
        </form>
        {s.payments.map((x, i) => (
          <div className="line" key={i}>
            {x.date} · {x.venue} · {money(x.amount)} · {x.note}
            <button
              onClick={() =>
                update({ payments: s.payments.filter((_, j) => i !== j) })
              }
            >
              Remove
            </button>
          </div>
        ))}
      </section>
    );
  if (tab === 3)
    return (
      <>
        <section>
          <h2>Enter or replace an invoice</h2>
          <form onSubmit={submit}>
            <label>
              Supplier
              <select name="vendor">
                <option value="aws">AWS</option>
                <option value="google">Google Workspace</option>
              </select>
            </label>
            <label>
              Service month
              <input type="month" name="date" required />
            </label>
            <label>
              Invoice total ($)
              <input type="number" min="0" step=".01" name="amount" required />
            </label>
            <button>Set invoice</button>
          </form>
          <details>
            <summary>Invoice history</summary>
            {(["aws", "google"] as const).map((k) =>
              Object.entries(s[k])
                .sort()
                .reverse()
                .map(([m, v]) => (
                  <div className="line" key={k + m}>
                    {m} · {k === "aws" ? "AWS" : "Workspace"} · {money(v)}
                    <button
                      onClick={() => {
                        const invoices = { ...s[k] };
                        delete invoices[m];
                        update({ [k]: invoices });
                      }}
                    >
                      Remove
                    </button>
                  </div>
                )),
            )}
          </details>
        </section>
        <section>
          <h2>Additional expenses</h2>
          <form onSubmit={submit}>
            <label>
              Description
              <input name="label" required maxLength={150} />
            </label>
            <label>
              Start date
              <input name="date" type="date" defaultValue={today} required />
            </label>
            {dollars}
            <label>
              <input name="monthly" type="checkbox" /> Monthly
            </label>
            <button>Add expense</button>
          </form>
          {s.extras.map((x, i) => (
            <div className="line" key={i}>
              {x.date} · {x.label} · {money(x.amount)}{" "}
              {x.monthly ? "monthly" : "once"}
              <button
                onClick={() =>
                  update({ extras: s.extras.filter((_, j) => i !== j) })
                }
              >
                Remove
              </button>
            </div>
          ))}
        </section>
      </>
    );
  if (tab !== 5) return null;
  const fields = [
    ["awsMonths", "AWS average (months)", 1, 12],
    ["googleMonths", "Workspace average (months)", 1, 12],
    ["standard", "Standard share (%)", 0, 100],
    ["replacement", "Replacement per loss ($)", 0, 100000],
    ["target", "Monthly profit target ($)", 0, 1000000],
    ["lookback", "Forecast history (days)", 0, 365],
  ] as const;
  return (
    <>
      <section>
        <h2>Planning assumptions</h2>
        <p>
          Use zero forecast days to follow the reporting period. A changed rate
          recalculates all history.
        </p>
        <div className="fields">
          {fields.map(([k, name, min, max]) => {
            const scale = k === "replacement" || k === "target" ? 100 : 1;
            return (
              <label key={k}>
                {name}
                <input
                  type="number"
                  min={min}
                  max={max}
                  step={scale === 100 || k === "standard" ? 0.01 : 1}
                  value={s[k] / scale}
                  onChange={(e) =>
                    update({
                      [k]:
                        Math.round(Number(e.target.value) * scale * 100) / 100,
                    })
                  }
                />
              </label>
            );
          })}
        </div>
      </section>
      <section>
        <h2>Venue agreements</h2>
        <p>
          Leave a rate empty to use the standard share. Clear a date to restore
          its estimate. Lost device commission stays at 0%.
        </p>
        {venues.map((v) => (
          <div className="agreement" key={v}>
            <b>{v}</b>
            <label>
              Share (%)
              <input
                type="number"
                min="0"
                max="100"
                step=".01"
                placeholder={String(s.standard)}
                value={s.rates[v] ?? ""}
                onChange={(e) => {
                  const rates = { ...s.rates };
                  if (!e.target.value) delete rates[v];
                  else rates[v] = Number(e.target.value);
                  update({ rates });
                }}
              />
            </label>
            <label>
              Start ·{" "}
              {s.starts[v]
                ? "Manual"
                : s.posts[v]
                  ? "Instagram"
                  : "First activity"}
              <input
                type="date"
                min="2000-01-01"
                value={firstDates[v]}
                onChange={(e) => {
                  const starts = { ...s.starts };
                  if (!e.target.value) delete starts[v];
                  else starts[v] = e.target.value;
                  update({ starts });
                }}
              />
            </label>
          </div>
        ))}
      </section>
    </>
  );
}
