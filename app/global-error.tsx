"use client";

import posthog from "posthog-js";
import { useEffect } from "react";

const SITE_URL = "https://www.windoorquote.com";
const TITLE = "Something went wrong • WinDoor Quote";
const DESCRIPTION =
  "WinDoor Quote hit an unexpected error. Reload the page or return home to continue browsing window and door manufacturing software.";
const OG_IMAGE = `${SITE_URL}/images/hero.jpg`;

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    posthog.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <meta name="robots" content="noindex, nofollow" />
        <link rel="canonical" href={SITE_URL} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="WinDoor Quote" />
        <meta property="og:url" content={SITE_URL} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:image" content={OG_IMAGE} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={TITLE} />
        <meta name="twitter:description" content={DESCRIPTION} />
        <meta name="twitter:image" content={OG_IMAGE} />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily:
            'var(--font-open-sans), "Open Sans", Arial, sans-serif',
          background: "#f4f8fb",
          color: "#0f1c2a",
        }}
      >
        <main style={{ maxWidth: "28rem", padding: "2rem", textAlign: "center" }}>
          <h1 style={{ margin: "0 0 0.75rem", fontSize: "1.75rem" }}>
            Something went wrong
          </h1>
          <p style={{ margin: "0 0 1.5rem", color: "#5c6b7a", lineHeight: 1.6 }}>
            An unexpected error stopped this page. You can try again or go back
            to the homepage.
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.75rem",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={() => reset()}
              style={{
                minHeight: "44px",
                padding: "0 1.25rem",
                border: 0,
                borderRadius: "8px",
                background: "#12689b",
                color: "#fff",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <a
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "44px",
                padding: "0 1.25rem",
                borderRadius: "8px",
                border: "1px solid #12689b",
                color: "#12689b",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Back to home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
