import type { EntryType, Language, ParsedEntry, ParsedPayload } from "@/lib/db/types";
import type { MergeClarificationInput, ParseResult, Parser } from "@/lib/parser";
import { ParserError } from "@/lib/parser/gemini";
import { missingField, normalizeParse } from "@/lib/parser/normalize";

/**
 * Rule-based fallback parser used when OFFLINE_PARSER=1. It covers the common
 * shop-keeper sentence shapes in English, Hindi, and Kannada without spending
 * any Gemini quota. It never invents values: anything it cannot find is left
 * null and normalizeParse asks a clarification question instead.
 *
 * Audio cannot be transcribed without a model, so voice entries are rejected
 * in offline mode and the bot asks the user to type the entry instead.
 */

const SALE_WORDS = new Set(["sold", "sell", "sale", "बेचा", "बेचे", "बिक्री", "ಮಾರಿದೆ", "ಮಾರಾಟ", "ಮಾರಿದ"]);
const EXPENSE_WORDS = new Set([
  "bought", "buy", "purchase", "purchased", "spent",
  "खरीदा", "खरीदे", "खरीद",
  "ಖರೀದಿಸಿದೆ", "ಖರೀದಿ", "ಖರ್ಚು", "ಖರ್ಚುಮಾಡಿದೆ",
]);
const CREDIT_GIVEN_WORDS = new Set([
  "udhaar", "udhar", "credit", "owes", "owe", "took",
  "उधार", "ಉಧಾರ", "ಬಾಕಿ", "ತಗೊಂಡ",
]);
const CREDIT_RECEIVED_WORDS = new Set([
  "paid", "repaid", "returned",
  "चुकाया", "दिया", "वापस",
  "ಕೊಟ್ಟರು", "ತೀರಿಸಿದರು", "ವಾಪಸ್",
]);

const AMOUNT_WORDS = new Set([
  "rupee", "rupees", "rs", "inr", "rupaye", "rupaiya", "rupay",
  "रुपये", "रुपए", "रुपया",
  "ರೂಪಾಯಿ", "ರೂಪಾಯಿಗೆ", "ರೂ",
]);

const QUANTITY_WORDS = new Set([
  "packet", "packets", "piece", "pieces", "pcs", "pc", "kg", "kgs", "kilo", "kilos",
  "litre", "litres", "liter", "liters", "dozen", "box", "boxes", "bottle", "bottles",
  "पैकेट", "पीस", "किलो", "लीटर",
  "ಪ್ಯಾಕೆಟ್", "ಪೀಸ್", "ಕೆ.ಜಿ", "ಕಿಲೋ", "ಲೀಟರ್", "ಡಜನ್",
]);

const STOPWORDS = new Set([
  // articles, prepositions, particles
  "a", "an", "the", "for", "at", "of", "and", "in", "on", "to", "with", "some", "only", "just",
  "का", "की", "के", "में", "को", "ने", "से", "और",
  "ಮತ್ತು", "ನಲ್ಲಿ", "ಗೆ", "ಅನ್ನು", "ಮೇಲೆ",
  // verbs and type words
  "sold", "sell", "sale", "bought", "buy", "purchase", "purchased", "spent",
  "took", "take", "gave", "give", "paid", "pay", "repaid", "returned", "owes", "owe",
  "credit", "udhaar", "udhar",
  "बेचा", "बेचे", "बिक्री", "खरीदा", "खरीदे", "खरीद", "उधार", "चुकाया", "दिया", "वापस",
  "ಮಾರಿದೆ", "ಮಾರಾಟ", "ಮಾರಿದ", "ಖರೀದಿಸಿದೆ", "ಖರೀದಿ", "ಖರ್ಚು", "ಉಧಾರ", "ಬಾಕಿ", "ತಗೊಂಡ",
  "ಕೊಟ್ಟರು", "ತೀರಿಸಿದರು", "ವಾಪಸ್", "ಖರ್ಚುಮಾಡಿದೆ",
  // units
  ...AMOUNT_WORDS,
  ...QUANTITY_WORDS,
]);

const PER_UNIT_RE = /\b(?:each|per)\b|प्रति|ಪ್ರತಿ/iu;
const NUMBER_RE = /^\d[\d,]*(?:\.\d+)?$/;

