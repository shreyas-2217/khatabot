import type { ParsedPayload } from "@/lib/db/types";
import { buildRepairPrompt } from "@/lib/parser/prompt";
import { AiParseSchema, PARSER_JSON_SCHEMA } from "@/lib/parser/schema";

export type ParserErrorCode = "rate_limited" | "timeout" | "upstream" | "invalid_json";

export class ParserError extends Error {
  code: ParserErrorCode;

  constructor(code: ParserErrorCode) {
    super(`Parser failed: ${code}`);
    this.name = "ParserError";
    this.code = code;
  }
}

export interface AudioInput {
  data: Uint8Array;
  mimeType: string;
}

export interface GeminiGenerateInput {
  prompt: string;
  audio?: AudioInput;
}

export type GeminiResponse = Record<string, unknown>;

export interface GeminiClient {
  generate(input: GeminiGenerateInput): Promise<GeminiResponse>;
}

export interface GeminiClientOptions {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
  /** Injectable delay for tests. Defaults to a real setTimeout. */
  sleep?: (ms: number) => Promise<void>;
}

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";
const TIMEOUT_MS = 20_000;
const FAST_FAIL_MS = 4_000;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);
const RATE_LIMIT_RETRIES = 2;
const RATE_LIMIT_BASE_DELAY_MS = 400;

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export function createGeminiClient({
  apiKey,
  model,
  fetchImpl = fetch,
  sleep = defaultSleep,
}: GeminiClientOptions): GeminiClient {
  return {
    async generate({ prompt, audio }) {
      const input: Record<string, unknown>[] = [{ type: "text", text: prompt }];
      if (audio) {
        input.push({
          type: "audio",
          mime_type: audio.mimeType,
          data: Buffer.from(audio.data).toString("base64"),
        });
      }

      const url = ENDPOINT;
      const init: RequestInit = {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
          "Api-Revision": API_REVISION,
        },
        body: JSON.stringify({
          model,
          input,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: PARSER_JSON_SCHEMA,
          },
          store: false,
          generation_config: { temperature: 0.1 },
        }),
      };
      const send = () => fetchImpl(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });

      let response: Response;
      try {
        // The free tier briefly returns 503 during demand spikes. Retry only when the first
        // attempt failed fast, so a slow queue does not double the user's wait.
        const startedAt = Date.now();
        response = await send();
        if (RETRYABLE_STATUSES.has(response.status) && Date.now() - startedAt < FAST_FAIL_MS) {
          response = await send();
        }
        // The free tier also rate-limits per minute (429). Back off briefly and retry a
        // couple of times before giving up, so a short burst does not fail the user.
        for (let attempt = 1; response.status === 429 && attempt <= RATE_LIMIT_RETRIES; attempt += 1) {
          await sleep(RATE_LIMIT_BASE_DELAY_MS * 2 ** (attempt - 1));
          response = await send();
        }
      } catch (error) {
        const name = error instanceof Error ? error.name : "";
        if (name === "AbortError" || name === "TimeoutError") throw new ParserError("timeout");
        throw new ParserError("upstream");
      }

      if (response.status === 429 || response.status === 503) throw new ParserError("rate_limited");
      if (response.status === 408 || response.status === 504) throw new ParserError("timeout");
      if (!response.ok) throw new ParserError("upstream");

      return (await response.json().catch(() => ({}))) as GeminiResponse;
    },
  };
}

export function extractOutputText(response: unknown): string | null {
  if (response == null || typeof response !== "object") return null;
  const record = response as Record<string, unknown>;
  if (typeof record.output_text === "string") return record.output_text;
  if (typeof record.text === "string") return record.text;

  const queue: unknown[] = Object.values(record);
  while (queue.length > 0) {
    const current = queue.shift();
    if (current == null) continue;
    if (Array.isArray(current)) {
      queue.push(...current);
      continue;
    }
    if (typeof current === "object") {
      const node = current as Record<string, unknown>;
      if (node.type === "text" && typeof node.text === "string") return node.text;
      queue.push(...Object.values(node));
    }
  }
  return null;
}

export function parseJsonLoose(text: string): unknown {
  const stripped = text.replace(/```(?:json)?/gi, "").trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(stripped.slice(start, end + 1));
  } catch {
    return null;
  }
}

export async function requestAndValidate(
  gemini: GeminiClient,
  prompt: string,
  audio?: AudioInput,
): Promise<ParsedPayload> {
  const first = await gemini.generate({ prompt, audio });
  const firstText = extractOutputText(first);
  const firstJson = firstText ? parseJsonLoose(firstText) : null;
  const firstParsed = firstJson == null ? null : AiParseSchema.safeParse(firstJson);
  if (firstParsed?.success) return firstParsed.data;

  const issues = firstParsed && !firstParsed.success ? firstParsed.error.issues.map((issue) => issue.path.join(".")) : [];
  const repairPrompt = buildRepairPrompt(firstText ?? "", issues);

  const second = await gemini.generate({ prompt: repairPrompt, audio });
  const secondText = extractOutputText(second);
  const secondJson = secondText ? parseJsonLoose(secondText) : null;
  const secondParsed = secondJson == null ? null : AiParseSchema.safeParse(secondJson);
  if (secondParsed?.success) return secondParsed.data;

  throw new ParserError("invalid_json");
}
