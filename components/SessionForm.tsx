"use client";

/**
 * SessionForm — Create a new capture session
 *
 * Collects userName, gameName, mode, and requires consent checkbox.
 * On submit, creates a session via API and redirects to the session page.
 */

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

interface SessionFormProps {
  /** Defaults to "live" */
  defaultMode?: "live" | "upload";
}

export default function SessionForm({ defaultMode = "live" }: SessionFormProps) {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [gameName, setGameName] = useState("");
  const [mode, setMode] = useState<"live" | "upload">(defaultMode);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!consent) {
      setError("You must agree to the research data collection terms.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userName: userName.trim(), gameName: gameName.trim(), mode }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to create session.");
        return;
      }

      const session = await res.json();
      router.push(`/session/${session._id}`);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} id="session-form">
      <div className="form-group">
        <label htmlFor="userName" className="form-label">
          Researcher Name
        </label>
        <input
          id="userName"
          type="text"
          className="form-input"
          placeholder="e.g. Alex"
          value={userName}
          onChange={(e) => setUserName(e.target.value)}
          required
          disabled={loading}
          autoComplete="off"
        />
      </div>

      <div className="form-group">
        <label htmlFor="gameName" className="form-label">
          Game Title
        </label>
        <input
          id="gameName"
          type="text"
          className="form-input"
          placeholder="e.g. Red Dead Redemption 2"
          value={gameName}
          onChange={(e) => setGameName(e.target.value)}
          required
          disabled={loading}
          autoComplete="off"
        />
      </div>

      <div className="form-group">
        <label htmlFor="captureMode" className="form-label">
          Capture Mode
        </label>
        <div className="mode-toggle" id="captureMode">
          <button
            type="button"
            className={`mode-toggle__btn ${mode === "live" ? "mode-toggle__btn--active" : ""}`}
            onClick={() => setMode("live")}
            disabled={loading}
          >
            <span className="mode-toggle__icon">🖥️</span>
            <span>Live Capture</span>
          </button>
          <button
            type="button"
            className={`mode-toggle__btn ${mode === "upload" ? "mode-toggle__btn--active" : ""}`}
            onClick={() => setMode("upload")}
            disabled={loading}
          >
            <span className="mode-toggle__icon">📁</span>
            <span>Folder Upload</span>
          </button>
        </div>
        <span className="form-hint">
          {mode === "live"
            ? "Captures screenshots every 5 seconds from your screen."
            : "Upload an existing folder of gameplay screenshots."}
        </span>
      </div>

      <div className="consent-box" id="consent-section">
        <div className="checkbox-group">
          <input
            id="consent"
            type="checkbox"
            className="checkbox-input"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            disabled={loading}
          />
          <label htmlFor="consent" className="checkbox-label">
            I consent to the collection and analysis of gameplay screenshots for research
            purposes. I understand that captured images will be stored in cloud storage
            and processed by AI vision models to generate structured aesthetic annotations.
          </label>
        </div>
      </div>

      {error && (
        <div className="alert alert--error mt-md" id="form-error">
          {error}
        </div>
      )}

      <button
        type="submit"
        className="btn btn--primary btn--lg btn--full mt-lg"
        id="start-session-btn"
        disabled={loading || !consent}
      >
        {loading ? (
          <>
            <span className="spinner" /> Creating Session…
          </>
        ) : (
          `Start ${mode === "live" ? "Live Capture" : "Upload"} Session`
        )}
      </button>
    </form>
  );
}
