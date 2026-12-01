import puppeteer from "puppeteer";

export default async function renderReleaseCard({
  html,
  pngPath,
  launchBrowser = puppeteer.launch,
  executablePath = process.env.CHROME_BIN || "/usr/bin/google-chrome",
}) {
  const browser = await launchBrowser({
    headless: true,
    executablePath,
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "load" });
    await page.screenshot({ path: pngPath, type: "png" });
  } finally {
    await browser.close();
  }
}
