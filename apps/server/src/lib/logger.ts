type LogLevel = "info" | "warn" | "error";

type LogFields = {
  requestId?: string | undefined;
  userId?: string | undefined;
  connectionId?: string | undefined;
  eventType?: string | undefined;
  roomId?: string | undefined;
  frameType?: string | undefined;
  targetType?: string | undefined;
  targetId?: string | undefined;
  method?: string | undefined;
  path?: string | undefined;
  durationMs?: number | undefined;
  code?: string | undefined;
  status?: number | undefined;
  port?: number | undefined;
  environment?: string | undefined;
  channel?: string | undefined;
  error?: unknown;
};

type WriteFields = Omit<LogFields, "error"> & {
  errorName?: string | undefined;
  errorMessage?: string | undefined;
  stack?: string | undefined;
};

function sanitizeErrorText(text: string): string {
  return text
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\bsfu_[A-Za-z0-9_-]+/g, "[REDACTED_SFU_TOKEN]")
    .replace(/\b(token|apiKey|secret)=([^\s&]+)/gi, "$1=[REDACTED]");
}

function withErrorFields(fields: LogFields): WriteFields {
  const { error, ...rest } = fields;
  const payload: WriteFields = { ...rest };

  if (error instanceof Error) {
    payload.errorName = error.name;
    payload.errorMessage = sanitizeErrorText(error.message);

    if (error.stack !== undefined) {
      payload.stack = sanitizeErrorText(error.stack);
    }
  }

  return payload;
}

function write(level: LogLevel, message: string, fields: WriteFields): void {
  const entry = {
    level,
    message,
    time: new Date().toISOString(),
    ...fields,
  };

  const line = JSON.stringify(entry);

  if (level === "error") {
    console.error(line);

    return;
  }

  if (level === "warn") {
    console.warn(line);

    return;
  }

  console.log(line);
}

export const logger = {
  info(message: string, fields: LogFields = {}): void {
    write("info", message, withErrorFields(fields));
  },
  warn(message: string, fields: LogFields = {}): void {
    write("warn", message, withErrorFields(fields));
  },
  error(message: string, fields: LogFields = {}): void {
    write("error", message, withErrorFields(fields));
  },
};
