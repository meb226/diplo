import { flagEmoji } from "@/lib/flag";

/**
 * Renders a flag when the entry maps to a country, and a neutral glyph when it
 * doesn't — non-state codes (African Union, IMF, World Bank, international
 * organization staff) have no ISO2 and therefore no flag.
 */
export function CountryMark({
  iso2,
  size = "lg",
}: {
  iso2: string | null | undefined;
  size?: "sm" | "lg";
}) {
  const flag = flagEmoji(iso2);
  const className = size === "lg" ? "text-5xl leading-none" : "text-2xl leading-none";

  if (flag) {
    return (
      <span className={className} role="img" aria-hidden="true">
        {flag}
      </span>
    );
  }

  return (
    <span
      className={`${className} text-neutral-500`}
      role="img"
      aria-label="No flag — not a country"
    >
      ⛭
    </span>
  );
}
