/**
 * Analysis API — Trigger and Query Session Analysis
 *
 * POST /api/analysis  — Start VLM analysis for a session
 * GET  /api/analysis  — Get analysis status/results for a session
 */

import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/connection";
import { Screenshot } from "@/lib/db/models/screenshot";
import { Session } from "@/lib/db/models/session";
import { analyzeSession } from "@/lib/vlm/analysis-pipeline";
import { badRequest, notFound, serverError } from "@/lib/utils/errors";

/**
 * POST /api/analysis
 *
 * Body: { sessionId, reanalyze? }
 * Returns: Analysis result summary
 *
 * Note: This is a synchronous endpoint — it processes all screenshots
 * before returning. For large sessions, consider using SSE or polling.
 */
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();
    const { sessionId, reanalyze = false } = body;

    if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
      return badRequest("Valid sessionId is required.");
    }

    // Verify session exists and is in a valid state
    const session = await Session.findById(sessionId);
    if (!session) {
      return notFound("Session not found.");
    }

    if (session.status === "active") {
      return badRequest("Cannot analyze an active session. Stop it first.");
    }

    if (session.status === "analyzing") {
      return badRequest("Session is already being analyzed.");
    }

    // Run analysis pipeline
    const result = await analyzeSession(sessionId, { reanalyze });

    return NextResponse.json({
      ...result,
      message: `Analysis complete: ${result.succeeded} succeeded, ${result.failed} failed out of ${result.total} screenshots.`,
    });
  } catch (error) {
    return serverError(error, "POST /api/analysis");
  }
}

/**
 * GET /api/analysis
 *
 * Query params:
 *   sessionId — Required. Get analysis status for this session
 *
 * Returns: Analysis status with counts
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");

    if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
      return badRequest("Valid sessionId query parameter is required.");
    }

    const session = await Session.findById(sessionId).lean();
    if (!session) {
      return notFound("Session not found.");
    }

    // Count analysis statistics
    const totalScreenshots = await Screenshot.countDocuments({
      sessionId,
      isDuplicate: false,
    });

    const analyzedScreenshots = await Screenshot.countDocuments({
      sessionId,
      isDuplicate: false,
      vlmAnalysis: { $ne: null },
    });

    const validAnalyses = await Screenshot.countDocuments({
      sessionId,
      isDuplicate: false,
      vlmAnalysis: { $ne: null },
      "vlmMetadata.validation.isValid": true,
    });

    return NextResponse.json({
      sessionId,
      status: session.status,
      totalScreenshots,
      analyzedScreenshots,
      validAnalyses,
      invalidAnalyses: analyzedScreenshots - validAnalyses,
      pendingScreenshots: totalScreenshots - analyzedScreenshots,
    });
  } catch (error) {
    return serverError(error, "GET /api/analysis");
  }
}
