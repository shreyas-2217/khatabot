import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

const base = {
  TELEGRAM_BOT_TOKEN: "bot-token",
  TELEGRAM_WEBHOOK_SECRET: "0123456789abcdef",
  GEMINI_API_KEY: "gemini-key",
  DATABASE_URL: "postgres://user:pass@host:6543/db",
  DASHBOARD_LINK_SECRET: "x".repeat(32),
  CRON_SECRET: "0123456789abcdef",
  APP_URL: "https://example.com",
};

describe("parseEnv", () => {
  it("applies defaults", () => {
    expect(parseEnv(base)).toMatchObject({
      GEMINI_MODEL: "gemini-3.5-flash-lite",
      PER_CHAT_DAILY_LIMIT: 30,
      BOT_BLOCKLIST: [],
    });
  });

  it("parses the blocklist and limit", () => {
    expect(
      parseEnv({ ...base, PER_CHAT_DAILY_LIMIT: "5", BOT_BLOCKLIST: " 123, 456 " }),
    ).toMatchObject({
      PER_CHAT_DAILY_LIMIT: 5,
      BOT_BLOCKLIST: ["123", "456"],
    });
  });

  it("names the bad field without echoing its value", () => {
    try {
      parseEnv({ ...base, DASHBOARD_LINK_SECRET: "short-secret" });
      throw new Error("expected parseEnv to throw");
    } catch (error) {
      expect(String(error)).toContain("DASHBOARD_LINK_SECRET");
      expect(String(error)).not.toContain("short-secret");
    }
  });
});
