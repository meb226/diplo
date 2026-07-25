/**
 * Generates the PWA icon set from a stylised OFM diplomatic plate.
 *
 * Design notes (per MIK-3):
 *   - dark navy base, matching the 1984+ OFM plate
 *   - reflective white centre panel
 *   - three red stripes along the right edge (the signature OFM detail)
 *   - the legend "DPL 1", the lowest-numbered original OFM plate, issued to
 *     Soviet ambassador Anatoly Dobrynin when the system launched in 1984
 *
 * Run with: npm run icons
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(HERE, "..", "public", "icons");

const NAVY = "#12233f";
const PANEL = "#f2f0e9";
const STRIPE = "#b3242c";

/**
 * `inset` pulls the plate away from the canvas edge. Maskable icons get a
 * larger inset so the plate survives being cropped to a circle — the safe zone
 * is the middle 80% of the canvas.
 */
function plateSvg({ size, inset }) {
  const s = size;
  const plateX = s * inset;
  const plateY = s * (inset + 0.1);
  const plateW = s * (1 - inset * 2);
  const plateH = s * (1 - (inset + 0.1) * 2);
  const radius = plateW * 0.06;

  const panelPad = plateW * 0.055;
  const panelX = plateX + panelPad;
  const panelY = plateY + panelPad;
  const panelW = plateW - panelPad * 2;
  const panelH = plateH - panelPad * 2;

  const stripeW = plateW * 0.035;
  const stripeGap = stripeW * 0.7;
  const stripeH = panelH * 0.78;
  const stripeY = panelY + (panelH - stripeH) / 2;
  const stripesRight = panelX + panelW - panelW * 0.05;

  const stripes = [2, 1, 0]
    .map((i) => {
      const x = stripesRight - stripeW - i * (stripeW + stripeGap);
      return `<rect x="${x}" y="${stripeY}" width="${stripeW}" height="${stripeH}" rx="${stripeW * 0.25}" fill="${STRIPE}"/>`;
    })
    .join("");

  // Text is centred in the space left of the stripe block, so the legend and
  // the stripes can never collide however the panel is proportioned.
  const stripeBlockLeft = stripesRight - stripeW * 3 - stripeGap * 2;
  const textLeft = panelX + panelW * 0.06;
  const textRight = stripeBlockLeft - panelW * 0.05;
  const textCenterX = (textLeft + textRight) / 2;
  const fontSize = Math.min(panelH * 0.4, (textRight - textLeft) / 2.6);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" fill="${NAVY}"/>
  <rect x="${plateX}" y="${plateY}" width="${plateW}" height="${plateH}" rx="${radius}" fill="${NAVY}" stroke="${PANEL}" stroke-width="${s * 0.008}"/>
  <rect x="${panelX}" y="${panelY}" width="${panelW}" height="${panelH}" rx="${radius * 0.7}" fill="${PANEL}"/>
  ${stripes}
  <text x="${textCenterX}" y="${panelY + panelH / 2}"
        font-family="Helvetica Neue, Helvetica, Arial, sans-serif"
        font-size="${fontSize}" font-weight="700" letter-spacing="${fontSize * 0.04}"
        fill="${NAVY}" text-anchor="middle" dominant-baseline="central">DPL 1</text>
</svg>`;
}

const TARGETS = [
  { file: "icon-192.png", size: 192, inset: 0.06 },
  { file: "icon-512.png", size: 512, inset: 0.06 },
  { file: "icon-180.png", size: 180, inset: 0.06 },
  { file: "icon-maskable-512.png", size: 512, inset: 0.14 },
];

await mkdir(OUT_DIR, { recursive: true });

for (const { file, size, inset } of TARGETS) {
  const svg = plateSvg({ size, inset });
  await sharp(Buffer.from(svg)).png().toFile(path.join(OUT_DIR, file));
  console.log(`wrote ${file} (${size}x${size})`);
}

// Keep the source SVG around so the mark can be regenerated or tweaked later.
await writeFile(path.join(OUT_DIR, "icon.svg"), plateSvg({ size: 512, inset: 0.06 }));
console.log("wrote icon.svg");
