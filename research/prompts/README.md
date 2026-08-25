# VLM Prompt Design Guide

## Overview

This directory contains the VLM analysis prompts used by GAPAS to analyze gameplay screenshots.
The prompts are designed to produce consistent, structured JSON output that matches the dataset schema.

## Prompt Structure

Each prompt file follows this structure:

1. **Role Definition** — Tell the VLM what it is (visual analysis expert)
2. **Output Format** — Enforce JSON-only output
3. **Field Rules** — Define answer lengths (short: 1–3 words, descriptive: 40–60 words)
4. **Schema Template** — Exact JSON structure expected
5. **Guidelines** — Consistency and objectivity rules

## Files

| File | Purpose |
|------|---------|
| `aesthetic-analysis.txt` | Main analysis prompt (template — update with real schema) |
| `prompt-examples/example-input.md` | Description of a sample screenshot for reference |
| `prompt-examples/example-output.json` | Expected JSON output for the sample screenshot |

## How Prompts Are Used

1. The prompt file is loaded from disk at analysis time
2. The prompt text is sent to the VLM along with the screenshot URL
3. The VLM returns JSON
4. The JSON is validated against the dataset schema
5. Valid results are saved to MongoDB; invalid results are flagged

## Prompt Versioning

When updating prompts:

1. Update the prompt file
2. Update the `PROMPT_VERSION` constant in the prompt file header
3. The version is stored with each analysis result for reproducibility
4. Previous analyses can be re-run with the new prompt using the re-analysis feature

## Tips for Writing Effective VLM Prompts

- Be explicit about output format (JSON only, no markdown)
- Provide examples of expected answers
- Define word count limits clearly
- List all valid enum values
- Include "N/A" handling instructions
- Test with the mock provider first, then with real VLMs
