/**
 * Screen Capture Source — Browser getDisplayMedia API
 *
 * Uses the browser's standard screen-sharing dialog to capture
 * gameplay screenshots at configurable intervals.
 *
 * Flow:
 *   1. initialize() → getDisplayMedia() → user grants permission
 *   2. captureFrame() → draw video to canvas → export as JPEG blob
 *   3. cleanup() → stop all media tracks
 *
 * The stream's "ended" event is monitored so we detect when the
 * user revokes permission via the browser's built-in stop button.
 */

import type { CaptureSource } from "./types";

export class ScreenCaptureSource implements CaptureSource {
  readonly name = "screen-capture";
  private stream: MediaStream | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;

  /** Optional callback when the user stops sharing via browser UI */
  onStreamEnded?: () => void;

  async initialize(): Promise<void> {
    // Request screen-sharing permission — browser shows its native dialog
    try {
      this.stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          // Request high quality for aesthetic analysis
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 1 }, // Low frame rate — we only need snapshots
        },
        audio: false,
      });
    } catch (err) {
      // User denied permission or dialog was cancelled
      const message =
        err instanceof Error ? err.message : "Screen sharing permission denied.";
      throw new Error(`Screen capture initialization failed: ${message}`);
    }

    // Monitor for user stopping share via browser UI
    const track = this.stream.getVideoTracks()[0];
    if (track) {
      track.addEventListener("ended", () => {
        this.stream = null;
        this.onStreamEnded?.();
      });
    }

    // Create hidden video element to receive the stream
    this.videoElement = document.createElement("video");
    this.videoElement.style.position = "fixed";
    this.videoElement.style.top = "-9999px";
    this.videoElement.style.width = "1px";
    this.videoElement.style.height = "1px";
    this.videoElement.style.opacity = "0";
    this.videoElement.srcObject = this.stream;
    this.videoElement.muted = true;
    this.videoElement.playsInline = true;
    
    // Crucial: Append to DOM so browser doesn't throttle it when tab is hidden
    document.body.appendChild(this.videoElement);
    
    await this.videoElement.play();

    // Wait for video dimensions to be available
    if (this.videoElement.videoWidth === 0) {
      await new Promise<void>((resolve) => {
        this.videoElement!.addEventListener("loadedmetadata", () => resolve(), { once: true });
      });
    }

    // Create canvas for frame extraction
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d");
  }

  async captureFrame(): Promise<Blob> {
    if (!this.stream || !this.stream.active) {
      throw new Error("Screen capture is not active. Call initialize() first.");
    }
    if (!this.videoElement || !this.canvas || !this.ctx) {
      throw new Error("Screen capture resources not initialized.");
    }

    // Set canvas to video dimensions
    const { videoWidth, videoHeight } = this.videoElement;
    if (videoWidth === 0 || videoHeight === 0) {
      throw new Error("Video stream has no dimensions yet. Wait for playback.");
    }

    this.canvas.width = videoWidth;
    this.canvas.height = videoHeight;

    // Draw current video frame to canvas
    this.ctx.drawImage(this.videoElement, 0, 0, videoWidth, videoHeight);

    // Export as JPEG blob (good quality, smaller than PNG)
    return new Promise<Blob>((resolve, reject) => {
      this.canvas!.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Failed to capture frame as blob."));
          }
        },
        "image/jpeg",
        0.92 // High quality JPEG
      );
    });
  }

  isActive(): boolean {
    return this.stream !== null && this.stream.active;
  }

  cleanup(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.videoElement) {
      this.videoElement.pause();
      this.videoElement.srcObject = null;
      if (this.videoElement.parentNode) {
        this.videoElement.parentNode.removeChild(this.videoElement);
      }
      this.videoElement = null;
    }
    this.canvas = null;
    this.ctx = null;
  }
}
