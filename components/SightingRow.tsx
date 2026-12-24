"use client";

import { useRef, useState } from "react";

import { CountryMark } from "@/components/CountryMark";
import type { Sighting } from "@/lib/sightings";

/** How far the row must travel before the swipe counts as a delete. */
const COMMIT_PX = 96;
const MAX_PULL = 128;

export function SightingRow({
  sighting,
  onDelete,
}: {
  sighting: Sighting;
  onDelete: (id: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  // Once a gesture is judged vertical we bow out and let the page scroll.
  const locked = useRef<"none" | "horizontal" | "vertical">("none");

  function onTouchStart(event: React.TouchEvent) {
    const touch = event.touches[0];
    start.current = { x: touch.clientX, y: touch.clientY };
    locked.current = "none";
    setDragging(true);
  }

  function onTouchMove(event: React.TouchEvent) {
    if (!start.current) return;
    const touch = event.touches[0];
    const dx = touch.clientX - start.current.x;
    const dy = touch.clientY - start.current.y;

    if (locked.current === "none") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      locked.current = Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
    }
    if (locked.current === "vertical") return;

    // Left-swipe only; clamp so the row can't be dragged off the screen.
    setOffset(Math.max(-MAX_PULL, Math.min(0, dx)));
  }

  function onTouchEnd() {
    setDragging(false);
    start.current = null;
    if (offset <= -COMMIT_PX) {
      onDelete(sighting.id);
      return;
    }
    setOffset(0);
  }

  const label = sighting.country ?? "Unidentified";

  return (
    <li className="relative overflow-hidden rounded-2xl bg-rose-600">
      <div className="absolute inset-y-0 right-0 flex items-center pr-5 text-sm font-medium text-white">
        Delete
      </div>

      <div
        className="relative flex items-center gap-3 bg-neutral-900 p-4"
        style={{
          transform: `translateX(${offset}px)`,
          transition: dragging ? "none" : "transform 150ms ease-out",
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <CountryMark iso2={sighting.iso2} size="sm" />

        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{label}</p>
          <p className="text-xs text-neutral-400">
            <span className="font-plate tracking-widest">{sighting.code}</span>
            {" · "}
            {formatDate(sighting.date)}
            {sighting.enteredByUser ? " · typed in" : ""}
            {sighting.resolvedByUser ? " · your pick" : ""}
          </p>
        </div>

        {/* Swipe is the primary gesture, but it is touch-only — this keeps the
            row operable with a mouse, a keyboard, or a screen reader. */}
        <button
          onClick={() => onDelete(sighting.id)}
          aria-label={`Delete sighting of ${label} on ${formatDate(sighting.date)}`}
          className="shrink-0 rounded-full p-2 text-neutral-500 hover:text-rose-400
                     focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          ✕
        </button>
      </div>
    </li>
  );
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "unknown date";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
