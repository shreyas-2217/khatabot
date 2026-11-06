import { expect, it } from "vitest";
import { escapeHtml, formatMoney } from "@/lib/format";

it("formats INR amounts", () => {
  expect(formatMoney(50)).toBe("₹50");
  expect(formatMoney(125000)).toBe("₹1,25,000");
  expect(formatMoney(50.5)).toBe("₹50.50");
});

it("escapes Telegram HTML", () => {
  expect(escapeHtml("Ramesh & <Sons>")).toBe("Ramesh &amp; &lt;Sons&gt;");
});
