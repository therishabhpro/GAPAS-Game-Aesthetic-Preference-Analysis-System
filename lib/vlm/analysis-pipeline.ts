/**
 * VLM Analysis Pipeline
 *
 * Processes screenshots through a VLM provider, validates responses
 * against the centralized schema, and stores results in MongoDB.
 *
 * Features:
 *   - Sequential processing (batch-ready architecture)
 *   - Schema-driven validation
 *   - Retry mechanism for transient failures
 *   - Continue on individual failures
 *   - Progress callbacks for UI integration
 *   - Raw response storage for reproducibility
 */

import { Screenshot } from "@/lib/db/models/screenshot";
import { Session } from "@/lib/db/models/session";
import { Trait } from "@/lib/db/models/trait";
import { connectDB } from "@/lib/db/connection";
import { getVLMProvider } from "./index";
import { getSystemPrompt, getAnalysisPrompt, PROMPT_VERSION } from "./prompt-builder";
import { validateVLMResponse } from "@/lib/validation/schema-validator";
import { datasetFields } from "@/lib/validation/field-validators";
import { DATASET_SCHEMA } from "@/lib/schema/dataset-schema";

// ─── Configuration ─────────────────────────────────────────────

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 2000;

// ─── Types ─────────────────────────────────────────────────────

export interface AnalysisProgress {
  total: number;
  completed: number;
  succeeded: number;
  failed: number;
  currentScreenshotId: string | null;
}

export interface AnalysisResult {
  total: number;
  succeeded: number;
  failed: number;
  errors: Array<{ screenshotId: string; error: string }>;
}

export interface ProgressCallback {
  (progress: AnalysisProgress): void;
}

// ─── Pipeline ──────────────────────────────────────────────────

/**
 * Analyze all unanalyzed screenshots in a session.
 *
 * @param sessionId - The session to analyze
 * @param options.reanalyze - If true, re-analyze already-analyzed screenshots
 * @param options.onProgress - Optional progress callback
 * @returns Analysis result summary
 */
