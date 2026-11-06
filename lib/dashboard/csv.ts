import type { Entry } from "@/lib/db/types";
import { istDateTime } from "@/lib/time";

const HEADER = ["Date", "Type", "Item", "Quantity", "Amount", "Party", "Note", "Source"];

function escapeCell(value: string | null): string {
  if (value == null) return "";
  let text = value;
  let neutralized = false;
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
    neutralized = true;
  }
  const needsQuotes = /["\n\r,]/.test(text) || /^\s|\s$/.test(text);
  if (neutralized || needsQuotes) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function entriesToCsv(entries: Entry[]): string {
  const rows = [HEADER.join(",")];
  for (const entry of entries) {
    rows.push(
      [
        escapeCell(istDateTime(entry.createdAt)),
        escapeCell(entry.type),
        escapeCell(entry.item),
        escapeCell(entry.quantity == null ? null : String(entry.quantity)),
        escapeCell(entry.amount.toFixed(2)),
        escapeCell(entry.partyName),
        escapeCell(entry.note),
        escapeCell(entry.source),
      ].join(","),
    );
  }
  return `\uFEFF${rows.join("\r\n")}\r\n`;
}
