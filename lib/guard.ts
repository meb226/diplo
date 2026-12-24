import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Protection for the one route that spends money. The site and repo are both
 * public, so without this anyone could run up the Anthropic bill.
 *
 * The passcode is the real gate. The rate limit is a best-effort brake on
 * passcode guessing and runaway clients: it lives in memory, so each serverless
 * instance counts separately and a cold start forgets everything.
 */
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 10;
const MAX_TRACKED = 5_000;

const hits = new Map<string, { count: number; resetAt: number }>();

/** Returns the seconds to wait if this client is over the limit, else null. */
export function rateLimited(request: Request): number | null {
  const now = Date.now();
  // Vercel sets this header itself, so a client can't spoof its way past it.
  const client =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  if (hits.size > MAX_TRACKED) {
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }

  const entry = hits.get(client);
  if (!entry || entry.resetAt <= now) {
    hits.set(client, { count: 1, resetAt: now + WINDOW_MS });
    return null;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS ? Math.ceil((entry.resetAt - now) / 1000) : null;
}

/**
 * The client percent-encodes the passcode because header values can't carry
 * arbitrary characters, so the comparison is made on the encoded form.
 */
export function passcodeMatches(request: Request, expected: string): boolean {
  const given = request.headers.get("x-diplo-passcode") ?? "";
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(given), digest(encodeURIComponent(expected)));
}
