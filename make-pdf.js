/**
 * Generates Christine-Kinya-Portfolio.pdf from index.html.
 *
 * Run once from the site folder (and again whenever the site changes):
 *   npm install puppeteer      (first time only)
 *   node make-pdf.js
 *
 * Then upload the new PDF alongside index.html so the
 * "Download Portfolio (PDF)" buttons can serve it.
 */
const path = require("path");
const { pathToFileURL } = require("url");

let puppeteer;
try { puppeteer = require("puppeteer"); }
catch { puppeteer = require("puppeteer-core"); }

(async () => {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ["--no-sandbox", "--allow-file-access-from-files"],
  });
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.resolve("index.html")).href, {
    waitUntil: "load",
  });

  // Shrink every photo (one at a time) so the PDF stays small
  await page.evaluate(async (MAX) => {
    for (const img of document.images) {
      try {
        img.loading = "eager";
        await img.decode();
        const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
        if (scale === 1) continue;
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * scale);
        c.height = Math.round(img.naturalHeight * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
        c.width = c.height = 0;
        img.src = URL.createObjectURL(blob);
        await img.decode().catch(() => {});
      } catch (e) {}
    }
  }, 1200);
  await page.evaluateHandle("document.fonts.ready");

  await page.emulateMediaType("print");
  await page.pdf({
    path: "Christine-Kinya-Portfolio.pdf",
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
  });

  await browser.close();
  console.log("Saved Christine-Kinya-Portfolio.pdf");
})();