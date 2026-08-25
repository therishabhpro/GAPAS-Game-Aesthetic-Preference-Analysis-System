/**
 * Schema Module — Re-exports
 */

export {
  DATASET_SCHEMA,
  SYSTEM_FIELDS,
  VLM_FIELD_NAMES,
  VLM_FIELD_COUNT,
  FIELDS_BY_GROUP,
  SHORT_FIELDS,
  DESCRIPTIVE_FIELDS,
  PROMPT_VERSION,
  getField,
  buildMongooseVLMSchema,
  getCSVHeaders,
  generatePromptFieldInstructions,
  generateMockData,
} from "./dataset-schema";

export type { SchemaField, FieldGroup, SystemFieldName } from "./dataset-schema";
