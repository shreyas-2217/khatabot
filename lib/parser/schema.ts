import { z } from "zod";
import type { ParsedPayload } from "@/lib/db/types";

const nullableText = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    if (value == null) return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  });

const nullableNumber = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((value) => {
    if (value == null || value === "") return null;
    const num = typeof value === "string" ? Number(value.replace(/,/g, "").trim()) : value;
    return Number.isFinite(num) ? num : null;
  });

const entrySchema = z.object({
  type: z.enum(["sale", "expense", "credit_given", "credit_received"]),
  item: nullableText,
  quantity: nullableNumber,
  amount: nullableNumber,
  party_name: nullableText,
  note: nullableText,
});

const rawSchema = z.object({
  transcript: nullableText,
  language: z.enum(["en", "hi", "kn", "mixed", "unknown"]).catch("unknown"),
  entries: z.array(entrySchema).max(20).optional().transform((value) => value ?? []),
  confidence: z
    .union([z.number(), z.string()])
    .optional()
    .transform((value) => {
      const num = typeof value === "string" ? Number(value) : value;
      if (num == null || !Number.isFinite(num)) return 0;
      return Math.min(1, Math.max(0, num));
    }),
  needs_clarification: z.boolean().optional().transform((value) => value ?? false),
  question: nullableText,
  clarification_resolved: z.boolean().optional().transform((value) => value ?? false),
  new_message: z.boolean().optional().transform((value) => value ?? false),
});

export const AiParseSchema = rawSchema.transform((value): ParsedPayload => ({
  transcript: value.transcript,
  language: value.language,
  entries: value.entries,
  confidence: value.confidence,
  needs_clarification: value.needs_clarification,
  question: value.question,
  clarification_resolved: value.clarification_resolved,
  new_message: value.new_message,
}));

export type AiParse = z.infer<typeof AiParseSchema>;

const entryJsonSchema = {
  type: "object",
  properties: {
    type: { type: "string", enum: ["sale", "expense", "credit_given", "credit_received"] },
    item: { type: "string", nullable: true },
    quantity: { type: "number", nullable: true },
    amount: { type: "number", nullable: true },
    party_name: { type: "string", nullable: true },
    note: { type: "string", nullable: true },
  },
  required: ["type", "item", "quantity", "amount", "party_name", "note"],
  additionalProperties: false,
} as const;

export const PARSER_JSON_SCHEMA = {
  type: "object",
  properties: {
    transcript: { type: "string", nullable: true },
    language: { type: "string", enum: ["en", "hi", "kn", "mixed", "unknown"] },
    entries: { type: "array", maxItems: 20, items: entryJsonSchema },
    confidence: { type: "number" },
    needs_clarification: { type: "boolean" },
    question: { type: "string", nullable: true },
    clarification_resolved: { type: "boolean" },
    new_message: { type: "boolean" },
  },
  required: [
    "language",
    "entries",
    "confidence",
    "needs_clarification",
    "question",
    "clarification_resolved",
    "new_message",
  ],
  additionalProperties: false,
} as const;
