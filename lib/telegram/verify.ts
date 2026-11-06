import { createHash, timingSafeEqual } from "node:crypto";

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function verifyWebhookSecret(header: string | null, secret: string): boolean {
  if (header == null || secret.length === 0) return false;
  const left = digest(header);
  const right = digest(secret);
  return timingSafeEqual(left, right);
}
