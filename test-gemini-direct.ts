import { GeminiProvider } from "./lib/vlm/gemini-provider";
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
  console.log("Testing GeminiProvider directly...");
  const provider = new GeminiProvider();
  console.log("API Key:", process.env.GEMINI_API_KEY ? "Set" : "Not Set");
  
  const url = "https://res.cloudinary.com/lgnbvnz3/image/upload/v1785215792/gapas/6a683b23faf5f6524d29ea62/screenshot_0001.jpg";
  console.log(`Calling provider.analyze on ${url}`);
  
  const startTime = Date.now();
  const result = await provider.analyze(url, "What is in this image?");
  const duration = Date.now() - startTime;
  
  console.log(`Response received in ${duration}ms`);
  console.log("Success:", result.success);
  if (!result.success) {
    console.error("Error:", result.error);
    console.error("Raw Response:", result.rawResponse);
  } else {
    console.log("Data:", result.data);
  }
}

test().catch(console.error);
