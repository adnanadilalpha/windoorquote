import "server-only";

import { SeverityNumber, type AnyValueMap } from "@opentelemetry/api-logs";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";

/**
 * Dedicated PostHog log exporter. Only lines emitted through `logToPostHog`
 * are exported; the app's existing console/other logging is NOT routed here.
 * Server-only (Node runtime). Missing config is a no-op, never an error.
 */

const SERVICE_NAME = "windoorquote-web";
const TOKEN_VAR = "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN";

let provider: LoggerProvider | null | undefined;

function getProvider(): LoggerProvider | null {
  if (provider !== undefined) return provider;

  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = (process.env.NEXT_PUBLIC_POSTHOG_HOST || "").replace(/\/+$/, "");

  if (!token || !/^https?:\/\//.test(host)) {
    if (process.env.NODE_ENV !== "production") {
      const missing = !token ? TOKEN_VAR : "NEXT_PUBLIC_POSTHOG_HOST";
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    provider = null;
    return provider;
  }

  // Constructed provider is used directly (not the global logs API), so a
  // version mismatch between OTel packages cannot silently turn this into a no-op.
  provider = new LoggerProvider({
    resource: resourceFromAttributes({
      "service.name": SERVICE_NAME,
      "deployment.environment": process.env.NODE_ENV ?? "development",
    }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host}/i/v1/logs`,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }),
      }),
    ],
  });
  return provider;
}

type Level = "info" | "warn" | "error";

const SEVERITY: Record<Level, SeverityNumber> = {
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
};

/** Emit one structured line to PostHog Logs. Never throws, never awaits delivery. */
export function logToPostHog(
  level: Level,
  body: string,
  attributes: AnyValueMap = {},
): void {
  try {
    const p = getProvider();
    if (!p) return;
    p.getLogger(SERVICE_NAME).emit({
      body,
      severityNumber: SEVERITY[level],
      severityText: level.toUpperCase(),
      attributes,
    });
  } catch {
    // Logging must never affect the app's own work.
  }
}

/** Bounded, error-safe flush; call from `after()` in short-lived handlers. */
export async function flushPostHogLogs(): Promise<void> {
  try {
    await Promise.race([
      provider ? provider.forceFlush() : Promise.resolve(),
      new Promise<void>((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch {
    // ignore
  }
}

/** Flush and stop the exporter at process shutdown, with a bounded wait. */
export async function shutdownPostHogLogs(): Promise<void> {
  try {
    await Promise.race([
      provider ? provider.shutdown() : Promise.resolve(),
      new Promise<void>((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch {
    // ignore
  }
}
