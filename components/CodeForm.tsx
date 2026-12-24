"use client";

import { useState } from "react";

import { STATUS_PREFIX, isValidCode, normalizeCode } from "@/lib/ofm";

/** Type a plate's letters by hand, to fix a misread or skip the camera. */
export function CodeForm({
  initialPrefix = null,
  initialCode = "",
  onSubmit,
  onCancel,
}: {
  initialPrefix?: string | null;
  initialCode?: string;
  onSubmit: (prefix: string | null, code: string) => void;
  onCancel: () => void;
}) {
  const [prefix, setPrefix] = useState(initialPrefix);
  const [code, setCode] = useState(initialCode);

  return (
    <form
      className="space-y-4 rounded-2xl border border-neutral-800 bg-neutral-900 p-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (isValidCode(code)) onSubmit(prefix, code);
      }}
    >
      <fieldset>
        <legend className="text-sm text-neutral-300">1st letter (optional)</legend>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {Object.entries(STATUS_PREFIX).map(([letter, label]) => (
            <button
              key={letter}
              type="button"
              aria-label={`${letter}, ${label}`}
              aria-pressed={prefix === letter}
              onClick={() => setPrefix(prefix === letter ? null : letter)}
              className={`tap-target px-0 font-plate ${
                prefix === letter ? "bg-sky-500 text-white" : "bg-neutral-800"
              }`}
            >
              {letter}
            </button>
          ))}
        </div>
        {prefix && <p className="mt-2 text-xs text-neutral-400">{STATUS_PREFIX[prefix]}</p>}
      </fieldset>

      <div>
        <label htmlFor="code" className="text-sm text-neutral-300">
          2nd and 3rd letters (country code)
        </label>
        <input
          id="code"
          value={code}
          onChange={(event) => setCode(normalizeCode(event.target.value).slice(0, 2))}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="mt-2 w-full rounded-2xl border border-neutral-700 bg-neutral-800 p-3 text-center
                     font-plate text-3xl tracking-[0.2em]"
        />
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={!isValidCode(code)}
          className="tap-target flex-1 bg-sky-500 text-sm text-white disabled:opacity-40"
        >
          Look up
        </button>
        <button type="button" onClick={onCancel} className="tap-target bg-neutral-800 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}
