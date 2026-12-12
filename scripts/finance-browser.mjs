import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { DateTime } from "luxon";
const url = process.env.TEST_URL || "http://localhost:3210/dashboard";
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_BIN,
});
try {
  const page = await browser.newPage();
  const response = await page.request.get(url + "/api");
  assert.ok([401, 503].includes(response.status()));
  assert.equal((await response.json()).data, undefined);
  assert.equal(
    (
      await page.request.post(url + "/api", {
        data: { settings: {} },
        headers: { Origin: new URL(url).origin },
      })
    ).ok(),
    false,
  );
  await page.route("https://**/*", (route) => route.abort());
  const d = DateTime.now().setZone("Australia/Sydney");
  const date = d.toISODate();
  const m = d.toFormat("yyyy-MM");
  const settings = {
    revision: 0,
    awsMonths: 3,
    googleMonths: 3,
    aws: { [m]: 9000 },
    google: { [m]: 1000 },
    rates: {},
    posts: {},
    starts: {},
    standard: 25,
    target: 0,
    replacement: 0,
    reasons: {},
    notes: {},
    corrections: {},
    lookback: 0,
    payments: [],
    extras: [],
  };
  const entry = {
    id: "x",
    venue: "Example",
    date,
    kind: "rental",
    category: "charge",
    amount: 1000,
    fee: 40,
    order: "a",
    group: "ch_sample",
  };
  const data = {
    start: d.startOf("month").toISODate(),
    updated: d.toISO(),
    entries: [
      entry,
      { ...entry, id: "y", category: "refund", amount: -200, fee: 0 },
    ],
    rentals: [
      { date, venue: "Example", id: "a" },
      { date, venue: "Example", id: "b" },
    ],
  };
  await page.route("**/dashboard/api", (route) =>
    route.fulfill({
      json:
        route.request().method() === "GET"
          ? { data, settings }
          : route.request().postDataJSON().settings,
    }),
  );
  await page.goto(url);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 3500 });
  await page
    .getByText("Rental sales needed to break even")
    .waitFor({ timeout: 7000 });
  for (const width of [1360, 375]) {
    await page.setViewportSize({ width, height: 850 });
    for (const name of [
      "Overview",
      "Revenue",
      "Venues",
      "Expenses",
      "Refunds",
      "Settings",
    ]) {
      await click(name);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflow at " + width,
      );
    }
  }
  await click("Venues");
  await page.locator("input[name=amount]").fill("1");
  await click("Record payment");
  await click("Save changes");
  await page.getByText("Changes saved").waitFor({ timeout: 3000 });
  await click("Refunds");
  await page.getByPlaceholder("Reason missing").fill("Overcharge");
  await click("Discard");
  await click("Overview");
  await page.getByLabel("Reporting period").selectOption("Custom");
  await page.getByLabel("Compare").check();
  console.log(
    "Auth boundary, six tabs, desktop, phone, payments, refunds, date controls passed",
  );
} finally {
  await browser.close();
}
