/**
 * Screenshot Model
 *
 * One document = one screenshot.
 * This is the primary dataset table.
 *
 * The vlmAnalysis sub-document is generated from the centralized
 * dataset schema (lib/schema/dataset-schema.ts).
 */

import mongoose, { Schema, type Document, type Types } from "mongoose";
import { buildMongooseVLMSchema } from "@/lib/schema/dataset-schema";

// ─── VLM Metadata Interface ────────────────────────────────────

export interface IVLMValidation {
  isValid: boolean;
  errors: Array<{
    field: string;
    expected: string;
    received: string;
    message: string;
  }>;
  warnings: Array<{
    field: string;
    message: string;
  }>;
}

export interface IVLMMetadata {
  provider: string;
  promptVersion: string;
  analyzedAt: Date;
  rawResponse: string;
  validation: IVLMValidation;
  tokenUsage?: {
    input: number;
    output: number;
  };
}

// ─── Screenshot Interface ──────────────────────────────────────

export interface IScreenshot extends Document {
  sessionId: Types.ObjectId;
  userName: string;
  gameName: string;
  imageUrl: string;
  storageId: string;
  captureIndex: number;
  capturedAt: Date;
  perceptualHash: string;
  isDuplicate: boolean;
  vlmAnalysis: Record<string, string | null> | null;
  vlmMetadata: IVLMMetadata | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Schema Definition ─────────────────────────────────────────

// Build the VLM analysis fields dynamically from the centralized schema
const vlmAnalysisSchemaFields = buildMongooseVLMSchema();

const vlmValidationSchema = new Schema(
  {
    isValid: { type: Boolean, required: true },
    errors: [
      {
        field: String,
        expected: String,
        received: String,
        message: String,
      },
    ],
    warnings: [
      {
        field: String,
        message: String,
      },
    ],
  },
  { _id: false }
);

const vlmMetadataSchema = new Schema(
  {
    provider: { type: String, required: true },
    promptVersion: { type: String, required: true },
    analyzedAt: { type: Date, required: true },
    rawResponse: { type: String, required: true },
    validation: { type: vlmValidationSchema, required: true },
    tokenUsage: {
      type: new Schema(
        {
          input: Number,
          output: Number,
        },
        { _id: false }
      ),
      default: undefined,
    },
  },
  { _id: false }
);

const screenshotSchema = new Schema<IScreenshot>(
  {
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: "Session",
      required: true,
      index: true,
    },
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
    imageUrl: {
      type: String,
      default: "",
    },
    storageId: {
      type: String,
      default: "",
    },
    captureIndex: {
      type: Number,
      required: true,
    },
    capturedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    perceptualHash: {
      type: String,
      default: "",
    },
    isDuplicate: {
      type: Boolean,
      default: false,
    },
    // VLM analysis data — all fields from centralized schema
    vlmAnalysis: {
      type: new Schema(vlmAnalysisSchemaFields, { _id: false }),
      default: null,
    },
    // VLM metadata — provider, prompt version, raw response, validation
    vlmMetadata: {
      type: vlmMetadataSchema,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for common queries
screenshotSchema.index({ sessionId: 1, captureIndex: 1 });
screenshotSchema.index({ userName: 1, gameName: 1 });
screenshotSchema.index({ sessionId: 1, isDuplicate: 1 });

export const Screenshot =
  mongoose.models.Screenshot ||
  mongoose.model<IScreenshot>("Screenshot", screenshotSchema);
