import type { EntryType, Language, LedgerEntry, ParsedEntry, ParsedPayload } from "@/lib/db/types";

export type ParseOutcome =
  | { kind: "ready"; entries: LedgerEntry[]; transcript: string | null }
  | { kind: "new_message"; entries: LedgerEntry[]; transcript: string | null }
  | { kind: "clarify"; question: string; transcript: string | null }
  | { kind: "empty" };

const FALLBACK_QUESTIONS: Record<Language, Record<"amount" | "item" | "party" | "tooMany", string>> = {
  en: {
    amount: "What was the total amount?",
    item: "What was sold or bought?",
    party: "Whose credit is this?",
    tooMany: "Please send 20 entries or fewer.",
  },
  hi: {
    amount: "कुल रकम कितनी थी?",
    item: "क्या बेचा या खरीदा?",
    party: "यह उधार किसका है?",
    tooMany: "कृपया 20 या कम एंट्री भेजें।",
  },
  kn: {
    amount: "ಒಟ್ಟು ಮೊತ್ತ ಎಷ್ಟು?",
    item: "ಏನು ಮಾರಾಟ ಅಥವಾ ಖರೀದಿ?",
    party: "ಇದು ಯಾರ ಉಧಾರ?",
    tooMany: "ದಯವಿಟ್ಟು 20 ಅಥವಾ ಕಡಿಮೆ ನಮೂದುಗಳನ್ನು ಕಳುಹಿಸಿ.",
  },
};

function cleanText(value: string | null): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function cleanAmount(value: number | null): number | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  return value;
}

function cleanQuantity(value: number | null): number | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  return value;
}

export function missingField(entry: ParsedEntry): "amount" | "item" | "party" | null {
  if (cleanAmount(entry.amount) == null) return "amount";
  if (entry.type === "sale" || entry.type === "expense") {
    if (!cleanText(entry.item)) return "item";
  }
  if (entry.type === "credit_given" || entry.type === "credit_received") {
    if (!cleanText(entry.party_name)) return "party";
  }
  return null;
}

function normalizedType(type: EntryType): EntryType {
  return type;
}

function toLedgerEntry(entry: ParsedEntry): LedgerEntry {
  return {
    type: normalizedType(entry.type),
    item: cleanText(entry.item),
    quantity: cleanQuantity(entry.quantity),
    amount: cleanAmount(entry.amount) as number,
    partyName: cleanText(entry.party_name),
    note: cleanText(entry.note),
  };
}

function clarify(language: Language, field: "amount" | "item" | "party" | "tooMany", question: string | null, transcript: string | null): ParseOutcome {
  const text = cleanText(question);
  return {
    kind: "clarify",
    question: text ?? FALLBACK_QUESTIONS[language][field],
    transcript,
  };
}

export interface NormalizeOptions {
  fallbackLanguage: Language;
  mode?: "parse" | "merge";
}

export function normalizeParse(parsed: ParsedPayload, options: NormalizeOptions): ParseOutcome {
  const language = options.fallbackLanguage;
  const transcript = cleanText(parsed.transcript);

  if (parsed.entries.length > 20) {
    return clarify(language, "tooMany", null, transcript);
  }

  if (parsed.entries.length === 0) {
    if (parsed.needs_clarification) return clarify(language, "amount", parsed.question, transcript);
    return { kind: "empty" };
  }

  if (parsed.needs_clarification) {
    const missing = parsed.entries.map(missingField).find((field) => field != null) ?? "amount";
    return clarify(language, missing, parsed.question, transcript);
  }

  const entries: LedgerEntry[] = [];
  for (const entry of parsed.entries) {
    const missing = missingField(entry);
    if (missing) return clarify(language, missing, parsed.question, transcript);
    entries.push(toLedgerEntry(entry));
  }

  if (options.mode === "merge" && parsed.new_message) {
    return { kind: "new_message", entries, transcript };
  }

  return { kind: "ready", entries, transcript };
}
