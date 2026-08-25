"use client";

/**
 * Session Page — Live Capture / Upload Interface
 *
 * Live Capture mode:
 *   1. User grants screen-sharing permission via browser dialog
 *   2. Screen share stream is initialized but capture does NOT start
 *   3. User clicks START CAPTURING
 *   4. After a 5-second delay, capture engine takes screenshots at the configured interval
 *   5. Each frame is hashed client-side, sent to API, deduplicated server-side
 *   6. Thumbnails appear in the screenshot grid in real time
 *
 * Upload mode:
 *   1. User drags a folder or picks files via browser dialog
 *   2. Files are validated and hashed client-side
 *   3. Each file is sent through the existing screenshot API
 *   4. Session auto-stops on completion
 */

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Nav from "@/components/Nav";
import { ScreenCaptureSource } from "@/lib/capture/screen-capture";
import { computePerceptualHashFromBlob } from "@/lib/capture/duplicate-detector";
import UploadZone, { type UploadSummary, type UploadedScreenshot } from "@/components/UploadZone";
import ResearchSheetModal from "@/components/ResearchSheetModal";

/** Default capture interval (ms) — overridden by env via API */
const DEFAULT_CAPTURE_INTERVAL = 5000;

/** Delay before first screenshot after clicking START CAPTURING */
const CAPTURE_START_DELAY = 5000;

interface SessionData {
  _id: string;
  userName: string;
  gameName: string;
  mode: "live" | "upload";
  status: "active" | "stopped" | "analyzing" | "analyzed";
  startedAt: string;
  stoppedAt: string | null;
  screenshotCount: number;
  duplicatesRemoved: number;
}

interface ScreenshotData {
  _id: string;
  imageUrl: string;
  captureIndex: number;
  capturedAt: string;
  isDuplicate: boolean;
  perceptualHash: string;
}

