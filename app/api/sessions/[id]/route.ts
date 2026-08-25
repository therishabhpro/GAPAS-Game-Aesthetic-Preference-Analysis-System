/**
 * Session API — Get and Update by ID
 *
 * GET   /api/sessions/[id]  — Get a single session
 * PATCH /api/sessions/[id]  — Update session (stop, update status, etc.)
 */

import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/connection";
import { Session } from "@/lib/db/models/session";
import { Screenshot } from "@/lib/db/models/screenshot";
import { badRequest, notFound, serverError } from "@/lib/utils/errors";

/**
 * GET /api/sessions/[id]
 *
 * Returns: Session document with screenshot count
 */
export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/sessions/[id]">
) {
  try {
    await connectDB();
    const { id } = await ctx.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return badRequest("Invalid session ID.");
    }

    const session = await Session.findById(id).lean();
    if (!session) {
      return notFound("Session not found.");
    }

    // Get actual screenshot count from the screenshots collection
    const screenshotCount = await Screenshot.countDocuments({
      sessionId: id,
      isDuplicate: false,
    });

    return NextResponse.json({ ...session, screenshotCount });
  } catch (error) {
    return serverError(error, "GET /api/sessions/[id]");
  }
}

/**
 * PATCH /api/sessions/[id]
 *
 * Body: { status?, stoppedAt?, screenshotCount?, duplicatesRemoved? }
 * Returns: Updated session document
 */
export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/sessions/[id]">
) {
  try {
    await connectDB();
    const { id } = await ctx.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return badRequest("Invalid session ID.");
    }

    const body = await request.json();
    const allowedFields = ["status", "stoppedAt", "screenshotCount", "duplicatesRemoved"];
    const update: Record<string, unknown> = {};

    for (const key of allowedFields) {
      if (body[key] !== undefined) {
        update[key] = body[key];
      }
    }

    // Validate status if provided
    if (update.status) {
      const validStatuses = ["active", "stopped", "analyzing", "analyzed"];
      if (!validStatuses.includes(update.status as string)) {
        return badRequest(`Status must be one of: ${validStatuses.join(", ")}`);
      }
    }

    const session = await Session.findByIdAndUpdate(id, update, { new: true }).lean();
    if (!session) {
      return notFound("Session not found.");
    }

    return NextResponse.json(session);
  } catch (error) {
    return serverError(error, "PATCH /api/sessions/[id]");
  }
}
