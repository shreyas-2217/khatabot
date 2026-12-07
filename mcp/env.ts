import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  // Optional scoping: pins every tool to one shop. When unset, the server
  // auto-detects a single shop and otherwise asks for an explicit shop_id.
  KHATABOT_MCP_SHOP_ID: z.string().uuid().optional(),
  // Read-only is the default posture. Only "1" enables the add_entry write tool.
  KHATABOT_MCP_ALLOW_WRITES: z
    .string()
    .optional()
    .transform((value) => value === "1"),
});

export type McpEnv = z.infer<typeof envSchema>;

export function parseMcpEnv(source: Record<string, string | undefined>): McpEnv {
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
