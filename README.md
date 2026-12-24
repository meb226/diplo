# Diplo

Spot a diplomatic licence plate in DC, point the phone camera at it, get the
country and flag back, and save the sighting with a date.

The 2nd and 3rd characters of a US OFM diplomatic plate are the country code.
The 1st is the holder's status: `D` diplomat, `C` consular, `S` staff,
`A` non-diplomatic staff.

Next.js 14 (App Router) PWA. Claude vision does the OCR behind a server route,
so the API key never reaches the phone. Sightings live in `localStorage`, with no
database. Reading a photo needs a Google sign-in.

## The code table

`data/ofm_codes.json` holds all **214 entries** — 199 active, 8 discontinued,
4 unconfirmed, 2 unknown, 1 ambiguous.

It is **generated, not hand-maintained**. `scripts/build-codes.mjs` reconciles
two public hobbyist sources into it, so the result is reproducible and every
judgement call is written down:

| Source | Codes | Role |
| --- | --- | --- |
| [dcplates.com](http://dcplates.com/OFMcodes.htm) | 211 | Base — fuller, newer, carries the `(discontinued)` and `[unknown]` annotations |
| [pl8s.com](https://www.pl8s.com/diplo.htm) | 155 | Cross-check; sole source for `LJ` and `SF` |

```bash
npm run build:codes   # regenerate from data/sources/*.tsv
npm run check:codes   # validate the result
```

Neither source is authoritative — the State Department does not publish OFM
assignments, and dcplates notes that as of 2015 most of its data was already
about 25 years old. Treat every identification as a good guess, not a fact.

### Reconciliation rules

1. dcplates is the base.
2. Codes only pl8s lists (`LJ`, `SF`) are marked `unconfirmed`.
3. `GM` is `unconfirmed`: dcplates' code column says `GN Turkey`, but its own
   country index says "Turkey: **GM**, JK, LG, XF". One is a typo; nothing
   breaks the tie, so both are kept — `GN` active, `GM` unconfirmed.
4. `CG` is `unconfirmed`: dcplates' code column assigns it to the Marshall
   Islands, but its country index gives those to `AX` alone and pl8s omits `CG`.
5. Where the sources name different countries, dcplates wins and the pl8s
   reading is preserved in `note`. Every such conflict lands on a code dcplates
   marks discontinued (`FY`, `TS`, `SX`, `QY`) — consistent with a vacated code
   being reassigned and the two sources catching it at different times.
6. `JM` (Yugoslavia) and `TK` (Netherlands Antilles) are `discontinued`
   alongside the six dcplates annotates, since those polities no longer exist.
7. `YM` is `ambiguous` — dcplates lists it twice, for Hong Kong *and* Moldova.

Country names come from ICU (`Intl.DisplayNames`) via the resolved ISO2, which
also silently corrects the sources' typos ("Ethopia", "St. Ktts", "Maledives").

### Where this differs from MIK-3

MIK-3 predicted 3 unconfirmed / 2 ambiguous; this table has 4 / 1. The single
difference is `CG` — the issue called it ambiguous, but only one candidate
assignee is recoverable from either source, and a one-candidate ambiguity can't
render a picker. Every other count matches the issue exactly.

## Setup

```bash
npm install
cp .env.local.example .env.local   # then add your Anthropic API key
npm run dev
```

`ANTHROPIC_API_KEY` is read server-side only, by `app/api/identify/route.ts`.
Without it the capture screen returns a clear "not configured" message rather
than failing silently.

### Google sign-in

That route is public and costs money per call, so it requires a Google sign-in
from an address in `DIPLO_ALLOWED_EMAILS`. **In production it refuses every
request until all four sign-in variables are set** (see `.env.local.example`);
in development, leaving them blank skips sign-in.

In the [Google Cloud console](https://console.cloud.google.com/apis/credentials),
create an OAuth client of type "Web application" with these redirect URIs:

- `https://diplo-theta.vercel.app/api/auth/callback/google`
- `http://localhost:3000/api/auth/callback/google` (only to test it locally)

A session is a signed cookie lasting 90 days from sign-in, so there is still no
database. Removing an address from the list locks it out as soon as the change is
deployed.

The route also allows 10 requests a minute per IP address, but that count is in
memory and per server instance, so treat it as a brake rather than a guarantee,
and set a spend limit in the Anthropic Console as the backstop.

Typing a code by hand and the Sightings tab need no sign-in.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production build |
| `npm run icons` | Regenerate the PWA icon set from the plate design |
| `npm run build:codes` | Rebuild `data/ofm_codes.json` from `data/sources/` |
| `npm run check:codes` | Validate `data/ofm_codes.json` |

Run `check:codes` after touching the code table. It catches duplicates, bad
ISO2 values, ambiguous entries with too few candidates, organizations that would
wrongly render a flag, and codes that break the OFM series' structural rules
(no `E` or `O`; never `I` or `Z` in the first position).

## Data schema

```jsonc
{
  "code": "AV",              // two uppercase letters
  "status": "active",        // active | discontinued | unconfirmed | ambiguous | unknown
  "kind": "state",           // state | organization
  "country": "Israel",
  "iso2": "IL",              // null for organizations — they get an icon, not a flag
  "note": "…"                // optional, shown under the result
}
```

Ambiguous codes carry a `candidates` array instead of a single country, and the
UI makes the user pick before the sighting can be saved:

```jsonc
{
  "code": "YM",
  "status": "ambiguous",
  "kind": "state",
  "candidates": [
    { "country": "Hong Kong", "iso2": "HK" },
    { "country": "Moldova", "iso2": "MD" }
  ]
}
```

`status: "unknown"` means the table records the code but nobody has worked out
whose it is. A code that isn't in the table at all is reported separately as
"possibly newly assigned" — the two are deliberately not conflated.

## Caveats baked into the data

- OFM codes are compiled from observation; not authoritative.
- The primary source (dcplates.com) admits the data is largely ~25 years old as
  of 2015.
- Codes get reassigned silently: USSR `SX`→`FC` (1986), Iraq `TS`→`BZ` (1986),
  South Africa `FY`→`BL` (1986).
- Six countries have multiple active codes (Israel, Turkey, Mali, Monaco…).
- Kiribati, Liechtenstein, San Marino, and Tuvalu have no recorded code.

## App icon

A stylised OFM plate: navy base, reflective panel, three red stripes, and the
legend **DPL 1** — the lowest-numbered original OFM plate, issued to Soviet
ambassador Anatoly Dobrynin when the system launched in 1984.

## Not in v1

Cross-device sync, CSV/JSON export, map view with geolocation, stats, and
sighting sharing are all v2 (see MIK-3).
