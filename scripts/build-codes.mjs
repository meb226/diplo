/**
 * Reconciles data/sources/*.tsv into data/ofm_codes.json.
 *
 * The State Department does not publish the OFM code list, so the table is
 * compiled from two hobbyist sources that disagree in places. This script makes
 * the reconciliation reproducible and auditable instead of hand-typed — rerun it
 * after correcting a source and you get the same answer.
 *
 * Sources
 *   dcplates.tsv — http://dcplates.com/OFMcodes.htm (parsed from the code->country
 *     column). The fuller and more recent of the two: 211 codes, explicit
 *     "(discontinued)" annotations, and "[unknown]" for codes observed on plates
 *     but absent from any country list.
 *   pl8s.tsv — https://www.pl8s.com/diplo.htm. 155 codes, older, and the only
 *     source for LJ and SF.
 *
 * Reconciliation rules
 *   1. dcplates is the base — it is fuller, newer, and carries status annotations.
 *   2. Codes only pl8s knows about (LJ, SF) are added as `unconfirmed`.
 *   3. GM is added as `unconfirmed`: dcplates' code column says "GN Turkey" while
 *      its own country index says "Turkey: GM, JK, LG, XF". One of the two is a
 *      typo and there is no third source to break the tie, so both are kept — GN
 *      active, GM unconfirmed.
 *   4. CG is downgraded to `unconfirmed`: dcplates' code column assigns it to the
 *      Marshall Islands, but its country index gives the Marshall Islands to AX
 *      alone and pl8s does not list CG at all.
 *   5. Where the two sources name different countries for the same code, the
 *      dcplates reading wins and the pl8s reading is recorded in `note`. Every
 *      such conflict is on a code dcplates marks discontinued (FY, TS, SX, QY) —
 *      consistent with a vacated code being reassigned and the two sources having
 *      caught it at different times.
 *   6. Codes dcplates marks "(discontinued)", plus JM (Yugoslavia) and TK
 *      (Netherlands Antilles) whose polities no longer exist, are `discontinued`.
 *   7. YM is `ambiguous`: dcplates lists it twice, for Hong Kong and for Moldova.
 *
 * Run with: npm run build:codes
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, "..", "data", "sources");
const OUT = path.join(HERE, "..", "data", "ofm_codes.json");

// ---------------------------------------------------------------- ISO 3166-1

const displayNames = new Intl.DisplayNames(["en"], {
  type: "region",
  fallback: "none",
});

/**
 * Reverse index: normalised English region name -> alpha-2 code.
 *
 * First write wins. ICU resolves some deprecated codes to the same display name
 * as their replacement (FX "Metropolitan France" can come back as "France"), and
 * since we walk AA..ZZ in order the canonical code is always reached first.
 */
const NAME_TO_ISO = new Map();
for (let a = 65; a <= 90; a++) {
  for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b);
    const name = displayNames.of(code);
    if (!name || name === code) continue;
    const key = normalize(name);
    if (!NAME_TO_ISO.has(key)) NAME_TO_ISO.set(key, code);
  }
}

/**
 * Names the ICU tables don't resolve: historical states, source typos, and the
 * older names these lists were compiled under.
 *
 * `null` means "deliberately no ISO2" — a defunct state or a non-state entry.
 * Those render the fallback icon rather than a flag.
 */
const ISO_OVERRIDES = new Map(
  Object.entries({
    // Source typos.
    ethopia: "ET",
    "sri lank a": "LK",
    maledives: "MV",
    "st ktts and nevis": "KN",
    "sao tome et principe": "ST",
    // Older or alternate names, and names ICU renders differently.
    burma: "MM",
    myanmar: "MM",
    "west germany": "DE",
    "ivory coast": "CI",
    "holy see vatican": "VA",
    "vatican city": "VA",
    zaire: "CD",
    "western samoa": "WS",
    swaziland: "SZ",
    macedonia: "MK",
    "russian federation": "RU",
    "dominican rep": "DO",
    turkey: "TR",
    "czech republic": "CZ",
    "hong kong": "HK",
    "democratic republic congo": "CD",
    "republic congo": "CG",
    congo: "CG",
    "bosnia herzegovina": "BA",
    "st vincent grenadines": "VC",
    "st ktts nevis": "KN",
    "st kitts nevis": "KN",
    "antigua barbuda": "AG",
    "trinidad tobago": "TT",
    "netherlands antilles": null,
    // Defunct states — no current ISO2, so no flag.
    ussr: null,
    "u s s r": null,
    "east germany": null,
    yugoslavia: null,
    czechoslovakia: null,
    rhodesia: null,
    "belgian congo": null,
    "south yemen": null,
    // Non-state entries.
    "organization of african unity": null,
    "world bank": null,
    "international monetary fund": null,
    "international organization staff vehicles": null,
    "international organization": null,
    "european union": null,
    "european communities": null,
    "french caribbean": null,
    "diego garcia": null,
    unknown: null,
  }),
);

