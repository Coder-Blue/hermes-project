type LogLevel = "info" | "warn" | "error";

type LogFields = {
  requestId?: string | undefined;
  userId?: string | undefined;
  connectionId?: string | undefined;
  frameType?: string | undefined;
  targetType?: string | undefined;
  targetId?: string | undefined;
  code?: string | undefined;
  status?: number | undefined;
  port?: number | undefined;
  environment?: string | undefined;
  error?: unknown;
};

function write(level: LogLevel, message: string, fields: LogFields): void {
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
    write("info", message, fields);
  },
  warn(message: string, fields: LogFields = {}): void {
    write("warn", message, fields);
  },
  error(message: string, fields: LogFields = {}): void {
    const { error, ...rest } = fields;

    const errorFields =
      error instanceof Error
        ? { errorName: error.name, errorMessage: error.message, stack: error.stack }
        : {};

    write("error", message, { ...rest, ...errorFields });
  },
};