interface Token {
  raw: string;
  lower: string;
  isNumber: boolean;
  value: number | null;
}

function cleanToken(raw: string): string {
  return raw.replace(/^[.,;:₹$]+/u, "").replace(/[.,;:₹$]+$/u, "");
}

function tokenize(text: string): Token[] {
  const spaced = text
    .replace(/(\d)([^\s\d.,;:!?()\-–—])/gu, "$1 $2")
    .replace(/([^\s\d.,;:!?()\-–—])(\d)/gu, "$1 $2");

  const tokens: Token[] = [];
  for (const part of spaced.split(/[\s;!?()\-–—]+/u)) {
    const raw = cleanToken(part);
    if (raw.length === 0) continue;
    const isNumber = NUMBER_RE.test(raw);
    tokens.push({
      raw,
      lower: raw.toLowerCase(),
      isNumber,
      value: isNumber ? Number(raw.replace(/,/g, "")) : null,
    });
  }
  return tokens;
}

function splitSegments(text: string): string[] {
  return text
    .replace(/\s+(?:and|और|ಮತ್ತು)\s+/giu, "\n")
    .split(/\n|;/u)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
}

function detectLanguage(text: string, fallback: Language): Language {
  if (/[\u0900-\u097F]/u.test(text)) return "hi";
  if (/[\u0C80-\u0CFF]/u.test(text)) return "kn";
  return fallback;
}

function detectType(tokens: Token[]): { type: EntryType; matched: boolean } {
  const words = tokens.map((token) => token.lower);
  if (words.some((word) => CREDIT_RECEIVED_WORDS.has(word))) return { type: "credit_received", matched: true };
  if (words.some((word) => CREDIT_GIVEN_WORDS.has(word))) return { type: "credit_given", matched: true };
  if (words.some((word) => EXPENSE_WORDS.has(word))) return { type: "expense", matched: true };
  if (words.some((word) => SALE_WORDS.has(word))) return { type: "sale", matched: true };
  return { type: "sale", matched: false };
}

function isQuantityNumber(tokens: Token[], index: number): boolean {
  for (let offset = 1; offset <= 2 && index + offset < tokens.length; offset += 1) {
    if (QUANTITY_WORDS.has(tokens[index + offset].lower)) return true;
  }
  return false;
}

function isAmountNumber(tokens: Token[], index: number): boolean {
  const previous = index > 0 ? tokens[index - 1].lower : "";
  const next = index + 1 < tokens.length ? tokens[index + 1].lower : "";
  if (previous === "for" || previous === "at" || previous === "का" || previous === "ಗೆ") return true;
  if (AMOUNT_WORDS.has(previous) || AMOUNT_WORDS.has(next)) return true;
  return false;
}

function extractItem(tokens: Token[]): string | null {
  const words = tokens
    .filter((token) => !token.isNumber && !STOPWORDS.has(token.lower))
    .map((token) => token.raw);
  return words.length > 0 ? words.join(" ") : null;
}

function extractParty(tokens: Token[], type: EntryType): string | null {
  const keywords = type === "credit_given" ? CREDIT_GIVEN_WORDS : CREDIT_RECEIVED_WORDS;
  const keywordIndex = tokens.findIndex((token) => keywords.has(token.lower));
  if (keywordIndex === -1) return null;

  const collected: string[] = [];
  for (let index = keywordIndex - 1; index >= 0 && collected.length < 3; index -= 1) {
    const token = tokens[index];
    if (token.isNumber || STOPWORDS.has(token.lower)) continue;
    collected.unshift(token.raw);
  }
  return collected.length > 0 ? collected.join(" ") : null;
}

interface SegmentParse {
  type: EntryType;
  item: string | null;
  quantity: number | null;
  amount: number | null;
  partyName: string | null;
}

