import type { Language, ParsedEntry } from "@/lib/db/types";
import {
  extractOutputText,
  ParserError,
  requestAndValidate,
  type AudioInput,
  type GeminiClient,
} from "@/lib/parser/gemini";
import { normalizeParse, type ParseOutcome } from "@/lib/parser/normalize";
import { buildMergePrompt, buildParsePrompt } from "@/lib/parser/prompt";
import type { ParsedPayload } from "@/lib/db/types";

export type { AudioInput, ParserErrorCode } from "@/lib/parser/gemini";
export { ParserError } from "@/lib/parser/gemini";
export type { ParseOutcome } from "@/lib/parser/normalize";

export interface ParseResult {
  outcome: ParseOutcome;
  raw: ParsedPayload;
}

export type MergeReply =
  | { kind: "text"; text: string }
  | { kind: "voice"; audio: AudioInput };

export interface MergeClarificationInput {
  partial: ParsedEntry[];
  question: string;
  reply: MergeReply;
  shopLanguage: Language;
  attempts: number;
}

export interface Parser {
  parseText(text: string, language: Language): Promise<ParseResult>;
  parseVoice(audio: AudioInput, language: Language): Promise<ParseResult>;
  mergeClarification(input: MergeClarificationInput): Promise<ParseResult>;
}

export function createParser({ gemini }: { gemini: GeminiClient }): Parser {
  async function parseText(text: string, language: Language): Promise<ParseResult> {
    const prompt = buildParsePrompt({ shopLanguage: language, hasAudio: false });
    const raw = await requestAndValidate(gemini, `${prompt}\n\nMessage: ${JSON.stringify(text)}`);
    return { outcome: normalizeParse(raw, { fallbackLanguage: language }), raw };
  }

  async function parseVoice(audio: AudioInput, language: Language): Promise<ParseResult> {
    const prompt = buildParsePrompt({ shopLanguage: language, hasAudio: true });
    const raw = await requestAndValidate(gemini, prompt, audio);
    return { outcome: normalizeParse(raw, { fallbackLanguage: language }), raw };
  }

  async function mergeClarification(input: MergeClarificationInput): Promise<ParseResult> {
    const hasAudio = input.reply.kind === "voice";
    const prompt = buildMergePrompt({
      shopLanguage: input.shopLanguage,
      partial: input.partial,
      question: input.question,
      reply: input.reply.kind === "text" ? input.reply.text : null,
      hasAudio,
    });
    const raw = await requestAndValidate(
      gemini,
      prompt,
      input.reply.kind === "voice" ? input.reply.audio : undefined,
    );
    return {
      outcome: normalizeParse(raw, { fallbackLanguage: input.shopLanguage, mode: "merge" }),
      raw,
    };
  }

  return { parseText, parseVoice, mergeClarification };
}

export { extractOutputText };
