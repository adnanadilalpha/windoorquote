export async function register() {
  // PostHog log export is Node-only (OTLP/HTTP); skip the edge runtime.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { logToPostHog, shutdownPostHogLogs } = await import(
    "./lib/logging/posthog-logs"
  );

  // Emit and move on: delivery is batched in the background and never awaited at boot.
  logToPostHog("info", "server started", {
    "app.runtime": "nodejs",
    "app.env": process.env.NODE_ENV ?? "development",
  });

  // Flush only at shutdown, with a bounded wait.
  process.once("SIGTERM", () => {
    void shutdownPostHogLogs();
  });
}
