import { describe, expect, it } from "vitest";
import { mapDraft, mapEntry, mapInsight, mapShop } from "@/lib/db/mappers";

describe("mappers", () => {
  it("keeps bigint chat ids as strings and converts numerics", () => {
    const shop = mapShop({
      id: "s1",
      telegram_chat_id: "9007199254740993",
      name: null,
      language: "hi",
      onboarding_step: "name",
      created_at: new Date("2026-11-05T00:00:00Z"),
    });
    expect(shop.telegramChatId).toBe("9007199254740993");
    expect(shop.name).toBeNull();
    expect(shop.language).toBe("hi");
  });

  it("converts entry amounts and nullable fields", () => {
    const entry = mapEntry({
      id: "e1",
      shop_id: "s1",
      batch_id: "b1",
      type: "sale",
      item: "biscuit",
      quantity: "5.000",
      amount: "50.00",
      party_name: null,
      note: null,
      source: "text",
      created_at: new Date("2026-11-05T00:00:00Z"),
    });
    expect(entry.quantity).toBe(5);
    expect(entry.amount).toBe(50);
    expect(entry.partyName).toBeNull();
  });

  it("maps a draft's parsed JSON and attempts", () => {
    const draft = mapDraft({
      id: "d1",
      shop_id: "s1",
      status: "clarifying",
      parsed_json: {
        transcript: null,
        language: "en",
        entries: [],
        confidence: 0.4,
        needs_clarification: true,
        question: "Amount?",
        clarification_resolved: false,
        new_message: false,
      },
      transcript: null,
      source: "text",
      clarification_question: "Amount?",
      clarification_attempts: 1,
      expires_at: new Date("2026-11-05T00:30:00Z"),
      created_at: new Date("2026-11-05T00:00:00Z"),
    });
    expect(draft.status).toBe("clarifying");
    expect(draft.clarificationAttempts).toBe(1);
    expect(draft.parsedJson.entries).toEqual([]);
  });

  it("maps an insight row with key numbers and a digest", () => {
    const insight = mapInsight({
      id: "i1",
      shop_id: "s1",
      week_start: "2026-11-30",
      digest: "Sales down 12% vs last week.",
      key_numbers: { sales: 1200, salesDeltaPct: -12 },
      created_at: new Date("2026-12-07T03:30:00Z"),
    });
    expect(insight.weekStart).toBe("2026-11-30");
    expect(insight.digest).toContain("12%");
    expect(insight.keyNumbers).toMatchObject({ sales: 1200 });
  });

  it("maps an undigested insight row and tolerates odd date shapes", () => {
    const insight = mapInsight({
      id: "i2",
      shop_id: "s1",
      week_start: new Date("2026-11-30T00:00:00Z"),
      digest: null,
      key_numbers: null,
      created_at: new Date("2026-12-07T03:30:00Z"),
    });
    expect(insight.weekStart).toBe("2026-11-30");
    expect(insight.digest).toBeNull();
    expect(insight.keyNumbers).toEqual({});
  });
});
