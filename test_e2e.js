require('dotenv/config');
const { connectDB } = require('./lib/db/connection');
const { Session } = require('./lib/db/models/session');
const { Screenshot } = require('./lib/db/models/screenshot');
const { analyzeSession } = require('./lib/vlm/analysis-pipeline');
const { queryExportData, exportToCSV } = require('./lib/export/index');
const fs = require('fs');

async function testE2E() {
  await connectDB();
  
  // 1. Create a dummy session
  const session = await Session.create({
    userName: "Test User",
    gameName: "Test Game",
    mode: "live",
    status: "active",
    startedAt: new Date(),
    screenshotCount: 0,
    duplicatesRemoved: 0
  });

  console.log("Created Session:", session._id);

  // 2. Create a dummy screenshot
  const ss = await Screenshot.create({
    sessionId: session._id,
    userName: session.userName,
    gameName: session.gameName,
    imageUrl: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
    storageId: "sample",
    captureIndex: 0,
    capturedAt: new Date(),
    perceptualHash: "1234567890abcdef",
    isDuplicate: false,
  });

  console.log("Created Screenshot:", ss._id);

  // 3. Trigger Mock Analysis
  console.log("Running Mock Analysis...");
  const result = await analyzeSession(session._id.toString());
  console.log("Analysis Result:", result);

  // 4. Verify MongoDB Document Structure
  const updatedSs = await Screenshot.findById(ss._id).lean();
  console.log("MongoDB Document vlmAnalysis fields count:", Object.keys(updatedSs.vlmAnalysis).length);
  
  // 5. Test Export
  const exportData = await queryExportData({ sessionId: session._id.toString() });
  console.log("CSV Export rows:", exportData.rows.length);
  
  const csvStr = exportToCSV(exportData.rows);
  fs.writeFileSync('test_export.csv', csvStr);
  console.log("Wrote test_export.csv");
  
  // Cleanup
  await Screenshot.deleteMany({ sessionId: session._id });
  await Session.deleteOne({ _id: session._id });
  console.log("Cleanup complete.");
  
  process.exit(0);
}

testE2E().catch(console.error);
