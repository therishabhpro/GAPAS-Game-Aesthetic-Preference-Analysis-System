"use client";

/**
 * Researcher Dashboard
 *
 * Shows all sessions with status, screenshot counts, and actions.
 * Includes "Analyze Session" action that triggers VLM analysis
 * and displays real-time progress.
 */

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Nav from "@/components/Nav";

interface SessionSummary {
  _id: string;
  userName: string;
  gameName: string;
  mode: "live" | "upload";
  status: "active" | "stopped" | "analyzing" | "analyzed";
  startedAt: string;
  stoppedAt: string | null;
  screenshotCount: number;
  duplicatesRemoved: number;
  createdAt: string;
}

interface AnalysisResult {
  total: number;
  succeeded: number;
  failed: number;
  errors: Array<{ screenshotId: string; error: string }>;
  message: string;
}

export default function ResearcherDashboard() {
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Analysis state
  const [analyzingSessionId, setAnalyzingSessionId] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Export state
  const [exportFormat, setExportFormat] = useState<"csv" | "json" | "xlsx">("csv");
  const [exportFilter, setExportFilter] = useState<"all" | "session" | "user" | "game">("all");
  const [exportFilterValue, setExportFilterValue] = useState("");
  const [exportValidOnly, setExportValidOnly] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      const res = await fetch("/api/sessions?limit=100");
      if (!res.ok) throw new Error("Failed to load sessions.");
      const data = await res.json();
      setSessions(data);
    } catch {
      setError("Failed to load sessions. Make sure the database is connected.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  // ─── Analyze Session ─────────────────────────────────────────
  async function handleAnalyze(sessionId: string, reanalyze: boolean = false) {
    setAnalyzingSessionId(sessionId);
    setAnalysisResult(null);
    setAnalysisError(null);

    // Optimistically update session status in UI
    setSessions((prev) =>
      prev.map((s) => (s._id === sessionId ? { ...s, status: "analyzing" as const } : s))
    );

    try {
      const res = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, reanalyze }),
      });

      if (!res.ok) {
        const data = await res.json();
        setAnalysisError(data.error || "Analysis failed.");
        // Revert status
        await loadSessions();
        return;
      }

      const result: AnalysisResult = await res.json();
      setAnalysisResult(result);

      // Refresh sessions to get updated statuses
      await loadSessions();
    } catch {
      setAnalysisError("Network error during analysis.");
      await loadSessions();
    } finally {
      setAnalyzingSessionId(null);
    }
  }

  // ─── Export Dataset ──────────────────────────────────────────
  async function handleExport(overrideParams?: string) {
    setExporting(true);
    try {
      const params = overrideParams || buildExportParams();
      const url = `/api/export?${params}`;

      const res = await fetch(url);
      if (!res.ok) {
        const data = await res.json();
        setAnalysisError(data.error || "Export failed.");
        return;
      }

      // Trigger browser download
      const blob = await res.blob();
      const contentDisposition = res.headers.get("Content-Disposition") || "";
      const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
      const filename = filenameMatch?.[1] || `gapas_export.${exportFormat === "xlsx" ? "xlsx" : exportFormat}`;

      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch {
      setAnalysisError("Export failed. Check your connection.");
    } finally {
      setExporting(false);
    }
  }

  function buildExportParams(): string {
    const params = new URLSearchParams();
    params.set("format", exportFormat);
    if (exportValidOnly) params.set("validOnly", "true");

    if (exportFilter === "session" && exportFilterValue) {
      params.set("sessionId", exportFilterValue);
    } else if (exportFilter === "user" && exportFilterValue) {
      params.set("userName", exportFilterValue);
    } else if (exportFilter === "game" && exportFilterValue) {
      params.set("gameName", exportFilterValue);
    }

    return params.toString();
  }

  function handleSessionExport(sessionId: string, format: "csv" | "json" | "xlsx") {
    const params = new URLSearchParams();
    params.set("format", format);
    params.set("sessionId", sessionId);
    if (exportValidOnly) params.set("validOnly", "true");
    handleExport(params.toString());
  }

  function handleMasterExport(format: "csv" | "xlsx" = "csv") {
    const params = new URLSearchParams();
    params.set("format", format);
    params.set("master", "true");
    handleExport(params.toString());
  }

  // ─── Helpers ─────────────────────────────────────────────────
  function formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function statusBadge(status: string) {
    return `badge badge--${status}`;
  }

  function canAnalyze(session: SessionSummary): boolean {
    return (
      (session.status === "stopped" || session.status === "analyzed") &&
      session.screenshotCount > 0
    );
  }

  function canExport(session: SessionSummary): boolean {
    return session.status === "analyzed";
  }

  // Unique values for filter dropdowns
  const uniqueUsers = [...new Set(sessions.map((s) => s.userName))];
  const uniqueGames = [...new Set(sessions.map((s) => s.gameName))];
  const analyzedSessionsList = sessions.filter((s) => s.status === "analyzed");

  // Compute summary stats
  const totalSessions = sessions.length;
  const totalScreenshots = sessions.reduce((sum, s) => sum + (s.screenshotCount || 0), 0);
  const activeSessions = sessions.filter((s) => s.status === "active").length;
  const analyzedSessions = sessions.filter((s) => s.status === "analyzed").length;

  return (
    <div className="page">
      <Nav />

      <main className="page__content">
        <div className="container">
          <div className="animate-fade-in">
            <h1>Researcher Dashboard</h1>
            <p className="mt-sm">Manage sessions, run VLM analysis, and review results.</p>
          </div>

          {/* Stats Cards */}
          <div className="stats-grid mt-xl animate-fade-in" style={{ animationDelay: "100ms" }}>
            <div className="stat-card">
              <span className="stat-card__value">{totalSessions}</span>
              <span className="stat-card__label">Total Sessions</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__value">{totalScreenshots}</span>
              <span className="stat-card__label">Total Screenshots</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__value">{activeSessions}</span>
              <span className="stat-card__label">Active</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__value">{analyzedSessions}</span>
              <span className="stat-card__label">Analyzed</span>
            </div>
          </div>

          {/* Analysis Result Banner */}
          {analysisResult && (
            <div className="mt-lg animate-fade-in">
              <div className={`alert ${analysisResult.failed > 0 ? "alert--warning" : "alert--success"}`}>
                <strong>Analysis Complete:</strong> {analysisResult.succeeded} succeeded,{" "}
                {analysisResult.failed} failed out of {analysisResult.total} screenshots.
              </div>
              {analysisResult.errors.length > 0 && (
                <details className="upload-skipped mt-sm">
                  <summary className="text-sm text-error" style={{ cursor: "pointer" }}>
                    {analysisResult.errors.length} error{analysisResult.errors.length > 1 ? "s" : ""}
                  </summary>
                  <ul className="upload-skipped__list mt-sm">
                    {analysisResult.errors.map((e, i) => (
                      <li key={i} className="text-xs text-muted">
                        {e.screenshotId}: {e.error}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <button
                className="btn btn--ghost btn--sm mt-sm"
                onClick={() => setAnalysisResult(null)}
              >
                Dismiss
              </button>
            </div>
          )}

          {analysisError && (
            <div className="mt-lg animate-fade-in">
              <div className="alert alert--error">{analysisError}</div>
              <button
                className="btn btn--ghost btn--sm mt-sm"
                onClick={() => setAnalysisError(null)}
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Export Controls */}
          {analyzedSessions > 0 && (
            <div className="mt-xl animate-fade-in" style={{ animationDelay: "150ms" }}>
              <div className="card" id="export-panel">
                <h2 className="card__title mb-md">Export Dataset</h2>
                <div className="export-controls">
                  <div className="export-row">
                    <div className="form-group form-group--inline">
                      <label className="form-label" htmlFor="export-format">Format</label>
                      <select
                        id="export-format"
                        className="form-input form-input--sm"
                        value={exportFormat}
                        onChange={(e) => setExportFormat(e.target.value as "csv" | "json")}
                      >
                        <option value="csv">CSV (63 columns)</option>
                        <option value="json">JSON (with metadata)</option>
                        <option value="xlsx">Excel (with thumbnails)</option>
                      </select>
                    </div>

                    <div className="form-group form-group--inline">
                      <label className="form-label" htmlFor="export-filter">Filter</label>
                      <select
                        id="export-filter"
                        className="form-input form-input--sm"
                        value={exportFilter}
                        onChange={(e) => {
                          setExportFilter(e.target.value as "all" | "session" | "user" | "game");
                          setExportFilterValue("");
                        }}
                      >
                        <option value="all">All analyzed data</option>
                        <option value="session">By session</option>
                        <option value="user">By participant</option>
                        <option value="game">By game</option>
                      </select>
                    </div>

                    {exportFilter === "session" && (
                      <div className="form-group form-group--inline">
                        <select
                          className="form-input form-input--sm"
                          value={exportFilterValue}
                          onChange={(e) => setExportFilterValue(e.target.value)}
                          id="export-session-select"
                        >
                          <option value="">Select session…</option>
                          {analyzedSessionsList.map((s) => (
                            <option key={s._id} value={s._id}>
                              {s.gameName} — {s.userName} ({s.screenshotCount} shots)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {exportFilter === "user" && (
                      <div className="form-group form-group--inline">
                        <select
                          className="form-input form-input--sm"
                          value={exportFilterValue}
                          onChange={(e) => setExportFilterValue(e.target.value)}
                          id="export-user-select"
                        >
                          <option value="">Select participant…</option>
                          {uniqueUsers.map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {exportFilter === "game" && (
                      <div className="form-group form-group--inline">
                        <select
                          className="form-input form-input--sm"
                          value={exportFilterValue}
                          onChange={(e) => setExportFilterValue(e.target.value)}
                          id="export-game-select"
                        >
                          <option value="">Select game…</option>
                          {uniqueGames.map((g) => (
                            <option key={g} value={g}>{g}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="export-row mt-md">
                    <label className="checkbox-group" style={{ fontSize: "0.875rem" }}>
                      <input
                        type="checkbox"
                        className="checkbox-input"
                        checked={exportValidOnly}
                        onChange={(e) => setExportValidOnly(e.target.checked)}
                        id="export-valid-only"
                      />
                      <span className="checkbox-label">Export only validated analyses</span>
                    </label>
                    <div className="flex gap-sm">
                      <button
                        className="btn btn--primary"
                        onClick={() => handleExport()}
                        disabled={exporting || (exportFilter !== "all" && !exportFilterValue)}
                        id="export-btn"
                      >
                        {exporting ? (
                          <><span className="spinner spinner--xs" /> Exporting…</>
                        ) : (
                          `Download Session ${exportFormat.toUpperCase()}`
                        )}
                      </button>

                      <button
                        className="btn btn--secondary"
                        onClick={() => handleMasterExport("csv")}
                        disabled={exporting}
                        id="export-master-btn"
                        title="Exports every analyzed session from the Traits collection"
                      >
                        {exporting ? (
                          <><span className="spinner spinner--xs" /> Exporting…</>
                        ) : (
                          `Download Master Dataset`
                        )}
                      </button>
                      <button
                        className="btn btn--secondary"
                        onClick={() => handleMasterExport("xlsx")}
                        disabled={exporting}
                        id="export-master-excel-btn"
                        title="Master Dataset as Excel with thumbnails"
                      >
                        {exporting ? (
                          <><span className="spinner spinner--xs" /> Exporting…</>
                        ) : (
                          `Master Excel`
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sessions Table */}
          <div className="mt-xl animate-fade-in" style={{ animationDelay: "200ms" }}>
            <div className="flex justify-between items-center mb-md">
              <h2>Sessions</h2>
              <button className="btn btn--primary btn--sm" onClick={() => router.push("/")}>
                + New Session
              </button>
            </div>

            {loading && (
              <div className="flex justify-center" style={{ padding: "var(--space-3xl) 0" }}>
                <div className="spinner spinner--lg" />
              </div>
            )}

            {error && <div className="alert alert--error">{error}</div>}

            {!loading && !error && sessions.length === 0 && (
              <div className="card card--flat">
                <p className="text-muted text-center" style={{ padding: "var(--space-3xl) 0" }}>
                  No sessions yet. Create your first session to get started.
                </p>
              </div>
            )}

            {!loading && sessions.length > 0 && (
              <div className="table-container">
                <table id="sessions-table">
                  <thead>
                    <tr>
                      <th>Game</th>
                      <th>Researcher</th>
                      <th>Mode</th>
                      <th>Status</th>
                      <th>Screenshots</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((s) => (
                      <tr key={s._id}>
                        <td style={{ fontWeight: 500, color: "var(--text-primary)" }}>
                          {s.gameName}
                        </td>
                        <td>{s.userName}</td>
                        <td>
                          <span className="text-xs">
                            {s.mode === "live" ? "🖥️ Live" : "📁 Upload"}
                          </span>
                        </td>
                        <td>
                          <span className={statusBadge(s.status)}>{s.status}</span>
                        </td>
                        <td>{s.screenshotCount || 0}</td>
                        <td className="text-xs">{formatDate(s.createdAt)}</td>
                        <td>
                          <div className="flex gap-sm flex-wrap">
                            <button
                              className="btn btn--ghost btn--sm"
                              onClick={() => router.push(`/session/${s._id}`)}
                            >
                              View
                            </button>
                            {canAnalyze(s) && (
                              <button
                                className="btn btn--primary btn--sm"
                                onClick={() => handleAnalyze(s._id, s.status === "analyzed")}
                                disabled={analyzingSessionId !== null}
                                id={`analyze-btn-${s._id}`}
                              >
                                {analyzingSessionId === s._id ? (
                                  <>
                                    <span className="spinner spinner--xs" /> Analyzing…
                                  </>
                                ) : s.status === "analyzed" ? (
                                  "Re-analyze"
                                ) : (
                                  "Analyze"
                                )}
                              </button>
                            )}
                            {canExport(s) && (
                              <div className="flex gap-xs">
                                <button
                                  className="btn btn--ghost btn--sm"
                                  onClick={() => handleSessionExport(s._id, "csv")}
                                  disabled={exporting}
                                  title="Export session as CSV"
                                >
                                  CSV
                                </button>
                                <button
                                  className="btn btn--ghost btn--sm"
                                  onClick={() => handleSessionExport(s._id, "json")}
                                  disabled={exporting}
                                  title="Export session as JSON"
                                >
                                  JSON
                                </button>
                                <button
                                  className="btn btn--ghost btn--sm"
                                  onClick={() => handleSessionExport(s._id, "xlsx")}
                                  disabled={exporting}
                                  title="Export session as Excel with thumbnails"
                                >
                                  Excel
                                </button>
                              </div>
                            )}
                            {s.status === "analyzing" && analyzingSessionId !== s._id && (
                              <span className="text-xs text-muted flex items-center gap-xs">
                                <span className="spinner spinner--xs" /> Analyzing…
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
