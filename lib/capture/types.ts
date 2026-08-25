/**
 * Capture Source Interface
 *
 * Abstracts the screenshot capture mechanism so different
 * implementations can be swapped without changing the session page.
 *
 * Implementations:
 *   - ScreenCaptureSource (Browser getDisplayMedia API) — default
 *   - Future: OBS, desktop app, etc.
 */

export interface CaptureSource {
  /** Implementation name for logging */
  readonly name: string;

  /**
   * Initialize the capture source.
   * For browser capture, this requests screen-sharing permission.
   *
   * @throws Error if permission is denied or initialization fails
   */
  initialize(): Promise<void>;

  /**
   * Capture a single frame from the source.
   *
   * @returns Image data as a Blob (PNG or JPEG)
   */
  captureFrame(): Promise<Blob>;

  /**
   * Check if the capture source is currently active.
   */
  isActive(): boolean;

  /**
   * Release all resources (stop media streams, etc.).
   * Must be called when the session ends.
   */
  cleanup(): void;
}
