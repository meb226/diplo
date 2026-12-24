"use client";

import { useState } from "react";

/** Shown when the server wants a passcode. The photo is held and retried. */
export function PasscodeForm({
  rejected,
  onSubmit,
  onCancel,
}: {
  rejected: boolean;
  onSubmit: (passcode: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState("");

  return (
    <form
      className="rounded-2xl border border-neutral-800 bg-neutral-900 p-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) onSubmit(value);
      }}
    >
      <label htmlFor="passcode" className="text-lg font-medium">
        Enter your passcode
      </label>
      <p className="mt-1 text-sm text-neutral-400">
        Needed once on this device. Your photo is kept and read straight after.
      </p>
      {rejected && (
        <p role="alert" className="mt-2 text-sm text-rose-300">
          That passcode wasn&apos;t accepted.
        </p>
      )}
      <input
        id="passcode"
        type="password"
        autoComplete="current-password"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="mt-3 min-h-[3.25rem] w-full rounded-2xl border border-neutral-700 bg-neutral-800 px-4 text-base"
      />
      <div className="mt-3 flex gap-3">
        <button
          type="submit"
          disabled={!value.trim()}
          className="tap-target flex-1 bg-sky-500 text-sm text-white disabled:opacity-40"
        >
          Continue
        </button>
        <button type="button" onClick={onCancel} className="tap-target bg-neutral-800 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}
