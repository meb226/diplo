"use client";

import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";

import { CodeForm } from "@/components/CodeForm";
import { CountryMark } from "@/components/CountryMark";
import { SignIn } from "@/components/SignIn";
import { StatusBadge } from "@/components/StatusBadge";
import type { Access } from "@/lib/auth";
import { describePrefix, lookup, type Candidate, type Lookup } from "@/lib/ofm";
import { resizeForUpload } from "@/lib/resizeImage";
import { addSighting } from "@/lib/sightings";

type Reading = {
  plateVisible: boolean;
  code: string | null;
  prefix: string | null;
  fullReading: string;
  confidence: number;
  /** The user typed the code, so the model's confidence no longer applies. */
  enteredByUser: boolean;
};

type Phase =
  | { kind: "idle" }
  | { kind: "working"; label: string }
  | { kind: "error"; message: string }
  | { kind: "result"; reading: Reading; lookup: Lookup | null };

export function Capture() {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [chosen, setChosen] = useState<Candidate | null>(null);
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(false);
  const [access, setAccess] = useState<Access | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // If the check itself fails (offline, say) keep showing the camera button:
    // the server enforces access anyway, and will say what's wrong.
    fetch("/api/access")
      .then((response) => (response.ok ? response.json() : null))
      .then(setAccess)
      .catch(() => {});
  }, []);

  function reset() {
    setPhase({ kind: "idle" });
    setChosen(null);
    setSaved(false);
    setEditing(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleFile(file: File) {
    setChosen(null);
    setSaved(false);
    setEditing(false);
    setPhase({ kind: "working", label: "Preparing photo…" });

    const photo = await resizeForUpload(file);

    setPhase({ kind: "working", label: "Reading the plate…" });

    const body = new FormData();
    body.append("image", photo);

    let response: Response;
    try {
      response = await fetch("/api/identify", { method: "POST", body });
    } catch {
      setPhase({
        kind: "error",
        message: "Couldn't reach the server. Check your connection and try again.",
      });
      return;
    }

    let payload: any;
    try {
      payload = await response.json();
    } catch {
      setPhase({ kind: "error", message: "The server sent back something unreadable." });
      return;
    }

    if (payload?.error === "sign_in_required") {
      setAccess({ status: "signed_out" });
      setPhase({
        kind: "error",
        message: "Your sign-in has expired. Sign in, then take the photo again.",
      });
      return;
    }

    if (!response.ok) {
      setPhase({
        kind: "error",
        message: payload?.message ?? "Couldn't read that plate. Try again.",
      });
      return;
    }

    const reading: Reading = {
      plateVisible: Boolean(payload.plateVisible),
      code: payload.code ?? null,
      prefix: payload.prefix ?? null,
      fullReading: payload.fullReading ?? "",
      confidence: typeof payload.confidence === "number" ? payload.confidence : 0,
      enteredByUser: false,
    };

    setPhase({
      kind: "result",
      reading,
      lookup: reading.code ? lookup(reading.code) : null,
    });
  }

  function enterCode(prefix: string | null, code: string) {
    const previous = phase.kind === "result" ? phase.reading : null;
    setEditing(false);
    // Submitting the camera's own reading unchanged isn't a correction.
    if (previous?.code === code && previous.prefix === prefix) return;

    setChosen(null);
    setSaved(false);
    setPhase({
      kind: "result",
      reading: {
        plateVisible: true,
        code,
        prefix,
        fullReading: previous?.fullReading ?? "",
        confidence: 0,
        enteredByUser: true,
      },
      lookup: lookup(code),
    });
  }

  function save() {
    if (phase.kind !== "result" || !phase.reading.code) return;

    const entry = phase.lookup?.kind === "hit" ? phase.lookup.entry : null;
    const resolved = chosen;

    addSighting({
      code: phase.reading.code,
      prefix: phase.reading.prefix,
      country: resolved?.country ?? entry?.country ?? null,
      iso2: resolved?.iso2 ?? entry?.iso2 ?? null,
      status: entry?.status ?? "notInTable",
      resolvedByUser: resolved !== null,
      enteredByUser: phase.reading.enteredByUser,
    });
    setSaved(true);
  }

  const working = phase.kind === "working";

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Diplo</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Point the camera at a diplomatic plate.
        </p>
      </header>

      {access?.status === "signed_out" ? (
        <SignIn />
      ) : (
        <label
          className={`tap-target w-full cursor-pointer bg-sky-500 text-lg text-white
            hover:bg-sky-400 active:bg-sky-600 ${working ? "pointer-events-none opacity-60" : ""}`}
        >
          {working ? phase.label : "Spot a Plate"}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            disabled={working}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
        </label>
      )}

      {editing && (
        <CodeForm
          initialPrefix={phase.kind === "result" ? phase.reading.prefix : null}
          initialCode={phase.kind === "result" ? (phase.reading.code ?? "") : ""}
          onSubmit={enterCode}
          onCancel={() => setEditing(false)}
        />
      )}

      {!editing && (phase.kind === "idle" || phase.kind === "error") && (
        <button
          onClick={() => setEditing(true)}
          className="tap-target w-full text-sm text-neutral-300"
        >
          Type a code instead
        </button>
      )}

      {!editing && phase.kind === "error" && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
          <p className="text-sm text-rose-200">{phase.message}</p>
          <button onClick={reset} className="tap-target mt-3 bg-neutral-800 text-sm">
            Try again
          </button>
        </div>
      )}

      {!editing && phase.kind === "result" && (
        <ResultCard
          reading={phase.reading}
          lookup={phase.lookup}
          chosen={chosen}
          onChoose={setChosen}
          onEdit={() => setEditing(true)}
          onSave={save}
          saved={saved}
          onReset={reset}
        />
      )}

      {access?.status === "ok" && access.email && (
        <p className="text-center text-xs text-neutral-500">
          {access.email}
          {" · "}
          <button
            onClick={() => void signOut({ callbackUrl: "/" })}
            className="px-1 py-2 underline"
          >
            Sign out
          </button>
        </p>
      )}
    </div>
  );
}

