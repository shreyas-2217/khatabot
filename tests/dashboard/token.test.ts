import { createHmac } from "node:crypto";
import { expect, it } from "vitest";
import {
  buildDashboardUrl,
  signDashboardToken,
  verifyDashboardToken,
} from "@/lib/dashboard/token";

const secret = "x".repeat(32);
const now = new Date("2026-11-05T00:00:00Z");
const shopId = "11111111-1111-4111-8111-111111111111";

it("round-trips a valid token", () => {
  const token = signDashboardToken(shopId, now, secret, 604800);
  expect(verifyDashboardToken(token, new Date("2026-11-06T00:00:00Z"), secret)).toMatchObject({
    shopId,
  });
});

it("rejects expired, tampered, and malformed tokens", () => {
  const token = signDashboardToken(shopId, now, secret, 60);
  expect(verifyDashboardToken(token, new Date("2026-11-05T00:02:00Z"), secret)).toBeNull();
  expect(
    verifyDashboardToken(
      `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`,
      now,
      secret,
    ),
  ).toBeNull();
  expect(verifyDashboardToken("not-a-token", now, secret)).toBeNull();
  expect(verifyDashboardToken(token, now, "y".repeat(32))).toBeNull();
});

it("rejects a token for a non-uuid shop", () => {
  const token = signDashboardToken("shop-1", now, secret, 60);
  expect(verifyDashboardToken(token, now, secret)).toBeNull();
});

it("rejects a correctly signed body that is not JSON", () => {
  const body = Buffer.from("not json").toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  expect(verifyDashboardToken(`${body}.${signature}`, now, secret)).toBeNull();
});

it("builds a dashboard URL without a double slash", () => {
  expect(buildDashboardUrl("https://example.com/", "a.b")).toBe(
    "https://example.com/dashboard?token=a.b",
  );
});
