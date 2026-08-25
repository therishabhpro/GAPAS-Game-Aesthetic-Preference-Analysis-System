# Dataset Field Definitions

## Overview

This document defines every field in the GAPAS dataset schema.
It serves as the single source of truth for:
- VLM prompt design
- JSON validation rules
- MongoDB schema
- CSV/JSON export format

## Status

**⏳ AWAITING FINALIZED SCHEMA**

The field definitions below will be populated once the dataset schema is provided.

## Field Definition Format

Each field will be documented as follows:

| Property | Description |
|----------|-------------|
| **Name** | The exact field name used in JSON and MongoDB |
| **Type** | `string`, `number`, `enum`, `boolean` |
| **Required** | Whether the field must be present |
| **Answer Length** | `short` (1–3 words) or `descriptive` (40–60 words) |
| **Valid Values** | For enum fields: list of acceptable values |
| **Description** | What this field represents |
| **Example** | Sample valid value |

## Fields

*Will be populated after schema is finalized.*

---

## Validation Rules

Each field defined above maps directly to a `FieldDefinition` in:
- `lib/validation/field-validators.ts` — code-level validation
- `research/prompts/aesthetic-analysis.txt` — VLM prompt field instructions

When updating the schema:
1. Update this document first
2. Update `field-validators.ts` to match
3. Update the VLM prompt to match
4. Update the mock provider to return valid sample data
