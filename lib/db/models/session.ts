/**
 * Session Model
 *
 * One document per capture session (live or upload).
 * Groups screenshots together and tracks session lifecycle.
 */

import mongoose, { Schema, type Document } from "mongoose";

export interface ISession extends Document {
  userName: string;
  gameName: string;
  mode: "live" | "upload";
  status: "active" | "stopped" | "analyzing" | "analyzed";
  startedAt: Date;
  stoppedAt: Date | null;
  screenshotCount: number;
  duplicatesRemoved: number;
  uploadProgress: {
    total: number;
    completed: number;
    lastProcessedIndex: number;
    failedFiles: string[];
  } | null;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    gameName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    mode: {
      type: String,
      enum: ["live", "upload"],
      required: true,
      default: "live",
    },
    status: {
      type: String,
      enum: ["active", "stopped", "analyzing", "analyzed"],
      required: true,
      default: "active",
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    stoppedAt: {
      type: Date,
      default: null,
    },
    screenshotCount: {
      type: Number,
      default: 0,
    },
    duplicatesRemoved: {
      type: Number,
      default: 0,
    },
    uploadProgress: {
      type: new Schema(
        {
          total: { type: Number, required: true },
          completed: { type: Number, default: 0 },
          lastProcessedIndex: { type: Number, default: -1 },
          failedFiles: { type: [String], default: [] },
        },
        { _id: false }
      ),
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for common queries
sessionSchema.index({ userName: 1, gameName: 1 });
sessionSchema.index({ status: 1 });

export const Session =
  mongoose.models.Session ||
  mongoose.model<ISession>("Session", sessionSchema);
