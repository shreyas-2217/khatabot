import { expect, it } from "vitest";
import rawFixtures from "../fixtures/messages.json";
import { normalizeParse } from "@/lib/parser/normalize";
import type { Language, ParsedPayload } from "@/lib/db/types";

interface Fixture {
  id: string;
  language?: string;
  mode?: "parse" | "merge";
  ai: Partial<ParsedPayload>;
  expected: Record<string, unknown>;
}

const fixtures = rawFixtures as unknown as Fixture[];

it("has at least 45 fixtures", () => {
  expect(fixtures.length).toBeGreaterThanOrEqual(45);
});

for (const fixture of fixtures) {
  it(`fixture ${fixture.id}`, () => {
    const ai = {
      transcript: null,
      language: "en",
      entries: [],
      confidence: 0.9,
      needs_clarification: false,
      question: null,
      clarification_resolved: false,
      new_message: false,
      ...fixture.ai,
    } as ParsedPayload;

    const outcome = normalizeParse(ai, {
      fallbackLanguage: (fixture.language ?? "en") as Language,
      mode: fixture.mode,
    });

    expect(outcome).toMatchObject(fixture.expected);
  });
}
