const fs = require('fs');

async function testUpload() {
  const payload = {
    sessionId: "6a683b23faf5f6524d29ea62",
    imageData: "A".repeat(2500000), // 2.5MB string
    mimeType: "image/jpeg",
    captureIndex: 0,
    hash: "0123456789abcdef"
  };

  try {
    const res = await fetch("http://localhost:3000/api/screenshots", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const text = await res.text();
    console.log(`Status: ${res.status}`);
    console.log(`Response: ${text.substring(0, 500)}`);
  } catch (err) {
    console.error("Fetch failed:", err.message);
  }
}

testUpload();
