import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const SessionSchema = new mongoose.Schema({}, { strict: false });

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Session = mongoose.models.Session || mongoose.model("Session", SessionSchema);
  
  // Find all sessions to see their names and IDs
  const sessions = await Session.find({}).sort({ createdAt: -1 }).limit(10);
  console.log("Recent sessions:");
  sessions.forEach(s => {
    console.log(`ID: ${s._id}, gameName: ${s.gameName}, userName: ${s.userName}, status: ${s.status}`);
    
    // Check if it's analyzing or if it looks like G_12
    if (s.status === "analyzing") {
      console.log(`Found session stuck in analyzing! Resetting...`);
      Session.updateOne({ _id: s._id }, { $set: { status: "stopped" } }).then(() => console.log("Reset done."));
    }
  });

  setTimeout(() => process.exit(0), 2000);
}

run().catch(console.error);
