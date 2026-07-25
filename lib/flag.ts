const REGIONAL_INDICATOR_A = 0x1f1e6;
const LETTER_A = "A".charCodeAt(0);

/**
 * Build a flag emoji from an ISO 3166-1 alpha-2 code by mapping each letter to
 * its regional indicator symbol. Returns null for anything that isn't two
 * ASCII letters — non-state entries (African Union, IMF, World Bank) have no
 * ISO2 and must fall back to an icon rather than rendering garbage.
 */
export function flagEmoji(iso2: string | null | undefined): string | null {
  if (!iso2) return null;
  const code = iso2.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return null;

  return String.fromCodePoint(
    ...[...code].map((c) => REGIONAL_INDICATOR_A + (c.charCodeAt(0) - LETTER_A)),
  );
}
