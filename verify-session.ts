import mongoose from "mongoose";
import fs from "fs";
const envStr = fs.readFileSync(".env.local", "utf8");
for (const line of envStr.split("\\n")) {
  if (line && line.trim() && !line.trim().startsWith("#")) {
    const i = line.indexOf("=");
    if (i > 0) {
      const k = line.slice(0, i).trim();
      const v = line.slice(i + 1).trim();
      process.env[k] = v;
    }
  }
}
import { connectDB } from "./lib/db/connection";
import { Session } from "./lib/db/models/session";
import { Screenshot } from "./lib/db/models/screenshot";
import { Trait } from "./lib/db/models/trait";

async function verify() {
  await connectDB();
  
  // 1. Get the latest session
  const session = await Session.findOne().sort({ startedAt: -1 }).lean();
  if (!session) {
    console.log("No session found!");
    process.exit(1);
  }
  
  console.log(`\n==========================================`);
  console.log(`SESSION: ${session._id} | Game: ${session.gameName} | Status: ${session.status}`);
  console.log(`==========================================\n`);

  // 2. Fetch Screenshots
  const screenshots = await Screenshot.find({ sessionId: session._id }).lean();
  console.log(`1. SCREENSHOT CAPTURE`);
  console.log(`- Captured in DB: ${screenshots.length}`);
  console.log(`- Session.screenshotCount: ${session.screenshotCount}`);
  
  // 3. Cloudinary URLs
  console.log(`\n2. CLOUDINARY UPLOAD`);
  const validUrls = screenshots.filter(s => s.imageUrl && s.imageUrl.includes('cloudinary.com'));
  const missingUrls = screenshots.filter(s => !s.imageUrl);
  console.log(`- Valid URLs: ${validUrls.length}`);
  console.log(`- Missing URLs: ${missingUrls.length}`);
  if (missingUrls.length > 0) {
    console.log(`  Warning: some screenshots do not have an imageUrl!`);
  }

  // 4. Traits & Gemini
  console.log(`\n3 & 4. DATABASE & GEMINI`);
  const traits = await Trait.find({ session_id: session._id.toString() }).lean();
  console.log(`- Traits documents created: ${traits.length}`);
  
  let traitsMatch = true;
  let missingTraitsFor = [];
  for (const ss of screenshots) {
    const t = traits.find(tr => tr.screenshot_id.toString() === ss._id.toString());
    if (!t) {
      traitsMatch = false;
      missingTraitsFor.push(ss.captureIndex);
    }
  }
  
  console.log(`- Does every screenshot have exactly one Traits document? ${traitsMatch ? "YES" : "NO"}`);
  if (!traitsMatch) {
    console.log(`  Missing traits for capture indices: ${missingTraitsFor.join(", ")}`);
  }

  // Check if screenshots are marked as analyzed
  const analyzedScreenshots = screenshots.filter(s => s.vlmAnalysis && s.vlmAnalysis.status === "completed");
  const failedScreenshots = screenshots.filter(s => s.vlmAnalysis && s.vlmAnalysis.status === "failed");
  console.log(`- Gemini analysis successful: ${analyzedScreenshots.length}`);
  console.log(`- Gemini analysis failed: ${failedScreenshots.length}`);

  // 5. Research Data
  console.log(`\n5. RESEARCH DATA`);
  const requiredFields = [
    "environmentType", "lighting", "colorPalette", "timeOfDay",
    "weather", "composition", "cameraAngle", "atmosphere",
    "focalPoint", "subjectDistance", "visualDensity" // the new columns requested in previous chat
  ];
  
  let incompleteTraits = 0;
  for (const t of traits) {
    let complete = true;
    for (const f of requiredFields) {
      if (!t[f] || t[f] === "" || t[f] === "unknown") {
        complete = false;
      }
    }
    if (!complete) incompleteTraits++;
  }
  console.log(`- Traits fully populated: ${traits.length - incompleteTraits}`);
  if (incompleteTraits > 0) {
    console.log(`- Traits with missing/default fields: ${incompleteTraits}`);
  }

  // 6. CSV Export validation
  console.log(`\n6. CSV EXPORT`);
  try {
    const csvUrl = `http://localhost:3000/api/export/session?sessionId=${session._id}`;
    const csvRes = await fetch(csvUrl);
    if (csvRes.ok) {
      const csvText = await csvRes.text();
      const lines = csvText.split("\\n").filter(l => l.trim() !== "");
      // -1 for header
      console.log(`- Session CSV row count (excluding header): ${lines.length - 1}`);
      if (lines.length - 1 === analyzedScreenshots.length) {
        console.log(`  (Matches analyzed screenshot count)`);
      } else {
        console.log(`  (MISMATCH! Expected ${analyzedScreenshots.length})`);
      }
    } else {
      console.log(`- Session CSV failed: ${csvRes.status}`);
    }

    const masterCsvUrl = `http://localhost:3000/api/export/master`;
    const masterCsvRes = await fetch(masterCsvUrl);
    if (masterCsvRes.ok) {
      const masterCsvText = await masterCsvRes.text();
      const includesSession = masterCsvText.includes(session._id.toString());
      console.log(`- Master Dataset includes this session? ${includesSession ? "YES" : "NO"}`);
    } else {
      console.log(`- Master Dataset failed: ${masterCsvRes.status}`);
    }
  } catch (err) {
    console.log(`- Failed to fetch CSVs: ${err.message}`);
  }

  console.log(`\n7. FINAL SUMMARY`);
  console.log(`- Screenshots captured: ${screenshots.length}`);
  console.log(`- Screenshots uploaded: ${validUrls.length}`);
  console.log(`- Screenshots analyzed: ${analyzedScreenshots.length}`);
  console.log(`- Traits created: ${traits.length}`);
  console.log(`- Failures: ${failedScreenshots.length}`);
  
  process.exit(0);
}

verify().catch(console.error);
