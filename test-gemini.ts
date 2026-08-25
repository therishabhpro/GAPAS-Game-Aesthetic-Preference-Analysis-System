import { connectDB } from "./lib/db/connection";
import { analyzeSession } from "./lib/vlm/analysis-pipeline";
import fs from "fs";

// Load env
const envStr = fs.readFileSync(".env.local", "utf8");
for (const line of envStr.split("\n")) {
  if (line && line.trim() && !line.trim().startsWith("#")) {
    const i = line.indexOf("=");
    if (i > 0) {
      const k = line.slice(0, i).trim();
      const v = line.slice(i + 1).trim();
      process.env[k] = v;
    }
  }
}

async function test() {
  await connectDB();
  console.log("Running analysis for G_14...");
  const result = await analyzeSession("6a683b23faf5f6524d29ea62", { reanalyze: true });
  console.log("Analysis Result:");
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

test().catch(err => {
  console.error("Fatal Error:", err);
  process.exit(1);
});
