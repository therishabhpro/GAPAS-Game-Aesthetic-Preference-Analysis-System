# GAPAS — Gameplay Aesthetic Preference Analysis System

A research platform for building high-quality gameplay aesthetics datasets for ML research.

## Overview

GAPAS captures gameplay screenshots, stores them in cloud storage, and provides a modular pipeline for Vision Language Model (VLM) analysis to generate structured aesthetic annotations.

## Features

- **Live Capture** — Capture gameplay screenshots every 5 seconds via browser screen sharing
- **Folder Upload** — Bulk upload existing screenshot collections
- **Duplicate Detection** — Automatic removal of near-duplicate screenshots via perceptual hashing
- **VLM Analysis** — Modular interface supporting any VLM provider (OpenAI, Gemini, Claude, local models)
- **Dataset Export** — Export to CSV/JSON with local backup
- **Validation** — Schema-driven validation of all VLM responses

## Quick Start

### Prerequisites

- Node.js 18+
- npm
- MongoDB Atlas account
- Cloudinary account (free tier)

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.local.example .env.local
# Edit .env.local with your MongoDB and Cloudinary credentials

# 3. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
app/            → Next.js pages and API routes
lib/
  db/           → MongoDB connection and models
  storage/      → Cloud storage provider (Cloudinary)
  capture/      → Screenshot capture and duplicate detection
  vlm/          → VLM provider interface and implementations
  validation/   → Dataset schema validation
  export/       → CSV/JSON export and local backup
  utils/        → Input validation, error handling
components/     → React UI components
research/       → VLM prompts, examples, validation docs
backups/        → Local CSV dataset backups
```

## Adding a VLM Provider

1. Create a new file in `lib/vlm/` implementing the `VLMProvider` interface
2. Register it in `lib/vlm/index.ts`
3. Add API key to `.env.local`

See `lib/vlm/mock-provider.ts` for a working example.

## Environment Variables

See `.env.local.example` for all configuration options.

## License

Research use only.
