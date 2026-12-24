"use client";

import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";

export function SignIn() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // The auth library reports failures by returning here with ?error=…
    const code = new URLSearchParams(window.location.search).get("error");
    if (!code) return;
    setError(
      code === "AccessDenied"
        ? "That Google account isn't on the list for this app."
        : "Sign-in didn't finish. Try again.",
    );
  }, []);

  return (
    <div className="space-y-3">
      <button
        onClick={() => void signIn("google", { callbackUrl: "/" })}
        className="tap-target w-full bg-sky-500 text-lg text-white hover:bg-sky-400 active:bg-sky-600"
      >
        Sign in with Google
      </button>
      <p className="text-center text-sm text-neutral-400">
        Needed to read plates from photos.
      </p>
      {error && (
        <p role="alert" className="text-center text-sm text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
