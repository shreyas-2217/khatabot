import { z } from "zod";

const envSchema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().min(1),
  TELEGRAM_WEBHOOK_SECRET: z.string().min(8),
  GEMINI_API_KEY: z.string().min(1),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  DATABASE_URL: z.string().min(1),
  DASHBOARD_LINK_SECRET: z.string().min(32),
  CRON_SECRET: z.string().min(8),
  APP_URL: z.string().url(),
  OFFLINE_PARSER: z
    .enum(["0", "1"])
    .default("0")
    .transform((value) => value === "1"),
  PER_CHAT_DAILY_LIMIT: z.coerce.number().int().positive().default(30),
  BOT_BLOCKLIST: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    ),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const fields = result.error.issues
      .map((issue) => issue.path.join(".") || "environment")
      .filter((field, index, all) => all.indexOf(field) === index)
      .join(", ");
    throw new Error(`Invalid environment: ${fields}`);
  }
  return result.data;
}

let cached: Env | null = null;

export function getEnv(): Env {
  if (!cached) cached = parseEnv(process.env);
  return cached;
}
