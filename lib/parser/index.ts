import { createHash } from "node:crypto";
import type { Language, ParsedEntry } from "@/lib/db/types";
import {
  extractOutputText,
  ParserError,
  requestAndValidate,
  type AudioInput,
  type GeminiClient,
} from "@/lib/parser/gemini";
import { createMinuteCache } from "@/lib/parser/cache";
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

export interface CreateParserOptions {
  gemini: GeminiClient;
  /** Current time in ms, for the minute cache. Injectable for tests. */
  now?: () => number;
  /** Set false to bypass the cache (defaults to true). */
  cache?: boolean;
}

function audioFingerprint(audio: AudioInput): string {
  return createHash("sha256")
    .update(Buffer.from(audio.data))
    .update(`|${audio.mimeType}`)
    .digest("hex");
}

export function createParser({
  gemini,
  now = Date.now,
  cache = true,
}: CreateParserOptions): Parser {
  const memo = cache ? createMinuteCache<ParseResult>({ now }) : null;

  async function parseThroughCache(
    key: string,
    compute: () => Promise<ParseResult>,
  ): Promise<ParseResult> {
    const hit = memo?.get(key);
    if (hit) return hit;
    const result = await compute();
    memo?.set(key, result);
    return result;
  }

  async function parseText(text: string, language: Language): Promise<ParseResult> {
    return parseThroughCache(`text:${language}:${text}`, async () => {
      const prompt = buildParsePrompt({ shopLanguage: language, hasAudio: false });
      const raw = await requestAndValidate(gemini, `${prompt}\n\nMessage: ${JSON.stringify(text)}`);
      return { outcome: normalizeParse(raw, { fallbackLanguage: language }), raw };
    });
  }

  async function parseVoice(audio: AudioInput, language: Language): Promise<ParseResult> {
    return parseThroughCache(`voice:${language}:${audioFingerprint(audio)}`, async () => {
      const prompt = buildParsePrompt({ shopLanguage: language, hasAudio: true });
      const raw = await requestAndValidate(gemini, prompt, audio);
      return { outcome: normalizeParse(raw, { fallbackLanguage: language }), raw };
    });
  }

  async function mergeClarification(input: MergeClarificationInput): Promise<ParseResult> {
    const replyKey =
      input.reply.kind === "text"
        ? `text:${input.reply.text}`
        : `voice:${audioFingerprint(input.reply.audio)}`;
    const key = `merge:${input.shopLanguage}:${input.question}:${JSON.stringify(input.partial)}:${replyKey}`;
    return parseThroughCache(key, async () => {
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
    });
  }

  return { parseText, parseVoice, mergeClarification };
}

export { extractOutputText };
