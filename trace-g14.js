const mongoose = require("mongoose");
const fs = require("fs");

const env = fs.readFileSync(".env.local", "utf8");
const uriMatch = env.match(/MONGODB_URI=(.+)/);
if (!uriMatch) throw new Error("No URI");
const uri = uriMatch[1].trim();

async function run() {
  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  const sessionsCol = db.collection("sessions");
  const screenshotsCol = db.collection("screenshots");
  const traitsCol = db.collection("traits");

  // Find G_14 session
  const g14 = await sessionsCol.findOne({ gameName: "G_14" });
  if (!g14) {
    console.log("Session G_14 not found.");
    process.exit(1);
  }
  
  const sessionId = g14._id.toString();
  console.log(`Found Session G_14 (ID: ${sessionId}), status: ${g14.status}`);

  // Find screenshots for G_14
  const screenshots = await screenshotsCol.find({ sessionId: sessionId }).toArray();
  console.log(`Total screenshots found: ${screenshots.length}`);

  const analyzedScreenshots = screenshots.filter(s => s.vlmAnalysis != null);
  console.log(`Screenshots containing vlmAnalysis: ${analyzedScreenshots.length}`);

  screenshots.forEach((s, i) => {
    console.log(`\nScreenshot ${i+1}: ID=${s._id}, isDuplicate=${s.isDuplicate}`);
    console.log(`  Cloudinary URL: ${s.imageUrl || 'MISSING'}`);
    if (s.vlmMetadata) {
      console.log(`  vlmMetadata present: provider=${s.vlmMetadata.provider}, analyzedAt=${s.vlmMetadata.analyzedAt}`);
      console.log(`  validation isValid: ${s.vlmMetadata.validation?.isValid}`);
      if (s.vlmMetadata.validation?.errors?.length > 0) {
        console.log(`  validation errors:`, s.vlmMetadata.validation.errors);
      }
      if (s.vlmMetadata.rawResponse) {
        console.log(`  rawResponse exists: YES (Length: ${s.vlmMetadata.rawResponse.length})`);
        if (s.vlmMetadata.rawResponse.includes("error") || s.vlmMetadata.rawResponse.includes("failed")) {
           console.log(`  rawResponse might contain error: ${s.vlmMetadata.rawResponse.substring(0, 200)}`);
        }
      } else {
        console.log(`  rawResponse exists: NO`);
      }
    } else {
      console.log(`  vlmMetadata present: NO`);
    }
  });

  // Find traits for G_14
  const traits = await traitsCol.find({ session_id: sessionId }).toArray();
  console.log(`\nTotal Traits documents for G_14: ${traits.length}`);

  process.exit(0);
}

run().catch(console.error);
