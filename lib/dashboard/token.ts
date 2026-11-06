import { createHmac, timingSafeEqual } from "node:crypto";

interface TokenPayload {
  s: string;
  e: number;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

export function signDashboardToken(
  shopId: string,
  now: Date,
  secret: string,
  ttlSeconds = 7 * 24 * 60 * 60,
): string {
  const payload: TokenPayload = { s: shopId, e: Math.floor(now.getTime() / 1000) + ttlSeconds };
  const body = base64url(JSON.stringify(payload));
  return `${body}.${sign(body, secret)}`;
}

export function verifyDashboardToken(
  token: string,
  now: Date,
  secret: string,
): { shopId: string; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2 || parts[0].length === 0 || parts[1].length === 0) return null;

  const [body, signature] = parts;
  const expected = sign(body, secret);
  const actualBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  if (actualBuffer.length !== expectedBuffer.length) return null;
  if (!timingSafeEqual(actualBuffer, expectedBuffer)) return null;

  let payload: TokenPayload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
  } catch {
    return null;
  }

  if (typeof payload.s !== "string" || !UUID_PATTERN.test(payload.s)) return null;
  if (typeof payload.e !== "number" || !Number.isFinite(payload.e)) return null;
  if (payload.e <= Math.floor(now.getTime() / 1000)) return null;

  return { shopId: payload.s, exp: payload.e };
}

export function buildDashboardUrl(appUrl: string, token: string): string {
  return `${appUrl.replace(/\/+$/, "")}/dashboard?token=${encodeURIComponent(token)}`;
}
