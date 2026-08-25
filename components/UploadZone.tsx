"use client";

/**
 * UploadZone — Folder Upload Component
 *
 * Allows researchers to upload an entire folder of screenshots.
 * Each file is validated, hashed, and sent through the existing
 * screenshot pipeline (POST /api/screenshots) with duplicate detection.
 *
 * Features:
 *   - Drag-and-drop or folder picker (webkitdirectory)
 *   - Client-side file validation (type, size)
 *   - Client-side perceptual hash before upload
 *   - Sequential upload with progress bar
 *   - Continue on individual failures
 *   - Completion summary with totals
 */

import { useState, useRef, useCallback, type DragEvent, type ChangeEvent } from "react";
import { computePerceptualHashFromBlob } from "@/lib/capture/duplicate-detector";
import { validateImageFile } from "@/lib/utils/validation";

interface UploadZoneProps {
  sessionId: string;
  disabled?: boolean;
  onComplete?: (summary: UploadSummary) => void;
  onScreenshotUploaded?: (screenshot: UploadedScreenshot) => void;
}

export interface UploadSummary {
  total: number;
  uploaded: number;
  duplicates: number;
  failed: number;
  failedFiles: string[];
}

export interface UploadedScreenshot {
  _id: string;
  imageUrl: string;
  captureIndex: number;
  capturedAt: string;
  isDuplicate: boolean;
}

type UploadPhase = "idle" | "validating" | "uploading" | "complete";