function normalize(s) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[.,'’()\-–]/g, " ")
    .replace(/\band\b|\bthe\b|\bof\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Normalised so membership tests survive the stopword stripping in normalize().
const ORGANIZATIONS = new Set(
  [
    "Organization of African Unity",
    "World Bank",
    "International Monetary Fund",
    "International Organization staff vehicles",
    "European Union",
    "French Caribbean",
    "Diego Garcia",
  ].map(normalize),
);

/** Turn "Congo, Democratic Republic of the" into "Democratic Republic of the Congo". */
function uninvert(name) {
  const m = name.match(/^([^,]+),\s*(.+)$/);
  return m ? `${m[2]} ${m[1]}` : name;
}

function resolveIso(rawName) {
  // "Congo, Democratic Republic of the" only matches once un-inverted, so try
  // both spellings against both the override table and the ICU index.
  for (const key of [normalize(rawName), normalize(uninvert(rawName))]) {
    if (ISO_OVERRIDES.has(key)) return { iso2: ISO_OVERRIDES.get(key), resolved: true };
    if (NAME_TO_ISO.has(key)) return { iso2: NAME_TO_ISO.get(key), resolved: true };
  }
  return { iso2: null, resolved: false };
}

/**
 * ICU's canonical names are accurate but a few are too long or too punctuated
 * for a phone-sized result card and candidate buttons.
 */
const DISPLAY_OVERRIDES = new Map(
  Object.entries({
    HK: "Hong Kong",
    CD: "DR Congo",
    CG: "Republic of the Congo",
    MM: "Myanmar",
    VC: "St. Vincent and the Grenadines",
    BA: "Bosnia and Herzegovina",
    KN: "St. Kitts and Nevis",
  }),
);

/** Prefer the canonical ICU name — it silently fixes the sources' typos. */
function displayName(rawName, iso2) {
  if (!iso2) return uninvert(rawName).replace(/\s+/g, " ").trim();
  return DISPLAY_OVERRIDES.get(iso2) ?? displayNames.of(iso2) ?? rawName;
}

// ------------------------------------------------------------------- sources

function readTsv(file) {
  return readFileSync(path.join(SRC, file), "utf8")
    .split("\n")
    .map((line) => line.split("\t"))
    .filter((cells) => /^[A-Z]{2}$/.test(cells[0] ?? ""))
    .map(([code, country, annotation]) => ({
      code,
      country: (country ?? "").trim(),
      annotation: (annotation ?? "").trim(),
    }));
}

const dcplates = readTsv("dcplates.tsv").filter(
  // Not a country code — the page uses BB to illustrate a specimen plate.
  (row) => row.code !== "BB",
);
const pl8s = readTsv("pl8s.tsv");

const pl8sByCode = new Map();
for (const row of pl8s) if (!pl8sByCode.has(row.code)) pl8sByCode.set(row.code, row);

// --------------------------------------------------------------- build table

const DISCONTINUED_EXTRA = new Map([
  ["JM", "Yugoslavia dissolved; the code is not currently issued."],
  ["TK", "The Netherlands Antilles was dissolved in 2010."],
]);

const byCode = new Map();
const unresolved = [];

for (const row of dcplates) {
  const isUnknown = /^\[unknown\]$/i.test(row.country);
  const annotatedDiscontinued = /\(discontinued\)/i.test(row.country);
  const cleanCountry = row.country.replace(/\s*\(discontinued\)\s*/i, "").trim();

  // YM is listed twice; collapse the two rows into one ambiguous entry.
  if (byCode.has(row.code)) {
    const existing = byCode.get(row.code);
    const { iso2 } = resolveIso(cleanCountry);
    existing.status = "ambiguous";
    existing.candidates = [
      ...(existing.candidates ?? [
        { country: existing.country, iso2: existing.iso2 ?? null },
      ]),
      { country: displayName(cleanCountry, iso2), iso2: iso2 ?? null },
    ];
    delete existing.country;
    delete existing.iso2;
    existing.note = "Recorded for both places by dcplates; pick the one you saw.";
    continue;
  }

  const key = normalize(cleanCountry);
  const isOrg = ORGANIZATIONS.has(key);
  const { iso2, resolved } = resolveIso(cleanCountry);
  // Organizations have no ISO2 by design, so a miss there isn't a gap.
  if (!resolved && !isUnknown && !isOrg) unresolved.push(`${row.code} "${cleanCountry}"`);

  let status = "active";
  let note;

  if (isUnknown) {
    status = "unknown";
  } else if (annotatedDiscontinued) {
    status = "discontinued";
  } else if (DISCONTINUED_EXTRA.has(row.code)) {
    status = "discontinued";
    note = DISCONTINUED_EXTRA.get(row.code);
  }

  // Rule 5: record a cross-source disagreement rather than silently dropping it.
  //
  // Compare on the resolved ISO2 rather than the raw strings, so the sources'
  // spelling differences (Burma/Myanmar, "Ethopia"/Ethiopia, Dominican
  // Rep./Dominican Republic) don't masquerade as substantive conflicts.
  const other = pl8sByCode.get(row.code);
  if (other && !isUnknown && !isOrg) {
    const otherIso = resolveIso(other.country);
    const sameCountry =
      iso2 && otherIso.iso2
        ? iso2 === otherIso.iso2
        : normalize(other.country) === key;

    if (!sameCountry) {
      const alt = titleCase(other.country);
      note = note
        ? `${note} pl8s.com instead records this code as ${alt}.`
        : `dcplates.com records this code as ${displayName(cleanCountry, iso2)}; pl8s.com records it as ${alt}.`;
    }
  }

  byCode.set(row.code, {
    code: row.code,
    status,
    kind: isOrg ? "organization" : "state",
    country: isUnknown ? null : displayName(cleanCountry, iso2),
    iso2: isOrg ? null : (iso2 ?? null),
    ...(note ? { note } : {}),
  });
}

// Rule 2 — codes only pl8s knows about.
for (const code of ["LJ", "SF"]) {
  const row = pl8sByCode.get(code);
  const { iso2 } = resolveIso(row.country);
  byCode.set(code, {
    code,
    status: "unconfirmed",
    kind: "state",
    country: displayName(row.country, iso2),
    iso2: iso2 ?? null,
    note: `Recorded by pl8s.com only; dcplates.com does not list this code.`,
  });
}

// Rule 3 — GM, from dcplates' own country index.
byCode.set("GM", {
  code: "GM",
  status: "unconfirmed",
  kind: "state",
  country: "Türkiye",
  iso2: "TR",
  note:
    "dcplates.com's country index lists Turkey as GM, JK, LG, XF, but its code list shows GN for Turkey. One of GM/GN is a transcription error and no third source breaks the tie.",
});

// Rule 4 — CG is uncorroborated.
const cg = byCode.get("CG");
cg.status = "unconfirmed";
cg.note =
  "dcplates.com's code list assigns CG to the Marshall Islands, but its own country index gives the Marshall Islands to AX alone, and pl8s.com does not list CG. Note the OFM code CG is unrelated to ISO 3166-1 CG (Republic of the Congo).";

function titleCase(s) {
  return s
    .toLowerCase()
    .replace(/\brep\.?\b/g, "Republic")
    .replace(/\busa?r\b/g, "USSR")
    .replace(/\b[a-z]/g, (c) => c.toUpperCase())
    .replace(/\s+/g, " ")
    .trim();
}

// ------------------------------------------------------------------- emit

const codes = [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code));

const counts = codes.reduce((acc, entry) => {
  acc[entry.status] = (acc[entry.status] ?? 0) + 1;
  return acc;
}, {});

const table = {
  schemaVersion: 2,
  complete: true,
  expectedEntries: 214,
  sourceNote:
    "Reconciled from dcplates.com/OFMcodes.htm and pl8s.com/diplo.htm by scripts/build-codes.mjs. Neither source is authoritative: the State Department does not publish OFM code assignments. Regenerate with `npm run build:codes`.",
  caveats: [
    "OFM codes are compiled from observation; not authoritative.",
    "dcplates.com notes that as of early 2015 most of its data was already about 25 years old, dating from when 1984 baseplates were still in use. Many codes have likely been reassigned since.",
    "Codes get reassigned silently (USSR SX->FC 1986, Iraq TS->BZ 1986, South Africa FY->BL 1986).",
    "No OFM code contains the letters E or O, and I and Z never appear in the first position.",
    "Known countries with no recorded code: Kiribati, Liechtenstein, San Marino, Tuvalu.",
  ],
  codes,
};

writeFileSync(OUT, `${JSON.stringify(table, null, 2)}\n`);

console.log(`wrote ${codes.length} codes to data/ofm_codes.json`);
console.log("by status:", counts);
if (unresolved.length) {
  console.warn(`\n${unresolved.length} name(s) with no ISO2 match:`);
  for (const u of unresolved) console.warn(`  ${u}`);
}
