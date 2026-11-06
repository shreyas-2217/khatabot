import type { Language, ParsedEntry } from "@/lib/db/types";

interface ParsePromptInput {
  shopLanguage: Language;
  hasAudio: boolean;
}

export function buildParsePrompt({ shopLanguage, hasAudio }: ParsePromptInput): string {
  const languageName = shopLanguage === "hi" ? "Hindi" : shopLanguage === "kn" ? "Kannada" : "English";
  return [
    "You are a careful bookkeeping parser for a small Indian shop.",
    `The shopkeeper's preferred language is ${languageName}. Accept English, Hindi (Devanagari or Latin transliteration), and Kannada (script or Latin transliteration).`,
    "Return only JSON that matches the provided schema. Do not add commentary.",
    "",
    "Rules:",
    "- amount is the total amount in rupees, never a per-unit rate. If the sentence is ambiguous about per-unit versus total, set needs_clarification and ask one short question.",
    "- Never invent an amount, item, or party name. If a required value is missing, set needs_clarification and ask one short question in the shopkeeper's language.",
    "- credit_given means a customer took goods or money on udhaar. credit_received means a customer repaid.",
    "- A sale or expense needs an item and an amount. A credit entry needs a party name and an amount.",
    "- Relative dates are ignored; the entry belongs to today.",
    "- Return at most 20 entries. If the message contains more, set needs_clarification and ask the shopkeeper to send fewer.",
    "- Use null for unknown item, quantity, party_name, or note.",
    "- quantity is the number of units sold or bought, when stated.",
    hasAudio
      ? "- The input contains an audio recording. Transcribe it into `transcript` in its original language, then extract the entries."
      : "- If a transcript is already present in the input, keep it; otherwise use null.",
    "",
    "Schema reminder: entries[] with type, item, quantity, amount, party_name, note; plus language, confidence, needs_clarification, question, clarification_resolved, new_message.",
  ].join("\n");
}

interface MergePromptInput {
  shopLanguage: Language;
  partial: ParsedEntry[];
  question: string;
  reply: string | null;
  hasAudio: boolean;
}

export function buildMergePrompt({ shopLanguage, partial, question, reply, hasAudio }: MergePromptInput): string {
  const languageName = shopLanguage === "hi" ? "Hindi" : shopLanguage === "kn" ? "Kannada" : "English";
  return [
    "You are merging a shopkeeper's clarification reply into a partially parsed ledger entry.",
    `The shopkeeper's preferred language is ${languageName}.`,
    "Return only JSON that matches the provided schema.",
    "",
    `Previously parsed partial entries: ${JSON.stringify(partial)}`,
    `You asked: ${JSON.stringify(question)}`,
    hasAudio
      ? "The reply is in the attached audio. Transcribe it into `transcript`, then merge it."
      : `The reply is: ${JSON.stringify(reply ?? "")}`,
    "",
    "Rules:",
    "- Merge the reply into the partial entries only when it answers the question.",
    "- If the reply describes a different, new transaction, set new_message to true and return the new entries instead.",
    "- If the reply is still missing a required value, keep needs_clarification true and ask one short question.",
    "- Never invent an amount, item, or party name.",
    "- Set clarification_resolved to true when the partial entry is now complete.",
    "- amount is the total, not a per-unit rate.",
  ].join("\n");
}

export function buildRepairPrompt(previousText: string, issues: string[]): string {
  return [
    "The previous response was not valid JSON for the required schema.",
    `Issues: ${issues.length > 0 ? issues.join("; ") : "invalid JSON"}`,
    "Previous response:",
    previousText.slice(0, 4000),
    "",
    "Return the corrected JSON only. Do not add commentary.",
  ].join("\n");
}
