"use client";

const STORAGE_KEY = "diplo.sightings.v1";

export type Sighting = {
  id: string;
  /** ISO timestamp of when the sighting was saved. */
  date: string;
  /** The two-character OFM country code. */
  code: string;
  /** Status prefix character (D/C/S/A) if the model read one. */
  prefix: string | null;
  /** Resolved country or organization name, or null if unidentified. */
  country: string | null;
  iso2: string | null;
  status: string;
  /** True when the user picked from an ambiguous code's candidate list. */
  resolvedByUser: boolean;
  /** True when the code was typed in. Absent on sightings saved before this existed. */
  enteredByUser?: boolean;
};

export type SortKey = "date" | "country";

function safeParse(raw: string | null): Sighting[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Sighting[]) : [];
  } catch {
    // A corrupted blob shouldn't wipe the tab — return empty and leave the
    // stored value alone so it can be recovered by hand if it ever matters.
    return [];
  }
}

export function loadSightings(): Sighting[] {
  if (typeof window === "undefined") return [];
  return safeParse(window.localStorage.getItem(STORAGE_KEY));
}

function persist(sightings: Sighting[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sightings));
}

export function addSighting(
  sighting: Omit<Sighting, "id" | "date"> & { date?: string },
): Sighting[] {
  const entry: Sighting = {
    ...sighting,
    id: newId(),
    date: sighting.date ?? new Date().toISOString(),
  };
  const next = [entry, ...loadSightings()];
  persist(next);
  return next;
}

export function deleteSighting(id: string): Sighting[] {
  const next = loadSightings().filter((s) => s.id !== id);
  persist(next);
  return next;
}

export function sortSightings(sightings: Sighting[], key: SortKey): Sighting[] {
  const copy = [...sightings];
  if (key === "date") {
    return copy.sort((a, b) => b.date.localeCompare(a.date));
  }
  return copy.sort((a, b) => {
    // Unidentified sightings sort last rather than colliding under "".
    const an = a.country ?? "￿";
    const bn = b.country ?? "￿";
    const byName = an.localeCompare(bn);
    return byName !== 0 ? byName : b.date.localeCompare(a.date);
  });
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
