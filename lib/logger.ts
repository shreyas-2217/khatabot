export type LogLevel = "info" | "warn" | "error";

export interface LogLine {
  level: LogLevel;
  event: string;
  ts: string;
  updateId?: string;
  shopId?: string;
  chatId?: string;
  kind?: string;
  model?: string;
  latencyMs?: number;
  outcome?: string;
  errorCode?: string;
  count?: number;
}

const ALLOWED_FIELDS = new Set([
  "updateId",
  "shopId",
  "chatId",
  "kind",
  "model",
  "latencyMs",
  "outcome",
  "errorCode",
  "count",
]);

export type LogFields = Partial<
  Pick<LogLine, "updateId" | "shopId" | "chatId" | "kind" | "model" | "latencyMs" | "outcome" | "errorCode" | "count">
>;

export interface Logger {
  info(event: string, fields?: LogFields): void;
  warn(event: string, fields?: LogFields): void;
  error(event: string, fields?: LogFields): void;
}

function sanitize(fields: LogFields = {}): LogFields {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (ALLOWED_FIELDS.has(key) && value !== undefined) safe[key] = value;
  }
  return safe as LogFields;
}

export function createLogger(write: (line: LogLine) => void = (line) => console.log(JSON.stringify(line))): Logger {
  const emit = (level: LogLevel, event: string, fields?: LogFields) => {
    write({ level, event, ts: new Date().toISOString(), ...sanitize(fields) });
  };
  return {
    info: (event, fields) => emit("info", event, fields),
    warn: (event, fields) => emit("warn", event, fields),
    error: (event, fields) => emit("error", event, fields),
  };
}
