const puppeteer = require('puppeteer');

async function runTest() {
  console.log('Launching browser with auto-granted permissions...');
  const browser = await puppeteer.launch({
    headless: "new",
    args: [
      '--use-fake-ui-for-media-stream', 
      '--auto-select-desktop-capture-source=Entire screen'
    ]
  });

  const page = await browser.newPage();
  
  // Collect all console logs from the page
  page.on('console', msg => {
    const text = msg.text();
    // Filter out Next.js HMR spam
    if (!text.includes('[HMR]') && !text.includes('[Fast Refresh]')) {
      console.log(`[Browser Console]: ${text}`);
    }
  });

  try {
    console.log('Navigating to http://localhost:3000...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });

    console.log('Filling out session form...');
    await page.type('input[placeholder="Enter your name"]', 'Puppeteer Debugger');
    await page.type('input[placeholder="e.g. The Legend of Zelda..."]', 'Auto Test Game');
    
    // Check the consent checkbox
    await page.click('input[type="checkbox"]');

    console.log('Clicking Start Session...');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle0' }),
      page.click('button[type="submit"]') // Submit button
    ]);

    console.log(`Current URL: ${page.url()}`);
    console.log('Session started! Waiting for 20 seconds to allow multiple captures...');
    
    // Wait 20 seconds
    await new Promise(r => setTimeout(r, 20000));

    console.log('Checking screenshot count on page...');
    const screenshotCount = await page.evaluate(() => {
      const els = document.querySelectorAll('.screenshot-card');
      return els.length;
    });
    
    console.log(`\nTEST RESULT: Detected ${screenshotCount} screenshot cards in the DOM.`);

  } catch (err) {
    console.error('Test failed with error:', err);
  } finally {
    await browser.close();
  }
}

runTest();
