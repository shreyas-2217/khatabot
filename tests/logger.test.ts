import { expect, it } from "vitest";
import { createLogger } from "@/lib/logger";

it("drops fields outside the allowlist", () => {
  const lines: unknown[] = [];
  const log = createLogger((line) => lines.push(line));
  log.info("parse", { updateId: "1", text: "Ramesh took 300" } as never);
  expect(JSON.stringify(lines)).not.toContain("Ramesh");
  expect(JSON.stringify(lines)).toContain("updateId");
});