export default function SessionPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.id as string;

  // Session state
  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Capture state
  const [captureStatus, setCaptureStatus] = useState<
    "idle" | "requesting" | "ready" | "capturing" | "denied" | "stopped"
  >("idle");
  const [screenshots, setScreenshots] = useState<any[]>([]);
  const [selectedScreenshot, setSelectedScreenshot] = useState<any>(null);
  const [captureCount, setCaptureCount] = useState(0);
  const [dupeCount, setDupeCount] = useState(0);
  const [lastCaptureTime, setLastCaptureTime] = useState<string | null>(null);

  // Refs for capture engine
  const captureSourceRef = useRef<ScreenCaptureSource | null>(null);
  const captureIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const delayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const captureIndexRef = useRef(0);
  const isMountedRef = useRef(true);
  const isStoppedRef = useRef(false);

  // ─── Fetch session data ──────────────────────────────────────
  const fetchSession = useCallback(async () => {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      if (!res.ok) {
        setError("Session not found.");
        return;
      }
      const data = await res.json();
      setSession(data);
    } catch {
      setError("Failed to load session.");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  // ─── Fetch existing screenshots ──────────────────────────────
  const fetchScreenshots = useCallback(async () => {
    try {
      const res = await fetch(`/api/screenshots?sessionId=${sessionId}`);
      if (res.ok) {
        const data = await res.json();
        setScreenshots(data);
        setCaptureCount(data.length);
        captureIndexRef.current = data.length;
      }
    } catch {
      // Non-critical — screenshots will appear on next capture
    }
  }, [sessionId]);

  useEffect(() => {
    isMountedRef.current = true;
    isStoppedRef.current = false;
    fetchSession();
    fetchScreenshots();
    return () => {
      isMountedRef.current = false;
    };
  }, [fetchSession, fetchScreenshots]);

  // ─── Elapsed time timer ──────────────────────────────────────
  useEffect(() => {
    if (!session || session.status !== "active") return;
    const startTime = new Date(session.startedAt).getTime();

    function tick() {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    }

    tick();
    timerRef.current = setInterval(tick, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [session]);

  // ─── Capture a single frame ──────────────────────────────────
  const captureOneFrame = useCallback(async () => {
    // Guard against capturing after stop
    if (isStoppedRef.current) return;

    const source = captureSourceRef.current;
    if (!source || !source.isActive() || !isMountedRef.current) return;

    try {
      console.log(`[GAPAS] Starting capture for frame index ${captureIndexRef.current}...`);
      
      // 1. Capture frame
      const blob = await source.captureFrame();
      console.log(`[GAPAS] Frame captured! Size: ${blob.size} bytes`);

      // Check again after async operation
      if (isStoppedRef.current || !isMountedRef.current) return;

      // 2. Compute perceptual hash on client
      const hash = await computePerceptualHashFromBlob(blob);
      console.log(`[GAPAS] Hash computed: ${hash}`);

      // 3. Convert blob to base64
      console.log(`[GAPAS] Base64 conversion started...`);
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            resolve(reader.result.split(',')[1]);
          } else {
            reject(new Error("Failed to read blob as data URL"));
          }
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      console.log(`[GAPAS] Base64 conversion completed.`);

      // Check again after async operation
      if (isStoppedRef.current || !isMountedRef.current) return;

      const currentIndex = captureIndexRef.current;
      captureIndexRef.current++;

      // 4. Send to API
      console.log(`[GAPAS] Upload started for frame index ${currentIndex}...`);
      const res = await fetch("/api/screenshots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          imageData: base64,
          mimeType: "image/jpeg",
          captureIndex: currentIndex,
          hash,
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        console.error(`[GAPAS] Screenshot upload failed for frame index ${currentIndex}:`, errorText);
        return;
      }

      const result = await res.json();
      console.log(`[GAPAS] Upload completed.`, result.message);
      if (result.screenshot && result.screenshot._id) {
        console.log(`[GAPAS] MongoDB document created: ${result.screenshot._id}`);
      }

      if (!isMountedRef.current || isStoppedRef.current) return;

      if (result.isDuplicate) {
        setDupeCount((prev) => prev + 1);
        console.log(`[GAPAS] Duplicate detected! Skipped.`);
      } else {
        // Add to screenshots grid
        setScreenshots((prev) => [...prev, result.screenshot]);
        setCaptureCount((prev) => prev + 1);
        console.log(`[GAPAS] Screenshot added to grid.`);
      }

      setLastCaptureTime(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("[GAPAS] Capture frame error:", err);
    }
  }, [sessionId]);

  // ─── Initialize screen share (Phase 1) ──────────────────────
  const initializeScreenShare = useCallback(async () => {
    setCaptureStatus("requesting");
    setError(null);

    const source = new ScreenCaptureSource();

    // Listen for user stopping share via browser UI
    source.onStreamEnded = () => {
      if (isMountedRef.current) {
        isStoppedRef.current = true;
        setCaptureStatus("stopped");
        if (captureIntervalRef.current) {
          clearInterval(captureIntervalRef.current);
          captureIntervalRef.current = null;
        }
        if (delayTimeoutRef.current) {
          clearTimeout(delayTimeoutRef.current);
          delayTimeoutRef.current = null;
        }
      }
    };

    try {
      await source.initialize();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Permission denied.";
      setCaptureStatus("denied");
      setError(msg);
      return;
    }

    captureSourceRef.current = source;
    // Screen share is ready — do NOT start capturing yet
    setCaptureStatus("ready");
  }, []);

  // ─── Start capturing (Phase 2) ──────────────────────────────
  const handleStartCapturing = useCallback(() => {
    if (!captureSourceRef.current || !captureSourceRef.current.isActive()) {
      setError("Screen share is no longer active. Please restart.");
      setCaptureStatus("stopped");
      return;
    }

    isStoppedRef.current = false;
    setCaptureStatus("capturing");

    // 5-second delay before first screenshot
    delayTimeoutRef.current = setTimeout(() => {
      delayTimeoutRef.current = null;

      // Guard: check if stopped during the delay
      if (isStoppedRef.current || !isMountedRef.current) return;

      // Capture first frame
      captureOneFrame();

      // Start interval capture
      captureIntervalRef.current = setInterval(() => {
        if (isStoppedRef.current) {
          // Extra safety: clear interval if somehow stopped
          if (captureIntervalRef.current) {
            clearInterval(captureIntervalRef.current);
            captureIntervalRef.current = null;
          }
          return;
        }
        captureOneFrame();
      }, DEFAULT_CAPTURE_INTERVAL);
    }, CAPTURE_START_DELAY);
  }, [captureOneFrame]);

  // ─── Auto-start screen share for live sessions ───────────────
  useEffect(() => {
    if (
      session &&
      session.mode === "live" &&
      session.status === "active" &&
      captureStatus === "idle"
    ) {
      initializeScreenShare();
    }
  }, [session, captureStatus, initializeScreenShare]);

  // ─── Stop session ────────────────────────────────────────────
  async function handleStop() {
    if (!session) return;

    // Immediately prevent any further captures
    isStoppedRef.current = true;

    // Stop capture engine — clear delay timeout first
    if (delayTimeoutRef.current) {
      clearTimeout(delayTimeoutRef.current);
      delayTimeoutRef.current = null;
    }
    if (captureIntervalRef.current) {
      clearInterval(captureIntervalRef.current);
      captureIntervalRef.current = null;
    }
    if (captureSourceRef.current) {
      captureSourceRef.current.cleanup();
      captureSourceRef.current = null;
    }
    setCaptureStatus("stopped");

    // Update session status on server
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "stopped", stoppedAt: new Date().toISOString() }),
      });
      if (res.ok) {
        const updated = await res.json();
        setSession(updated);
        if (timerRef.current) clearInterval(timerRef.current);
      }
    } catch {
      setError("Failed to stop session.");
    }
  }

  // ─── Cleanup on unmount ──────────────────────────────────────
  useEffect(() => {
    return () => {
      isStoppedRef.current = true;
      if (delayTimeoutRef.current) clearTimeout(delayTimeoutRef.current);
      if (captureIntervalRef.current) clearInterval(captureIntervalRef.current);
      if (captureSourceRef.current) captureSourceRef.current.cleanup();
    };
  }, []);

  // ─── Upload mode handlers ────────────────────────────────────
  const handleUploadComplete = useCallback(async (uploadSummary: UploadSummary) => {
    setCaptureCount(uploadSummary.uploaded);
    setDupeCount(uploadSummary.duplicates);

    // Auto-stop session after upload completes
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "stopped",
          stoppedAt: new Date().toISOString(),
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setSession(updated);
        if (timerRef.current) clearInterval(timerRef.current);
      }
    } catch {
      // Non-critical — session can be stopped manually
    }
  }, [sessionId]);

  const handleUploadScreenshot = useCallback((ss: UploadedScreenshot) => {
    setScreenshots((prev) => [...prev, {
      _id: ss._id,
      imageUrl: ss.imageUrl,
      captureIndex: ss.captureIndex,
      capturedAt: ss.capturedAt,
      isDuplicate: ss.isDuplicate,
      perceptualHash: "",
    }]);
  }, []);

  // ─── Helpers ─────────────────────────────────────────────────
  function formatTime(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
  }

  function statusBadge(status: string) {
    return `badge badge--${status}`;
  }

  function getCaptureStatusUI() {
    switch (captureStatus) {
      case "requesting":
        return (
          <div className="capture-status">
            <div className="spinner" />
            <span className="capture-status__text">
              Requesting screen-sharing permission…
            </span>
          </div>
        );
      case "ready":
        return (
          <div className="capture-status">
            <span className="capture-status__text" style={{ color: "var(--color-success)" }}>
              ✓ Ready to capture — screen share active
            </span>
            <button
              className="btn btn--success btn--lg mt-md"
              id="start-capturing-btn"
              onClick={handleStartCapturing}
            >
              ▶ START CAPTURING
            </button>
          </div>
        );
      case "capturing":
        return (
          <div className="capture-status">
            <div className="capture-status__indicator animate-pulse" />
            <span className="capture-status__text">
              Capturing every {DEFAULT_CAPTURE_INTERVAL / 1000}s
              {lastCaptureTime && ` · Last: ${lastCaptureTime}`}
              {dupeCount > 0 && ` · ${dupeCount} duplicates skipped`}
            </span>
          </div>
        );
      case "denied":
        return (
          <div className="capture-status">
            <span className="capture-status__text text-error">
              Screen sharing was denied or cancelled.
            </span>
            <button
              className="btn btn--primary btn--sm mt-sm"
              onClick={() => {
                setCaptureStatus("idle");
                setError(null);
              }}
            >
              Try Again
            </button>
          </div>
        );
      case "stopped":
        return (
          <div className="capture-status">
            <span className="capture-status__text text-muted">
              Screen sharing ended.
            </span>
            {session?.status === "active" && (
              <button
                className="btn btn--primary btn--sm mt-sm"
                onClick={() => {
                  setCaptureStatus("idle");
                }}
              >
                Resume Capture
              </button>
            )}
          </div>
        );
      default:
        return null;
    }
  }

  // ─── Loading state ───────────────────────────────────────────
  if (loading) {
    return (
      <div className="page">
        <Nav />
        <main className="page__content">
          <div className="container flex justify-center items-center" style={{ minHeight: "50vh" }}>
            <div className="spinner spinner--lg" />
          </div>
        </main>
      </div>
    );
  }

  // ─── Error state ─────────────────────────────────────────────
  if (!session) {
    return (
      <div className="page">
        <Nav />
        <main className="page__content">
          <div className="container container--sm">
            <div className="alert alert--error">{error || "Session not found."}</div>
            <button className="btn btn--secondary mt-lg" onClick={() => router.push("/")}>
              ← Back to Home
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ─── Render ──────────────────────────────────────────────────
  return (
    <div className="page">
      {selectedScreenshot && (
        <ResearchSheetModal 
          screenshot={selectedScreenshot} 
          onClose={() => setSelectedScreenshot(null)} 
        />
      )}
      <Nav />

      <main className="page__content">
        <div className="container">
          {/* Session Header */}
          <div className="session-header animate-fade-in">
            <div className="session-header__info">
              <div className="flex items-center gap-md">
                <h1 className="session-header__game">{session.gameName}</h1>
                <span className={statusBadge(session.status)}>{session.status}</span>
              </div>
              <p className="session-header__meta">
                {session.userName} · {session.mode === "live" ? "Live Capture" : "Folder Upload"} ·{" "}
                {captureCount} screenshots
                {dupeCount > 0 && ` · ${dupeCount} duplicates removed`}
              </p>
            </div>

            <div className="session-header__controls">
              {session.status === "active" && (
                <>
                  <div className="timer" id="session-timer">
                    {formatTime(elapsed)}
                  </div>
                  {captureStatus === "capturing" && (
                    <button
                      className="btn btn--danger"
                      id="stop-session-btn"
                      onClick={handleStop}
                    >
                      ⏹ Stop Session
                    </button>
                  )}
                </>
              )}
              {session.status === "stopped" && (
                <button
                  className="btn btn--primary"
                  onClick={() => router.push("/researcher")}
                >
                  Go to Dashboard →
                </button>
              )}
            </div>
          </div>

          {/* Error display */}
          {error && session.status === "active" && (
            <div className="alert alert--error mb-lg animate-fade-in">{error}</div>
          )}

          {/* Capture Area */}
          <div className="session-capture animate-fade-in" style={{ animationDelay: "100ms" }}>
            {session.mode === "live" && session.status === "active" && (
              <div className="card" id="capture-area">
                {getCaptureStatusUI()}
              </div>
            )}

            {session.mode === "upload" && session.status === "active" && (
              <div className="card" id="upload-area">
                <UploadZone
                  sessionId={sessionId}
                  onComplete={handleUploadComplete}
                  onScreenshotUploaded={handleUploadScreenshot}
                />
              </div>
            )}

            {session.status === "stopped" && (
              <div className="card" id="stopped-info">
                <div className="alert alert--info">
                  Session stopped. {captureCount} screenshots captured.
                  {dupeCount > 0 && ` ${dupeCount} duplicates were removed.`}
                  {" "}Go to the Researcher Dashboard to analyze or export.
                </div>
              </div>
            )}
          </div>

          {/* Screenshot Grid */}
          <div className="mt-xl animate-fade-in" style={{ animationDelay: "200ms" }}>
            <h2 className="mb-md">
              Screenshots
              {screenshots.length > 0 && (
                <span className="text-sm text-muted" style={{ fontWeight: 400, marginLeft: "var(--space-sm)" }}>
                  ({screenshots.length})
                </span>
              )}
            </h2>
            {screenshots.length === 0 ? (
              <div className="card card--flat">
                <p className="text-muted text-center" style={{ padding: "var(--space-3xl) 0" }}>
                  No screenshots captured yet.
                  {session.status === "active" && captureStatus === "capturing" && (
                    " Screenshots will appear here as they are captured."
                  )}
                  {session.status === "active" && captureStatus === "ready" && (
                    " Click START CAPTURING to begin."
                  )}
                  {session.status === "active" && captureStatus === "denied" && (
                    " Grant screen-sharing permission to start capturing."
                  )}
                </p>
              </div>
            ) : (
              <div className="screenshot-grid" id="screenshot-grid">
                {screenshots.map((ss) => (
                  <div 
                    key={ss._id} 
                    className="screenshot-card cursor-pointer hover:ring-2 hover:ring-primary transition-all"
                    onClick={() => setSelectedScreenshot(ss)}
                  >
                    {ss.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ss.imageUrl}
                        alt={`Screenshot ${ss.captureIndex + 1}`}
                        className="screenshot-card__image"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        className="screenshot-card__image flex justify-center items-center"
                        style={{ background: "var(--bg-input)" }}
                      >
                        <span className="text-muted text-xs">No image</span>
                      </div>
                    )}
                    <div className="screenshot-card__info">
                      #{ss.captureIndex + 1} · {new Date(ss.capturedAt).toLocaleTimeString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
