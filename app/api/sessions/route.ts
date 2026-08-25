/**
 * Sessions API — Create and List
 *
 * POST /api/sessions  — Create a new capture session
 * GET  /api/sessions  — List all sessions (with optional filters)
 */

import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/connection";
import { Session } from "@/lib/db/models/session";
import { sanitizeString, validateUserName, validateGameName } from "@/lib/utils/validation";
import { badRequest, serverError } from "@/lib/utils/errors";

/**
 * POST /api/sessions
 *
 * Body: { userName, gameName, mode? }
 * Returns: Created session document
 */
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();
    const { userName, gameName, mode = "live" } = body;

    // Validate inputs
    const userNameError = validateUserName(userName || "");
    if (userNameError) return badRequest(userNameError);

    const gameNameError = validateGameName(gameName || "");
    if (gameNameError) return badRequest(gameNameError);

    if (!["live", "upload"].includes(mode)) {
      return badRequest('Mode must be "live" or "upload".');
    }

    // Create session
    const session = await Session.create({
      userName: sanitizeString(userName),
      gameName: sanitizeString(gameName),
      mode,
      status: "active",
      startedAt: new Date(),
    });

    return NextResponse.json(session, { status: 201 });
  } catch (error) {
    return serverError(error, "POST /api/sessions");
  }
}

/**
 * GET /api/sessions
 *
 * Query params:
 *   status  — filter by session status
 *   limit   — max results (default 50)
 *
 * Returns: Array of session documents, newest first
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50", 10), 200);

    const filter: Record<string, string> = {};
    if (status && ["active", "stopped", "analyzing", "analyzed"].includes(status)) {
      filter.status = status;
    }

    const sessions = await Session.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json(sessions);
  } catch (error) {
    return serverError(error, "GET /api/sessions");
  }
}
