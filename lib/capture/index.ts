/**
 * Capture Module — Re-exports
 */

export type { CaptureSource } from "./types";
export { ScreenCaptureSource } from "./screen-capture";
export {
  computePerceptualHash,
  computePerceptualHashFromBlob,
  areHashesSimilar,
} from "./duplicate-detector";
