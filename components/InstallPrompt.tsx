"use client";

import { useEffect, useState } from "react";

const DISMISSED_KEY = "diplo.installPromptDismissed";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    if (window.localStorage.getItem(DISMISSED_KEY) === "1") return;

    // Already installed — nothing to prompt.
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (standalone) return;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    // Safari on iOS never fires beforeinstallprompt, so Add to Home Screen has
    // to be explained rather than triggered.
    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    if (isIos && isSafari) setShowIosHint(true);

    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  function dismiss() {
    window.localStorage.setItem(DISMISSED_KEY, "1");
    setDeferred(null);
    setShowIosHint(false);
  }

  if (!deferred && !showIosHint) return null;

  return (
    <aside className="rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Add Diplo to your home screen</p>
          <p className="mt-1 text-xs text-neutral-400">
            {deferred
              ? "Opens full screen and keeps your sightings available offline."
              : "Tap Share, then “Add to Home Screen”."}
          </p>
        </div>
        <button
          onClick={dismiss}
          aria-label="Dismiss install prompt"
          className="shrink-0 rounded-full p-1 text-neutral-500 hover:text-neutral-300"
        >
          ✕
        </button>
      </div>

      {deferred && (
        <button
          onClick={async () => {
            await deferred.prompt();
            await deferred.userChoice;
            dismiss();
          }}
          className="tap-target mt-3 w-full bg-neutral-800 text-sm"
        >
          Install
        </button>
      )}
    </aside>
  );
}
