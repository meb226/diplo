"use client";

import { useEffect, useMemo, useState } from "react";

import { SightingRow } from "@/components/SightingRow";
import {
  deleteSighting,
  loadSightings,
  sortSightings,
  type Sighting,
  type SortKey,
} from "@/lib/sightings";

export function SightingsList() {
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [sort, setSort] = useState<SortKey>("date");
  // localStorage is unavailable during SSR, so the first paint is empty and we
  // hydrate on mount. Tracking that explicitly avoids flashing "no sightings".
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setSightings(loadSightings());
    setLoaded(true);
  }, []);

  const sorted = useMemo(() => sortSightings(sightings, sort), [sightings, sort]);

  const countries = useMemo(
    () => new Set(sightings.map((s) => s.country).filter(Boolean)).size,
    [sightings],
  );

  return (
    <div className="space-y-5">
      <header className="flex items-baseline justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Sightings</h1>
        {loaded && sightings.length > 0 && (
          <p className="text-sm text-neutral-400">
            {sightings.length} · {countries} {countries === 1 ? "place" : "places"}
          </p>
        )}
      </header>

      {loaded && sightings.length > 0 && (
        <div
          role="group"
          aria-label="Sort sightings"
          className="flex gap-2 rounded-full bg-neutral-900 p-1"
        >
          {(["date", "country"] as const).map((key) => (
            <button
              key={key}
              onClick={() => setSort(key)}
              aria-pressed={sort === key}
              className={`flex-1 rounded-full py-2 text-sm capitalize transition-colors ${
                sort === key ? "bg-neutral-700 text-white" : "text-neutral-400"
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      )}

      {!loaded ? null : sightings.length === 0 ? (
        <p className="rounded-2xl border border-neutral-800 bg-neutral-900 p-6 text-center text-sm text-neutral-400">
          Nothing spotted yet. Photograph a plate on the Spot tab.
        </p>
      ) : (
        <>
          <ul className="space-y-2">
            {sorted.map((sighting) => (
              <SightingRow
                key={sighting.id}
                sighting={sighting}
                onDelete={(id) => setSightings(deleteSighting(id))}
              />
            ))}
          </ul>
          <p className="text-center text-xs text-neutral-600">
            Swipe a row left to delete.
          </p>
        </>
      )}
    </div>
  );
}
