import mongoose, { Schema, type Document, type Types } from "mongoose";
import { DATASET_SCHEMA } from "@/lib/schema/dataset-schema";

// Build dynamic schema fields for the traits based on the dataset schema
const dynamicTraitFields: Record<string, any> = {};
for (const field of DATASET_SCHEMA) {
  dynamicTraitFields[field.name] = { type: field.type === "number" ? Number : String, default: null };
}

export interface ITrait extends Document {
  // System Fields
  participant_name: string;
  game_name: string;
  session_id: string;
  screenshot_id: Types.ObjectId;
  screenshot_number: number;
  timestamp: Date;
  image_url: string;
  thumbnail: string;
  cloudinary_public_id: string;
  processing_status: string;
  mock_analysis: boolean;
  analysis_version: string;
  
  // VLM Analysis Fields (Dynamic)
  [key: string]: any;
}

const traitSchema = new Schema<ITrait>(
  {
    participant_name: { type: String, required: true },
    game_name: { type: String, required: true },
    session_id: { type: String, required: true },
    screenshot_id: { type: Schema.Types.ObjectId, required: true, ref: "Screenshot" },
    screenshot_number: { type: Number, required: true },
    timestamp: { type: Date, required: true },
    image_url: { type: String, required: true },
    thumbnail: { type: String, required: true },
    cloudinary_public_id: { type: String, required: true },
    processing_status: { type: String, required: true },
    mock_analysis: { type: Boolean, required: true },
    analysis_version: { type: String, required: true },
    
    // Spread the dynamically generated fields
    ...dynamicTraitFields
  },
  {
    timestamps: true,
  }
);

// Indexes for common queries
traitSchema.index({ session_id: 1, screenshot_number: 1 });
traitSchema.index({ participant_name: 1 });
traitSchema.index({ game_name: 1 });
traitSchema.index({ screenshot_id: 1 }, { unique: true });

export const Trait = mongoose.models.Trait || mongoose.model<ITrait>("Trait", traitSchema);
