/**
 * Validates data/ofm_codes.json. Run after replacing the seed file with the
 * real reconciled table — it catches the mistakes that would otherwise only
 * show up as a wrong country on a plate.
 *
 * Run with: npm run check:codes
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(HERE, "..", "data", "ofm_codes.json");

const STATUSES = new Set([
  "active",
  "discontinued",
  "unconfirmed",
  "ambiguous",
  "unknown",
]);
const KINDS = new Set(["state", "organization"]);

const table = JSON.parse(await readFile(FILE, "utf8"));
const errors = [];
const warnings = [];
const seen = new Map();

for (const [index, entry] of table.codes.entries()) {
  const at = `codes[${index}] (${entry.code ?? "?"})`;

  if (!/^[A-Z]{2}$/.test(entry.code ?? "")) {
    errors.push(`${at}: code must be exactly two uppercase letters.`);
  }
  // Structural rules dcplates.com documents for the OFM series. A violation
  // almost always means a transcription slip (O/0, I/1) rather than a real code.
  if (/[EO]/.test(entry.code ?? "")) {
    warnings.push(`${at}: OFM codes never contain E or O — likely a misread.`);
  }
  if (/^[IZ]/.test(entry.code ?? "")) {
    warnings.push(`${at}: I and Z never appear in the first position.`);
  }
  if (seen.has(entry.code)) {
    errors.push(`${at}: duplicate of codes[${seen.get(entry.code)}].`);
  } else {
    seen.set(entry.code, index);
  }
  if (!STATUSES.has(entry.status)) {
    errors.push(`${at}: unknown status "${entry.status}".`);
  }
  if (!KINDS.has(entry.kind)) {
    errors.push(`${at}: unknown kind "${entry.kind}".`);
  }
  if (entry.iso2 != null && !/^[A-Z]{2}$/.test(entry.iso2)) {
    errors.push(`${at}: iso2 "${entry.iso2}" is not a two-letter code.`);
  }

  if (entry.status === "ambiguous") {
    if (!Array.isArray(entry.candidates)) {
      errors.push(`${at}: ambiguous entries need a candidates array.`);
    } else if (entry.candidates.length < 2) {
      // Not fatal — the seed file has one such entry — but it means the UI
      // can't offer a choice, so it should be visible.
      warnings.push(
        `${at}: ambiguous but has ${entry.candidates.length} candidate(s); the picker needs at least 2.`,
      );
    }
    for (const candidate of entry.candidates ?? []) {
      if (!candidate.country) errors.push(`${at}: a candidate is missing a country.`);
      if (candidate.iso2 != null && !/^[A-Z]{2}$/.test(candidate.iso2)) {
        errors.push(`${at}: candidate iso2 "${candidate.iso2}" is not a two-letter code.`);
      }
    }
  } else if (entry.candidates) {
    errors.push(`${at}: only ambiguous entries may have candidates.`);
  }

  if (entry.kind === "organization" && entry.iso2) {
    errors.push(`${at}: organizations have no ISO2 and must not render a flag.`);
  }
  if (entry.status === "active" && entry.kind === "state" && !entry.country) {
    warnings.push(`${at}: active state code with no country name.`);
  }
}

const counts = table.codes.reduce((acc, e) => {
  acc[e.status] = (acc[e.status] ?? 0) + 1;
  return acc;
}, {});

console.log(`entries: ${table.codes.length} of ${table.expectedEntries} expected`);
console.log("by status:", counts);

if (table.codes.length !== table.expectedEntries) {
  warnings.push(
    `table is incomplete: ${table.codes.length}/${table.expectedEntries} entries. Set "complete": true once the full list is in.`,
  );
}

for (const w of warnings) console.warn(`WARN  ${w}`);
for (const e of errors) console.error(`ERROR ${e}`);

if (errors.length) {
  console.error(`\n${errors.length} error(s).`);
  process.exit(1);
}
console.log(`\nOK${warnings.length ? ` (${warnings.length} warning(s))` : ""}`);
