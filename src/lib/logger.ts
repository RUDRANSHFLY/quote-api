const SENSITIVE_KEY_PATTERN =
  /contact|email|phone|authorization|cookie|token|password|secret/i;

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  event: string;
  [key: string]: unknown;
}

export type LogSink = (entry: LogEntry) => void;

/** Redact sensitive keys and embedded email patterns recursively before logging. */
export function sanitizeForLog(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value === 'string') {
    return value.replace(EMAIL_PATTERN, '[REDACTED]');
  }

  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForLog(item, seen));
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, entryValue] of Object.entries(value)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = sanitizeForLog(entryValue, seen);
    }
  }
  return sanitized;
}

const defaultSink: LogSink = (entry) => {
  const line = JSON.stringify(entry);
  if (entry.level === 'error') {
    console.error(line);
  } else if (entry.level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
};

/** Structured JSON logger that strips sensitive fields from all log events. */
export class Logger {
  private readonly sink: LogSink;

  constructor(sink: LogSink = defaultSink) {
    this.sink = sink;
  }

  info(event: string, meta?: Record<string, unknown>): void {
    this.emit('info', event, meta);
  }

  warn(event: string, meta?: Record<string, unknown>): void {
    this.emit('warn', event, meta);
  }

  error(event: string, meta?: Record<string, unknown>): void {
    this.emit('error', event, meta);
  }

  private emit(level: LogLevel, event: string, meta?: Record<string, unknown>): void {
    const safeMeta = meta ? (sanitizeForLog(meta) as Record<string, unknown>) : {};
    this.sink({
      timestamp: new Date().toISOString(),
      level,
      event,
      ...safeMeta,
    });
  }
}

export const logger = new Logger();
