# GAPAS Validation Strategy

## Overview

Data quality is critical for research credibility.
GAPAS implements a multi-layer validation strategy to ensure every dataset field is accurate and consistent.

## Validation Layers

### Layer 1: Input Validation (Implemented)
**Where**: `lib/utils/validation.ts`
**When**: Before creating sessions or accepting uploads

| Check | Rule |
|-------|------|
| User name | Required, 2–100 characters, sanitized |
| Game name | Required, 1–200 characters, sanitized |
| Image file | Must be PNG/JPEG/WebP, max 10MB |

### Layer 2: VLM Response Validation (Implemented)
**Where**: `lib/validation/schema-validator.ts`
**When**: After every VLM analysis, before saving to MongoDB

| Check | Rule |
|-------|------|
| Required fields | Must be present and non-empty |
| Type checking | String, number, boolean, enum types enforced |
| Enum values | Must match predefined valid values |
| Word count | Short fields ≤ 3 words, descriptive fields ≤ 60 words |
| Pattern matching | Custom regex for specific fields (if applicable) |

**Behavior on failure**:
- Invalid data is saved to MongoDB (for debugging) but marked `vlmValidation.isValid = false`
- Errors are stored in `vlmValidation.errors[]`
- Researcher can review and re-analyze flagged screenshots

### Layer 3: Field-Level Validators (Implemented)
**Where**: `lib/validation/field-validators.ts`
**When**: Same as Layer 2

Each dataset field has a `FieldDefinition` specifying:
- Data type
- Required/optional
- Max word count
- Valid enum values
- Custom validation pattern

### Layer 4: Dataset-Level Validation (Future)
**Where**: `research/validation/` (documentation only for now)
**When**: After a complete analysis run

Planned checks for future implementation:
- **Inter-field consistency**: If field A = X, field B should logically be Y
- **Statistical outliers**: Flag values that deviate significantly from the distribution
- **Cross-session consistency**: Same game should produce similar aesthetic characteristics
- **Temporal consistency**: Sequential screenshots from the same session should show gradual changes

## Validation Reporting

After each analysis run, the system generates a summary:
- Total screenshots analyzed
- Count of valid vs. invalid results
- Most common validation errors (by field)
- Warnings (non-critical issues)

## Researcher Actions

When validation issues are found:
1. Review the flagged screenshots in the researcher dashboard
2. Check the VLM raw response for debugging
3. Re-analyze with a different VLM or updated prompt
4. If the issue is in the prompt, update `research/prompts/aesthetic-analysis.txt`