export default function UploadZone({
  sessionId,
  disabled = false,
  onComplete,
  onScreenshotUploaded,
}: UploadZoneProps) {
  const [phase, setPhase] = useState<UploadPhase>("idle");
  const [dragActive, setDragActive] = useState(false);
  const [validFiles, setValidFiles] = useState<File[]>([]);
  const [invalidFiles, setInvalidFiles] = useState<{ name: string; reason: string }[]>([]);

  // Progress tracking
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [summary, setSummary] = useState<UploadSummary>({
    total: 0,
    uploaded: 0,
    duplicates: 0,
    failed: 0,
    failedFiles: [],
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef(false);

  // ─── File Validation ─────────────────────────────────────────
  const processFileList = useCallback((files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const valid: File[] = [];
    const invalid: { name: string; reason: string }[] = [];

    for (const file of fileArray) {
      // Skip hidden files and directories
      if (file.name.startsWith(".") || file.size === 0) continue;

      const error = validateImageFile(file);
      if (error) {
        invalid.push({ name: file.name, reason: error });
      } else {
        valid.push(file);
      }
    }

    // Sort by name for consistent ordering
    valid.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

    setValidFiles(valid);
    setInvalidFiles(invalid);
    setPhase("validating");
  }, []);

  // ─── Drag-and-Drop Handlers ──────────────────────────────────
  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && phase === "idle") setDragActive(true);
  }

  function handleDragLeave(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (disabled || phase !== "idle") return;

    const items = e.dataTransfer.items;
    const files: File[] = [];

    // Collect all files from dropped items
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === "file") {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
    } else if (e.dataTransfer.files) {
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        files.push(e.dataTransfer.files[i]);
      }
    }

    if (files.length > 0) {
      processFileList(files);
    }
  }

  function handleFileInput(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      processFileList(e.target.files);
    }
  }

  // ─── Upload Pipeline ─────────────────────────────────────────
  async function startUpload() {
    if (validFiles.length === 0) return;

    setPhase("uploading");
    abortRef.current = false;

    const total = validFiles.length;
    setProgress({ current: 0, total });

    const result: UploadSummary = {
      total,
      uploaded: 0,
      duplicates: 0,
      failed: 0,
      failedFiles: [],
    };

    for (let i = 0; i < validFiles.length; i++) {
      if (abortRef.current) break;

      const file = validFiles[i];
      setProgress({ current: i + 1, total });

      try {
        // 1. Read file as blob for hashing
        const blob = new Blob([await file.arrayBuffer()], { type: file.type });

        // 2. Compute perceptual hash on client
        const hash = await computePerceptualHashFromBlob(blob);

        // 3. Convert to base64
        const arrayBuffer = await file.arrayBuffer();
        const base64 = btoa(
          new Uint8Array(arrayBuffer).reduce(
            (data, byte) => data + String.fromCharCode(byte),
            ""
          )
        );

        // 4. Send to existing screenshot API
        const res = await fetch("/api/screenshots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            imageData: base64,
            mimeType: file.type || "image/jpeg",
            captureIndex: i,
            hash,
          }),
        });

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ error: "Upload failed" }));
          console.error(`[GAPAS] Upload failed for ${file.name}:`, errorData.error);
          result.failed++;
          result.failedFiles.push(file.name);
          continue;
        }

        const data = await res.json();

        if (data.isDuplicate) {
          result.duplicates++;
        } else {
          result.uploaded++;
          // Notify parent of successful upload
          onScreenshotUploaded?.({
            _id: data.screenshot._id,
            imageUrl: data.screenshot.imageUrl,
            captureIndex: data.screenshot.captureIndex,
            capturedAt: data.screenshot.capturedAt,
            isDuplicate: false,
          });
        }
      } catch (err) {
        console.error(`[GAPAS] Upload error for ${file.name}:`, err);
        result.failed++;
        result.failedFiles.push(file.name);
      }
    }

    setSummary(result);
    setPhase("complete");
    onComplete?.(result);
  }

  // ─── Cancel ──────────────────────────────────────────────────
  function cancelUpload() {
    abortRef.current = true;
  }

  // ─── Reset ───────────────────────────────────────────────────
  function reset() {
    setPhase("idle");
    setValidFiles([]);
    setInvalidFiles([]);
    setProgress({ current: 0, total: 0 });
    setSummary({ total: 0, uploaded: 0, duplicates: 0, failed: 0, failedFiles: [] });
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  // ─── Render: Idle — Drop Zone ────────────────────────────────
  if (phase === "idle") {
    return (
      <div
        className={`upload-zone ${dragActive ? "upload-zone--active" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
        id="upload-drop-zone"
      >
        <div className="upload-zone__icon">📁</div>
        <div className="upload-zone__text">
          Drag and drop a folder of screenshots, or click to browse
        </div>
        <div className="upload-zone__hint">
          Accepts PNG, JPEG, and WebP images up to 10MB each
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          // @ts-expect-error — webkitdirectory is a non-standard attribute for folder selection
          webkitdirectory=""
          style={{ display: "none" }}
          onChange={handleFileInput}
          disabled={disabled}
          id="upload-file-input"
        />
      </div>
    );
  }

  // ─── Render: Validating — File Preview ───────────────────────
  if (phase === "validating") {
    return (
      <div className="upload-preview" id="upload-preview">
        <h3 className="mb-md">Files Ready for Upload</h3>

        <div className="upload-stats">
          <div className="upload-stat">
            <span className="upload-stat__value text-success">{validFiles.length}</span>
            <span className="upload-stat__label">Valid Images</span>
          </div>
          {invalidFiles.length > 0 && (
            <div className="upload-stat">
              <span className="upload-stat__value text-error">{invalidFiles.length}</span>
              <span className="upload-stat__label">Skipped</span>
            </div>
          )}
        </div>

        {invalidFiles.length > 0 && (
          <details className="upload-skipped mt-md">
            <summary className="text-sm text-muted" style={{ cursor: "pointer" }}>
              {invalidFiles.length} file{invalidFiles.length > 1 ? "s" : ""} will be skipped
            </summary>
            <ul className="upload-skipped__list mt-sm">
              {invalidFiles.slice(0, 20).map((f, i) => (
                <li key={i} className="text-xs text-muted">
                  <span style={{ color: "var(--text-secondary)" }}>{f.name}</span> — {f.reason}
                </li>
              ))}
              {invalidFiles.length > 20 && (
                <li className="text-xs text-muted">
                  … and {invalidFiles.length - 20} more
                </li>
              )}
            </ul>
          </details>
        )}

        <div className="flex gap-md mt-lg">
          <button
            className="btn btn--primary"
            onClick={startUpload}
            disabled={validFiles.length === 0}
            id="start-upload-btn"
          >
            Upload {validFiles.length} Image{validFiles.length !== 1 ? "s" : ""}
          </button>
          <button className="btn btn--secondary" onClick={reset}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  // ─── Render: Uploading — Progress ────────────────────────────
  if (phase === "uploading") {
    const pct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

    return (
      <div className="upload-progress" id="upload-progress">
        <h3 className="mb-md">Uploading Screenshots</h3>

        <div className="progress mb-sm">
          <div className="progress__fill" style={{ width: `${pct}%` }} />
        </div>

        <div className="flex justify-between items-center">
          <span className="text-sm text-secondary">
            {progress.current} of {progress.total} ({pct}%)
          </span>
          <button
            className="btn btn--secondary btn--sm"
            onClick={cancelUpload}
          >
            Cancel
          </button>
        </div>

        <p className="text-xs text-muted mt-md">
          Each screenshot is being deduplicated and uploaded through the storage pipeline.
          Failed uploads will be skipped and reported.
        </p>
      </div>
    );
  }

  // ─── Render: Complete — Summary ──────────────────────────────
  return (
    <div className="upload-summary" id="upload-summary">
      <h3 className="mb-lg">Upload Complete</h3>

      <div className="upload-stats">
        <div className="upload-stat">
          <span className="upload-stat__value">{summary.total}</span>
          <span className="upload-stat__label">Total Images</span>
        </div>
        <div className="upload-stat">
          <span className="upload-stat__value text-success">{summary.uploaded}</span>
          <span className="upload-stat__label">Uploaded</span>
        </div>
        <div className="upload-stat">
          <span className="upload-stat__value text-accent">{summary.duplicates}</span>
          <span className="upload-stat__label">Duplicates Skipped</span>
        </div>
        <div className="upload-stat">
          <span className="upload-stat__value text-error">{summary.failed}</span>
          <span className="upload-stat__label">Failed</span>
        </div>
      </div>

      {summary.failedFiles.length > 0 && (
        <details className="upload-skipped mt-md">
          <summary className="text-sm text-error" style={{ cursor: "pointer" }}>
            {summary.failedFiles.length} file{summary.failedFiles.length > 1 ? "s" : ""} failed to upload
          </summary>
          <ul className="upload-skipped__list mt-sm">
            {summary.failedFiles.map((name, i) => (
              <li key={i} className="text-xs text-muted">{name}</li>
            ))}
          </ul>
        </details>
      )}

      {summary.uploaded > 0 && (
        <div className="alert alert--success mt-lg">
          {summary.uploaded} screenshot{summary.uploaded !== 1 ? "s" : ""} uploaded successfully.
          This session is now ready for VLM analysis.
        </div>
      )}

      <button className="btn btn--secondary mt-md" onClick={reset} id="upload-again-btn">
        Upload More Files
      </button>
    </div>
  );
}
