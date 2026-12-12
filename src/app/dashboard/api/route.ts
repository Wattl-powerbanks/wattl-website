import { NextRequest, NextResponse } from "next/server";
import { OAuth2Client } from "google-auth-library";
import { randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import { readFile, writeFile, rename, mkdir, rmdir } from "node:fs/promises";
import { join } from "node:path";
import { schema } from "../model";
const origin = process.env.FINANCE_ORIGIN;
const client = process.env.FINANCE_CLIENT_ID;
const secret = process.env.FINANCE_SECRET;
const users = () =>
  process.env.FINANCE_USERS?.split(",").map((x) => x.trim().toLowerCase()) ||
  [];
const cookie = {
  httpOnly: true,
  secure: origin?.startsWith("https://") ?? true,
  sameSite: "strict" as const,
  path: "/dashboard",
};
const dir =
  process.env.FINANCE_DIRECTORY || join(process.cwd(), ".env.finance");
const file = join(dir, "settings.json");
const settings = async () =>
  schema.parse(JSON.parse(await readFile(file, "utf8")));
function reply(payload: unknown, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
const ready = () =>
  client && origin && secret && secret.length >= 32 && users().length;
const sign = (body: string) =>
  createHmac("sha256", secret!).update(body).digest("hex");
function authorised(req: NextRequest) {
  const [body, sig] = (req.cookies.get("finance")?.value || "").split(".");
  if (
    !body ||
    !sig ||
    !/^[a-f0-9]{64}$/.test(sig) ||
    !timingSafeEqual(Buffer.from(sign(body)), Buffer.from(sig))
  )
    return false;
  const [email, end] = Buffer.from(body, "base64url").toString().split("|");
  return users().includes(email) && Number(end) > Date.now();
}
export async function GET(req: NextRequest) {
  if (!ready())
    return reply({ error: "Google sign-in needs configuration." }, 503);
  if (!authorised(req)) {
    const nonce = randomBytes(32).toString("hex");
    const response = reply({ client, nonce }, 401);
    response.cookies.set("finance_nonce", nonce, { ...cookie, maxAge: 600 });
    return response;
  }
  if (req.nextUrl.searchParams.has("check")) return reply({ ok: true });
  try {
    return reply({
      data: JSON.parse(await readFile(join(dir, "snapshot.json"), "utf8")),
      settings: await settings(),
    });
  } catch {
    return reply(
      {
        error: "Reporting data unavailable. Check the local sync and settings.",
      },
      503,
    );
  }
}
const lock = file + ".lock";
export async function POST(req: NextRequest) {
  if (
    !ready() ||
    req.headers.get("origin") !== origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return reply({}, 403);
  const input = await req.json().catch(() => null);
  if (!input) return reply({}, 400);
  const response = reply({ ok: true });
  if (input.logout) {
    response.cookies.set("finance", "", { ...cookie, maxAge: 0 });
    return response;
  }
  if (typeof input.credential === "string") {
    try {
      const ticket = await new OAuth2Client(client).verifyIdToken({
        idToken: input.credential,
        audience: client,
      });
      const payload = ticket.getPayload() as
        | (ReturnType<typeof ticket.getPayload> & { nonce?: string })
        | undefined;
      const email = payload?.email?.toLowerCase();
      if (
        !email ||
        !payload?.email_verified ||
        !users().includes(email) ||
        !payload.nonce ||
        payload.nonce !== req.cookies.get("finance_nonce")?.value
      )
        return reply({}, 403);
      const body = Buffer.from(email + "|" + (Date.now() + 28800000)).toString(
        "base64url",
      );
      response.cookies.set("finance", body + "." + sign(body), {
        ...cookie,
        maxAge: 28800,
      });
      response.cookies.set("finance_nonce", "", { ...cookie, maxAge: 0 });
      return response;
    } catch {
      return reply({}, 403);
    }
  }
  if (!authorised(req)) return reply({}, 401);
  const next = schema.safeParse(input.settings);
  if (!next.success) return reply({}, 400);
  try {
    await mkdir(lock);
  } catch {
    return reply({}, 409);
  }
  try {
    if ((await settings()).revision !== next.data.revision)
      return reply({}, 409);
    next.data.revision++;
    await writeFile(file + ".tmp", JSON.stringify(next.data), { mode: 0o600 });
    await rename(file + ".tmp", file);
    return reply(next.data);
  } catch {
    return reply({}, 503);
  } finally {
    await rmdir(lock);
  }
}
