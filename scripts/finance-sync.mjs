// Keep the read-only tunnel open only for the duration of each import.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { connect } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { homedir } from "node:os";
import { join } from "node:path";
function listening() {
  return new Promise((resolve) => {
    const socket = connect({ host: "127.0.0.1", port: 13306 });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}
async function sync() {
  if (await listening())
    throw Error(
      "Port 13306 is already occupied. Use the direct importer with a trusted tunnel.",
    );
  const tunnel = spawn("zsh", [join(homedir(), ".wattl-db", "tunnel.sh")], {
    stdio: "inherit",
  });
  try {
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      if (tunnel.exitCode !== null) break;
      if (!(await listening())) continue;
      const job = spawn(process.execPath, ["scripts/finance.mjs"], {
        stdio: "inherit",
        timeout: 180000,
      });
      const [code] = await once(job, "exit");
      if (code !== 0) throw Error("Import failed");
      return;
    }
    throw Error("Reporting tunnel unavailable");
  } finally {
    tunnel.kill();
  }
}
do {
  try {
    await sync();
  } catch (error) {
    console.error(error.message, "Last successful snapshot preserved.");
    if (!process.argv.includes("--watch")) process.exitCode = 1;
  }
  if (!process.argv.includes("--watch")) break;
  await sleep(3600000);
} while (true);