export async function analyzeSession(
  sessionId: string,
  options: {
    reanalyze?: boolean;
    onProgress?: ProgressCallback;
  } = {}
): Promise<AnalysisResult> {
  await connectDB();

  const { reanalyze = false, onProgress } = options;

  // Verify session exists
  const session = await Session.findById(sessionId);
  if (!session) {
    throw new Error("Session not found.");
  }

  // Update session status
  await Session.findByIdAndUpdate(sessionId, { status: "analyzing" });

  // Get screenshots to analyze
  const filter: Record<string, unknown> = {
    sessionId,
    isDuplicate: false,
  };
  if (!reanalyze) {
    filter.vlmAnalysis = null;
  }

  const screenshots = await Screenshot.find(filter)
    .sort({ captureIndex: 1 })
    .lean();

  const result: AnalysisResult = {
    total: screenshots.length,
    succeeded: 0,
    failed: 0,
    errors: [],
  };

  if (screenshots.length === 0) {
    await Session.findByIdAndUpdate(sessionId, { status: "analyzed" });
    return result;
  }

  // Get provider and prompts
  const provider = getVLMProvider();
  const systemPrompt = getSystemPrompt();
  const analysisPrompt = getAnalysisPrompt();
  const fullPrompt = `${systemPrompt}\n\n${analysisPrompt}`;

  // Process each screenshot sequentially
  for (let i = 0; i < screenshots.length; i++) {
    const screenshot = screenshots[i];
    const screenshotId = String(screenshot._id);

    // Report progress
    onProgress?.({
      total: screenshots.length,
      completed: i,
      succeeded: result.succeeded,
      failed: result.failed,
      currentScreenshotId: screenshotId,
    });

    // Skip screenshots without an image URL
    if (!screenshot.imageUrl) {
      result.failed++;
      result.errors.push({
        screenshotId,
        error: "Screenshot has no image URL.",
      });
      continue;
    }

    // Analyze with retry
    let lastError = "";
    let analysisSucceeded = false;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      if (attempt > 0) {
        // Exponential backoff
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * attempt));
      }

      try {
        const vlmResult = await provider.analyze(screenshot.imageUrl, fullPrompt);

        if (!vlmResult.success) {
          lastError = vlmResult.error || "VLM analysis returned failure.";
          continue; // Retry
        }

        // Validate response against schema
        const validation = validateVLMResponse(
          vlmResult.data as Record<string, unknown>,
          datasetFields
        );

        // Store result regardless of validation (raw response is valuable)
        // Build the vlmAnalysis sub-doc with explicit field mapping to guarantee 100% schema alignment
        const rawVlmData = vlmResult.data as Record<string, unknown>;
        const normalizedVlmData: Record<string, string | number | null> = {};
        for (const field of DATASET_SCHEMA) {
          const raw = rawVlmData[field.name];
          if (field.type === "number") {
            const num = typeof raw === "number" ? raw : parseFloat(String(raw));
            normalizedVlmData[field.name] = !isNaN(num) ? num : null;
          } else {
            normalizedVlmData[field.name] = typeof raw === "string" && raw !== ""
              ? raw
              : null;
          }
        }

        const updateResult = await Screenshot.findByIdAndUpdate(
          screenshotId,
          {
            $set: {
              vlmAnalysis: normalizedVlmData,
              vlmMetadata: {
                provider: provider.name,
                promptVersion: PROMPT_VERSION,
                analyzedAt: new Date(),
                rawResponse: vlmResult.rawResponse,
                validation: {
                  isValid: validation.isValid,
                  errors: validation.errors,
                  warnings: validation.warnings,
                },
                tokenUsage: vlmResult.tokenUsage || undefined,
              },
            },
          },
          { new: true }
        );

        if (!updateResult?.vlmAnalysis) {
          console.warn(
            `[GAPAS] Warning: vlmAnalysis may not have persisted for ${screenshotId}. ` +
            `Attempting raw update...`
          );
          // Fallback: use native MongoDB updateOne to bypass Mongoose schema
          await Screenshot.collection.updateOne(
            { _id: updateResult?._id || screenshotId },
            {
              $set: {
                vlmAnalysis: normalizedVlmData,
                "vlmMetadata.provider": provider.name,
                "vlmMetadata.promptVersion": PROMPT_VERSION,
                "vlmMetadata.analyzedAt": new Date(),
                "vlmMetadata.rawResponse": vlmResult.rawResponse,
                "vlmMetadata.validation": {
                  isValid: validation.isValid,
                  errors: validation.errors,
                  warnings: validation.warnings,
                },
              },
            }
          );
        }

        // Generate flat Trait document for primary research dataset
        const isMock = provider.name === "mock-analysis-service";
        const finalSs = updateResult || screenshot;
        await Trait.findOneAndUpdate(
          { screenshot_id: screenshotId },
          {
            $set: {
              participant_name: finalSs.userName || "",
              game_name: finalSs.gameName || "",
              session_id: finalSs.sessionId ? finalSs.sessionId.toString() : "",
              screenshot_number: finalSs.captureIndex ?? 0,
              timestamp: finalSs.capturedAt || new Date(),
              image_url: finalSs.imageUrl || "",
              thumbnail: `=IMAGE("${finalSs.imageUrl || ""}")`,
              cloudinary_public_id: finalSs.storageId || "",
              processing_status: "analyzed",
              mock_analysis: isMock,
              analysis_version: isMock ? "mock-v1" : PROMPT_VERSION,
              ...normalizedVlmData,
            }
          },
          { upsert: true, new: true }
        );

        result.succeeded++;
        analysisSucceeded = true;
        break; // Success — no more retries
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Unknown analysis error.";
      }
    }

    if (!analysisSucceeded) {
      result.failed++;
      result.errors.push({ screenshotId, error: lastError });
    }

    // Rate limiting: Gemini free tier allows 15 RPM (1 request every 4 seconds)
    // Add a small delay between requests to avoid 429 Resource Exhausted
    if (provider.name === "gemini" && i < screenshots.length - 1) {
      await new Promise(r => setTimeout(r, 4000));
    }
  }

  // Update session status
  await Session.findByIdAndUpdate(sessionId, { status: "analyzed" });

  // Final progress report
  onProgress?.({
    total: screenshots.length,
    completed: screenshots.length,
    succeeded: result.succeeded,
    failed: result.failed,
    currentScreenshotId: null,
  });

  return result;
}
