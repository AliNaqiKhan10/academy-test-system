"use client";

/** Last-resort error page (replaces the root layout), so it is self-contained. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          background: "#f8fafc",
          color: "#0f172a",
        }}
      >
        <title>Something went wrong</title>
        <main role="alert" style={{ textAlign: "center", padding: 24, maxWidth: 420 }}>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ color: "#64748b", fontSize: 14, margin: 0 }}>
            The service is temporarily unavailable. Please try again in a moment.
          </p>
          {error.digest && <p style={{ color: "#94a3b8", fontSize: 12, fontFamily: "monospace" }}>Reference: {error.digest}</p>}
          <button
            onClick={() => retry()}
            style={{
              marginTop: 20,
              padding: "10px 18px",
              borderRadius: 8,
              border: 0,
              background: "#1d4ed8",
              color: "white",
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
