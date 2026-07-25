# Diplo

Spot a diplomatic licence plate in DC, point the phone camera at it, get the
country and flag back, and save the sighting with a date.

The 2nd and 3rd characters of a US OFM diplomatic plate are the country code.
The 1st is the holder's status: `D` diplomat, `C` consular, `S` staff,
`A` non-diplomatic staff.

Next.js 14 (App Router) PWA. Claude vision does the OCR behind a server route,
so the API key never reaches the phone. Sightings live in `localStorage` — no
backend, no auth.

## ⚠️ The code table is incomplete

`data/ofm_codes.json` currently holds **36 of the expected 214 entries**.

The reconciled table described in MIK-3 was not attached to the issue and is not
in this repo. Every entry in the seed file is transcribed from facts stated
explicitly in MIK-3 itself — none are inferred, because OFM codes are
deliberately non-mnemonic and cannot be derived from anything.

Until the real table is dropped in, plates will read correctly but most will
come back as **"unknown code — possibly newly assigned"**. The app says so on
the capture screen rather than pretending otherwise.

To finish the job: replace `data/ofm_codes.json` with the full list in the same
schema, set `"complete": true`, and run `npm run check:codes`.

Two things in the seed file need filling in from the real table:

- `CG` is recorded as ambiguous but MIK-3 never names its candidates.
- `JM`, `QY`, `TJ`, `TK` (discontinued) and `GM`, `LJ`, `SF` (unconfirmed) have
  no assignee recorded in the issue.

## Setup

```bash
npm install
cp .env.local.example .env.local   # then add your Anthropic API key
npm run dev
```

`ANTHROPIC_API_KEY` is read server-side only, by `app/api/identify/route.ts`.
Without it the capture screen returns a clear "not configured" message rather
than failing silently.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production build |
| `npm run icons` | Regenerate the PWA icon set from the plate design |
| `npm run check:codes` | Validate `data/ofm_codes.json` |

Run `check:codes` after touching the code table. It catches duplicates, bad
ISO2 values, ambiguous entries with too few candidates, and organizations that
would wrongly render a flag.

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
