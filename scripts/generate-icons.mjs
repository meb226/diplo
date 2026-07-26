/**
 * Generates the PWA icon set from assets/icon-source.png.
 *
 * The mark is an OFM diplomatic plate reading "DPL 1" — the lowest-numbered
 * original OFM plate, issued to Soviet ambassador Anatoly Dobrynin when the
 * system launched in 1984 — with a small fender pennant, the flag diplomatic
 * cars fly. Plate in, country out: the app in one image.
 *
 * Run with: npm run icons
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.join(HERE, "..", "assets", "icon-source.png");
const OUT_DIR = path.join(HERE, "..", "public", "icons");

/** Sampled from the source's corners so padded edges are seamless. */
const BACKGROUND = "#01113e";

/**
 * Android maskable icons are cropped to an arbitrary shape — a circle on many
 * launchers — and only the middle 80% is guaranteed to survive. The artwork
 * already sits close to its own edges, so the maskable variant is scaled down
 * and padded rather than cropped.
 */
const MASKABLE_SAFE_FRACTION = 0.8;

const TARGETS = [
  { file: "icon-512.png", size: 512 },
  { file: "icon-192.png", size: 192 },
  { file: "icon-180.png", size: 180 }, // apple-touch-icon
];

await mkdir(OUT_DIR, { recursive: true });

for (const { file, size } of TARGETS) {
  await sharp(SOURCE)
    .resize(size, size, { fit: "cover" })
    .png()
    .toFile(path.join(OUT_DIR, file));
  console.log(`wrote ${file} (${size}x${size})`);
}

// Maskable: shrink the artwork into the safe circle, then pad back out to full
// size with the source's own background colour.
{
  const size = 512;
  const inner = Math.round(size * MASKABLE_SAFE_FRACTION);
  const pad = Math.round((size - inner) / 2);

  const artwork = await sharp(SOURCE).resize(inner, inner, { fit: "cover" }).toBuffer();

  await sharp(artwork)
    .extend({
      top: pad,
      bottom: size - inner - pad,
      left: pad,
      right: size - inner - pad,
      background: BACKGROUND,
    })
    .png()
    .toFile(path.join(OUT_DIR, "icon-maskable-512.png"));

  console.log(`wrote icon-maskable-512.png (${size}x${size}, artwork at ${inner}px)`);
}
