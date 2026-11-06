import { expect, it } from "vitest";
import { verifyWebhookSecret } from "@/lib/telegram/verify";

it("accepts only the exact secret", () => {
  expect(verifyWebhookSecret("0123456789abcdef", "0123456789abcdef")).toBe(true);
  expect(verifyWebhookSecret("0123456789abcdee", "0123456789abcdef")).toBe(false);
  expect(verifyWebhookSecret("short", "0123456789abcdef")).toBe(false);
  expect(verifyWebhookSecret(null, "0123456789abcdef")).toBe(false);
});
