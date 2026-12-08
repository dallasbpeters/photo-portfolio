import {
  type Attributes,
  type Logger,
  SeverityNumber,
} from "@opentelemetry/api";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from "@opentelemetry/sdk-logs";
import { after } from "next/server";

/**
 * Dedicated PostHog logger. Only the lines passed to `logToPostHog` are
 * exported — the app's own console output and loggers are not attached.
 * Never pass secrets, request bodies or user data in the attributes.
 */

const TRAILING_SLASHES = /\/+$/;

const SEVERITY_NUMBERS = {
  error: SeverityNumber.ERROR,
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
} as const;

let provider: LoggerProvider | null = null;
let logger: Logger | null = null;

// Returns null when PostHog is not configured, so callers never break the app.
function getLogger(): Logger | null {
  if (logger) {
    return logger;
  }
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
  if (!(token && host)) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured"
      );
    }
    return null;
  }
  // Built from the LoggerProvider itself, not the global `logs` API
  provider = new LoggerProvider({
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          url: `${host.replace(TRAILING_SLASHES, "")}/i/v1/logs`,
        }),
      }),
    ],
    resource: resourceFromAttributes({ "service.name": "unruly" }),
  });
  logger = provider.getLogger("unruly");
  return logger;
}

/**
 * Emits one log line to PostHog Logs and returns immediately. The batch is
 * flushed after the response is sent. Never throws.
 */
export function logToPostHog(
  body: string,
  attributes: Attributes = {},
  severity: "info" | "warn" | "error" = "info"
): void {
  try {
    const target = getLogger();
    if (!target) {
      return;
    }
    target.emit({
      attributes,
      body,
      severityNumber: SEVERITY_NUMBERS[severity],
      severityText: severity.toUpperCase(),
    });
    after(async () => {
      try {
        await provider?.forceFlush();
      } catch {
        // Log delivery never breaks the app
      }
    });
  } catch {
    // Logging never breaks the app
  }
}
