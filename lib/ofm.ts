import table from "@/data/ofm_codes.json";

export type CodeStatus =
  | "active"
  | "discontinued"
  | "unconfirmed"
  | "ambiguous"
  | "unknown";

export type CodeKind = "state" | "organization";

export type Candidate = {
  country: string;
  iso2: string | null;
};

export type OfmEntry = {
  code: string;
  status: CodeStatus;
  kind: CodeKind;
  country?: string | null;
  iso2?: string | null;
  candidates?: Candidate[];
  note?: string;
};

/**
 * The result of looking a code up. `notInTable` is deliberately distinct from
 * the `unknown` status: `unknown` means the table records the code but nobody
 * has worked out who it belongs to, while `notInTable` means we have never seen
 * it at all — possibly a new assignment. MIK-3 asks that we surface the latter
 * rather than failing.
 */
export type Lookup =
  | { kind: "hit"; entry: OfmEntry }
  | { kind: "notInTable"; code: string };

const ENTRIES = table.codes as OfmEntry[];

const BY_CODE = new Map<string, OfmEntry>(
  ENTRIES.map((entry) => [entry.code.toUpperCase(), entry]),
);

export const tableMeta = {
  complete: table.complete,
  expectedEntries: table.expectedEntries,
  loadedEntries: ENTRIES.length,
  sourceNote: table.sourceNote,
  caveats: table.caveats,
};

export function lookup(rawCode: string): Lookup {
  const code = normalizeCode(rawCode);
  const entry = BY_CODE.get(code);
  return entry ? { kind: "hit", entry } : { kind: "notInTable", code };
}

/** Uppercase and strip anything that isn't A-Z. */
export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, "");
}

export function isValidCode(raw: string): boolean {
  return /^[A-Z]{2}$/.test(normalizeCode(raw));
}

/**
 * First character of an OFM plate is the holder's status, not part of the
 * country code. The country code is characters 2 and 3.
 */
export const STATUS_PREFIX: Record<string, string> = {
  D: "Diplomat",
  C: "Consular",
  S: "Staff",
  A: "Non-diplomatic staff",
};

export function describePrefix(prefix: string | null | undefined): string | null {
  if (!prefix) return null;
  return STATUS_PREFIX[prefix.toUpperCase()] ?? null;
}

/** A hit is only a "clean" identification when it is active and unambiguous. */
export function isCleanHit(lookup: Lookup): boolean {
  return lookup.kind === "hit" && lookup.entry.status === "active";
}

export function allEntries(): OfmEntry[] {
  return ENTRIES;
}
