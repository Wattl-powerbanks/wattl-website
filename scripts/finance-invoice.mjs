// Accept verified service-month totals in integer AUD cents. Never overwrite an invoice.
import { mkdir, readFile, rename, rmdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { schema } from "../src/app/dashboard/model.ts";
const [vendor, month, input] = process.argv.slice(2);
if (
  !["aws", "google"].includes(vendor) ||
  !/^20\d\d-(0[1-9]|1[0-2])$/.test(month) ||
  !/^\d+$/.test(input)
)
  throw Error("Expected aws or google, YYYY-MM and AUD cents");
const file = join(
  process.env.FINANCE_DIRECTORY || ".env.finance",
  "settings.json",
);
const lock = file + ".lock";
await mkdir(lock);
try {
  const settings = schema.parse(JSON.parse(await readFile(file, "utf8")));
  const old = settings[vendor][month];
  if (old !== undefined) {
    if (old !== Number(input))
      throw Error("Different invoice already exists. Review manually.");
    console.log("Already recorded");
  } else {
    settings[vendor][month] = Number(input);
    settings.revision++;
    await writeFile(file + ".tmp", JSON.stringify(schema.parse(settings)), {
      mode: 0o600,
    });
    await rename(file + ".tmp", file);
    console.log("Invoice saved");
  }
} finally {
  await rmdir(lock);
}