function parseSegment(segment: string): SegmentParse | null {
  const tokens = tokenize(segment);
  const { type, matched } = detectType(tokens);
  const numbers = tokens.filter((token) => token.value != null);

  // Nothing numeric and no transaction keyword: not a ledger entry (e.g. "hello").
  if (!matched && numbers.length === 0) return null;

  const amountToken =
    [...numbers].reverse().find((token) => !isQuantityNumber(tokens, tokens.indexOf(token))) ?? null;
  const perUnit = PER_UNIT_RE.test(segment);
  const amount = perUnit ? null : amountToken?.value ?? null;

  let quantity: number | null = null;
  if (type === "sale" || type === "expense") {
    const withUnit = numbers.find(
      (token) => token !== amountToken && isQuantityNumber(tokens, tokens.indexOf(token)),
    );
    if (withUnit) {
      quantity = withUnit.value;
    } else if (numbers.length >= 2 && amountToken) {
      const first = numbers[0];
      if (first !== amountToken) quantity = first.value;
    }
  }

  const item = type === "sale" || type === "expense" ? extractItem(tokens) : null;
  const partyName = type === "credit_given" || type === "credit_received" ? extractParty(tokens, type) : null;

  return { type, item, quantity, amount, partyName };
}

function buildPayload(entries: ParsedEntry[], language: Language): ParsedPayload {
  return {
    transcript: null,
    language,
    entries,
    confidence: 0.6,
    needs_clarification: false,
    question: null,
    clarification_resolved: false,
    new_message: false,
  };
}

function parseTextPayload(text: string, language: Language): ParseResult {
  const trimmed = text.trim();
  const detected = detectLanguage(trimmed, language);

  const entries: ParsedEntry[] = [];
  for (const segment of splitSegments(trimmed)) {
    const parsed = parseSegment(segment);
    if (!parsed) continue;
    entries.push({
      type: parsed.type,
      item: parsed.item,
      quantity: parsed.quantity,
      amount: parsed.amount,
      party_name: parsed.partyName,
      note: null,
    });
  }

  const raw = buildPayload(entries, detected);
  return { outcome: normalizeParse(raw, { fallbackLanguage: language }), raw };
}

function parseBareAmount(reply: string): number | null {
  const tokens = tokenize(reply);
  const numbers = tokens.filter((token) => token.value != null);
  if (numbers.length !== 1) return null;
  const leftovers = tokens.filter(
    (token) => token.value == null && token.lower.length > 0 && !AMOUNT_WORDS.has(token.lower),
  );
  return leftovers.length === 0 ? numbers[0].value : null;
}

function fillSinglePartial(partial: ParsedEntry[], reply: string): ParsedEntry[] | null {
  if (partial.length !== 1) return null;
  const entry = { ...partial[0] };
  const missing = missingField(entry);
  if (missing == null) return null;

  if (missing === "amount") {
    const amount = parseBareAmount(reply);
    if (amount == null) return null;
    entry.amount = amount;
    return [entry];
  }

  const words = reply.trim();
  if (words.length === 0 || /[0-9]/u.test(words) || parseBareAmount(reply) != null) return null;
  if (missing === "item") entry.item = words;
  else entry.party_name = words;
  return [entry];
}

export function createOfflineParser(): Parser {
  return {
    async parseText(text: string, language: Language): Promise<ParseResult> {
      return parseTextPayload(text, language);
    },

    async parseVoice(): Promise<ParseResult> {
      // No model means no transcription; the bot asks the user to type instead.
      throw new ParserError("upstream");
    },

    async mergeClarification(input: MergeClarificationInput): Promise<ParseResult> {
      if (input.reply.kind === "voice") throw new ParserError("upstream");
      const language = input.shopLanguage;

      const filled = fillSinglePartial(input.partial, input.reply.text);
      if (filled) {
        const raw = buildPayload(filled, detectLanguage(input.reply.text, language));
        raw.clarification_resolved = true;
        return { outcome: normalizeParse(raw, { fallbackLanguage: language, mode: "merge" }), raw };
      }

      const fresh = parseTextPayload(input.reply.text, language);
      if (fresh.outcome.kind === "ready" && fresh.raw.entries.length > 0) {
        const raw = { ...fresh.raw, new_message: true };
        return { outcome: { ...fresh.outcome, kind: "new_message" }, raw };
      }

      // Nothing usable in the reply: normalize will re-ask about the missing field.
      const raw = buildPayload(input.partial, language);
      return { outcome: normalizeParse(raw, { fallbackLanguage: language, mode: "merge" }), raw };
    },
  };
}
