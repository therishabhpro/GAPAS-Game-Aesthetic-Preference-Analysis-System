/**
 * Screenshots API — Upload and List
 *
 * POST /api/screenshots  — Upload a captured screenshot
 * GET  /api/screenshots  — List screenshots for a session
 */

import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/connection";
import { Screenshot } from "@/lib/db/models/screenshot";
import { Session } from "@/lib/db/models/session";
import { getStorageProvider } from "@/lib/storage";
import { computePerceptualHash, areHashesSimilar } from "@/lib/capture/duplicate-detector";
import { badRequest, notFound, serverError } from "@/lib/utils/errors";

/** Duplicate detection threshold — configurable via env */
const DUPLICATE_THRESHOLD = parseFloat(process.env.DUPLICATE_THRESHOLD || "0.95");

/**
 * POST /api/screenshots
 *
 * Body (JSON):
 *   sessionId    — MongoDB ObjectId of the session
 *   imageData    — Base64-encoded image data (without data URL prefix)
 *   mimeType     — "image/jpeg" | "image/png" | "image/webp"
 *   captureIndex — Sequential index of this capture
 *   hash         — Client-computed perceptual hash (16-char hex)
 *
 * Returns: Created screenshot document (or duplicate indicator)
 */
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();
    const { sessionId, imageData, mimeType, captureIndex, hash } = body;

    // ── Validate inputs ────────────────────────────────────────
    if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
      return badRequest("Valid sessionId is required.");
    }
    if (!imageData || typeof imageData !== "string") {
      return badRequest("imageData (base64) is required.");
    }
    if (typeof captureIndex !== "number") {
      return badRequest("captureIndex (number) is required.");
    }

    // ── Verify session exists and is active ────────────────────
    const session = await Session.findById(sessionId);
    if (!session) {
      return notFound("Session not found.");
    }
    if (session.status !== "active") {
      return badRequest("Session is not active. Cannot add screenshots.");
    }

    // ── Perceptual hash & duplicate check ──────────────────────
    const validatedHash = await computePerceptualHash(hash || "");

    // Check against existing screenshots in this session
    const existingScreenshots = await Screenshot.find(
      { sessionId, isDuplicate: false },
      { perceptualHash: 1 }
    ).lean();

    let isDuplicate = false;
    for (const existing of existingScreenshots) {
      if (existing.perceptualHash && areHashesSimilar(validatedHash, existing.perceptualHash, DUPLICATE_THRESHOLD)) {
        isDuplicate = true;
        break;
      }
    }

    // ── Upload to storage if not duplicate ──────────────────────
    const imageBuffer = Buffer.from(imageData, "base64");
    const ext = mimeType === "image/png" ? "png" : "jpg";
    const filename = `screenshot_${String(captureIndex + 1).padStart(4, "0")}.${ext}`;
    const folder = `${sessionId}`;

    let imageUrl = "";
    let storageId = "";

    if (!isDuplicate) {
      const storage = getStorageProvider();
      const uploadResult = await storage.upload(imageBuffer, folder, filename);
      imageUrl = uploadResult.url;
      storageId = uploadResult.storageId;
    }

    // ── Save screenshot document ───────────────────────────────
    const screenshot = await Screenshot.create({
      sessionId,
      userName: session.userName,
      gameName: session.gameName,
      imageUrl: isDuplicate ? "" : imageUrl,
      storageId: isDuplicate ? "" : storageId,
      captureIndex,
      capturedAt: new Date(),
      perceptualHash: validatedHash,
      isDuplicate,
    });

    // ── Update session counters ────────────────────────────────
    if (isDuplicate) {
      await Session.findByIdAndUpdate(sessionId, {
        $inc: { duplicatesRemoved: 1 },
      });
    } else {
      await Session.findByIdAndUpdate(sessionId, {
        $inc: { screenshotCount: 1 },
      });
    }

    return NextResponse.json(
      {
        screenshot,
        isDuplicate,
        message: isDuplicate
          ? "Screenshot detected as duplicate and was not uploaded."
          : "Screenshot captured and uploaded successfully.",
      },
      { status: 201 }
    );
  } catch (error) {
    return serverError(error, "POST /api/screenshots");
  }
}

/**
 * GET /api/screenshots
 *
 * Query params:
 *   sessionId     — Required. Filter by session
 *   includeDupes  — If "true", include duplicate screenshots (default: false)
 *   limit         — Max results (default: 200)
 *
 * Returns: Array of screenshot documents, newest first
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");
    const includeDupes = searchParams.get("includeDupes") === "true";
    const limit = Math.min(parseInt(searchParams.get("limit") || "200", 10), 1000);

    if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
      return badRequest("Valid sessionId query parameter is required.");
    }

    const filter: Record<string, unknown> = { sessionId };
    if (!includeDupes) {
      filter.isDuplicate = false;
    }

    const screenshots = await Screenshot.find(filter)
      .sort({ captureIndex: 1 })
      .limit(limit)
      .lean();

    return NextResponse.json(screenshots);
  } catch (error) {
    return serverError(error, "GET /api/screenshots");
  }
}
