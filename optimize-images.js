/**
 * Makes lightweight WebP copies of every photo in ./portfolio-pics
 * at several sizes, saved in ./portfolio-pics/opt/.
 *
 *   npm install sharp      (first time only)
 *   node optimize-images.js
 *
 * Re-run it whenever you add or change a photo. Your original photos are
 * never touched, and the site falls back to them if a copy is missing.
 * Photos are rotated correctly and location/camera metadata is stripped.
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const SRC = "portfolio-pics";
const OUT = path.join(SRC, "opt");
const WIDTHS = [160, 480, 800, 1200, 1800]; // 160 = logo, 1800 = full-screen viewer

// Must match the names used in index.html: lowercase, letters/digits and dashes
const slug = (file) =>
  path.parse(file).name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const files = fs.readdirSync(SRC).filter((f) => /\.(jpe?g|png)$/i.test(f));
  const seen = new Map();
  let originals = 0;
  let made = 0;

  for (const file of files) {
    const s = slug(file);
    if (seen.has(s)) {
      console.warn(`! "${file}" and "${seen.get(s)}" produce the same name "${s}", rename one.`);
      continue;
    }
    seen.set(s, file);

    const input = path.join(SRC, file);
    originals += fs.statSync(input).size;

    for (const w of WIDTHS) {
      const out = path.join(OUT, `${s}-${w}.webp`);
      const stale =
        !fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(input).mtimeMs;
      if (!stale) continue;
      await sharp(input, { failOn: "none" })
        .rotate() // respect the camera's orientation
        .resize({ width: w, withoutEnlargement: true })
        .webp({ quality: w >= 1800 ? 80 : 82, effort: 5 })
        .toFile(out);
      made++;
    }
    process.stdout.write(".");
  }

  const mb = (n) => (n / 1e6).toFixed(1) + " MB";
  const outBytes = fs
    .readdirSync(OUT)
    .reduce((sum, f) => sum + fs.statSync(path.join(OUT, f)).size, 0);
  console.log(`\n${files.length} photos (${mb(originals)} originals), ${made} new copies written.`);
  console.log(`All optimized copies together: ${mb(outBytes)} (visitors only download the size they need).`);
})();