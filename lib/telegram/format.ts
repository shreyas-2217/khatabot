import type { Entry, Language, LedgerEntry, PendingDraft } from "@/lib/db/types";
import { escapeHtml, fill, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n/messages";

function labelForType(type: LedgerEntry["type"], language: Language): string {
  const messages = t(language);
  switch (type) {
    case "sale":
      return messages.sale;
    case "expense":
      return messages.expense;
    case "credit_given":
      return messages.creditGiven;
    case "credit_received":
      return messages.creditReceived;
  }
}

export function formatEntryLine(entry: LedgerEntry, language: Language): string {
  const label = labelForType(entry.type, language);
  const amount = formatMoney(entry.amount);

  if (entry.type === "sale" || entry.type === "expense") {
    const item = escapeHtml(entry.item ?? "");
    const quantity = entry.quantity != null ? `${entry.quantity} × ` : "";
    return `${label}: ${quantity}${item} — ${amount}`;
  }

  const party = escapeHtml(entry.partyName ?? "");
  return `${label}: ${party} — ${amount}`;
}

export function formatConfirmation(draft: PendingDraft, language: Language): string {
  const messages = t(language);
  const lines: string[] = [];
  if (draft.transcript) {
    lines.push(escapeHtml(fill(messages.transcriptLabel, { text: draft.transcript })));
    lines.push("");
  }
  for (const entry of draft.parsedJson.entries) {
    lines.push(
      formatEntryLine(
        {
          type: entry.type,
          item: entry.item,
          quantity: entry.quantity,
          amount: entry.amount ?? 0,
          partyName: entry.party_name,
          note: entry.note,
        },
        language,
      ),
    );
  }
  const total = draft.parsedJson.entries.reduce((sum, entry) => sum + (entry.amount ?? 0), 0);
  lines.push("");
  lines.push(`${messages.totalLabel}: ${formatMoney(total)}`);
  lines.push("");
  lines.push(messages.confirmQuestion);
  return lines.join("\n");
}

export function formatUndoPreview(entries: Entry[], language: Language): string {
  const messages = t(language);
  const lines = [fill(messages.undoQuestion, { count: entries.length }), ""];
  for (const entry of entries) lines.push(formatEntryLine(entry, language));
  return lines.join("\n");
}