function ResultCard({
  reading,
  lookup: result,
  chosen,
  onChoose,
  onEdit,
  onSave,
  saved,
  onReset,
}: {
  reading: Reading;
  lookup: Lookup | null;
  chosen: Candidate | null;
  onChoose: (candidate: Candidate) => void;
  onEdit: () => void;
  onSave: () => void;
  saved: boolean;
  onReset: () => void;
}) {
  if (!reading.plateVisible || !reading.code || !result) {
    return (
      <section className="rounded-2xl border border-neutral-800 bg-neutral-900 p-5">
        <h2 className="text-lg font-medium">No plate read</h2>
        <p className="mt-2 text-sm text-neutral-400">
          {reading.plateVisible
            ? "A plate was visible but the country code wasn't legible."
            : "No OFM diplomatic plate found in that photo."}
        </p>
        {reading.fullReading && (
          <p className="mt-2 font-plate text-sm text-neutral-500">
            Read: {reading.fullReading}
          </p>
        )}
        <div className="mt-4 flex gap-3">
          <button onClick={onEdit} className="tap-target flex-1 bg-sky-500 text-sm text-white">
            Type the code
          </button>
          <button onClick={onReset} className="tap-target flex-1 bg-neutral-800 text-sm">
            Try another photo
          </button>
        </div>
      </section>
    );
  }

  const entry = result.kind === "hit" ? result.entry : null;
  const status = entry?.status ?? "notInTable";
  const ambiguous = entry?.status === "ambiguous";
  const candidates = entry?.candidates ?? [];
  const prefixLabel = describePrefix(reading.prefix);

  // An ambiguous code with candidates needs the user's pick before it means
  // anything. One with an empty candidate list can't be resolved at all.
  const needsChoice = ambiguous && candidates.length > 1 && !chosen;
  const display = chosen ?? (entry?.country ? { country: entry.country, iso2: entry.iso2 ?? null } : null);

  return (
    <section className="space-y-4 rounded-2xl border border-neutral-800 bg-neutral-900 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-plate text-3xl tracking-[0.2em]">{reading.code}</p>
          {prefixLabel && (
            <p className="mt-1 text-xs uppercase tracking-wide text-neutral-500">
              {reading.prefix} · {prefixLabel}
            </p>
          )}
        </div>
        <StatusBadge status={status} />
      </div>

      {needsChoice ? (
        <div>
          <p className="text-sm text-neutral-300">
            This code is recorded for more than one place. Which did you see?
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {candidates.map((candidate) => (
              <button
                key={`${candidate.country}-${candidate.iso2}`}
                onClick={() => onChoose(candidate)}
                aria-label={`This plate was ${candidate.country}`}
                className="flex flex-col items-center gap-2 rounded-2xl border border-neutral-700
                           bg-neutral-800 p-4 transition-colors hover:border-sky-500 active:bg-neutral-700"
              >
                <CountryMark iso2={candidate.iso2} />
                <span className="text-sm">{candidate.country}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <CountryMark iso2={display?.iso2} />
          <div>
            <p className="text-xl font-medium">
              {display?.country ?? "Unidentified"}
            </p>
            <p className="text-sm text-neutral-400">{explain(result, chosen !== null)}</p>
          </div>
        </div>
      )}

      {entry?.note && !needsChoice && (
        <p className="rounded-xl bg-neutral-800/60 p-3 text-xs text-neutral-400">
          {entry.note}
        </p>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-neutral-500">
          {reading.enteredByUser
            ? "You typed this code"
            : `Confidence ${Math.round(reading.confidence * 100)}%`}
          {reading.fullReading
            ? ` · ${reading.enteredByUser ? "camera read" : "read"} “${reading.fullReading}”`
            : ""}
        </p>
        {!saved && (
          <button
            onClick={onEdit}
            className="tap-target shrink-0 px-2 text-sm text-sky-400"
          >
            Fix code
          </button>
        )}
      </div>

      <div className="flex gap-3">
        {saved ? (
          <button onClick={onReset} className="tap-target flex-1 bg-emerald-600 text-sm">
            Saved — spot another
          </button>
        ) : (
          <>
            <button
              onClick={onSave}
              disabled={needsChoice}
              className="tap-target flex-1 bg-sky-500 text-sm text-white disabled:opacity-40"
            >
              Save sighting
            </button>
            <button onClick={onReset} className="tap-target bg-neutral-800 text-sm">
              Discard
            </button>
          </>
        )}
      </div>
    </section>
  );
}

function explain(result: Lookup, userResolved: boolean): string {
  if (result.kind === "notInTable") {
    return "Unknown code — possibly newly assigned.";
  }
  switch (result.entry.status) {
    case "active":
      return "Currently assigned.";
    case "discontinued":
      return "This code is no longer issued.";
    case "unconfirmed":
      return "Recorded, but never confirmed.";
    case "ambiguous":
      return userResolved
        ? "You picked this from the recorded candidates."
        : "Recorded for more than one place, and the candidates aren't listed.";
    case "unknown":
      return "In the table, but nobody has worked out whose it is.";
  }
}
