/* Which country's Google to check, guessed from the site (client-safe). Country codes are Google's `gl` values. */

export type Country = { code: string; name: string; lang: string };

/** The countries offered in the picker, most common first after the US. */
export const COUNTRIES: Country[] = [
  { code: "us", name: "United States", lang: "en" },
  { code: "in", name: "India", lang: "en" },
  { code: "gb", name: "United Kingdom", lang: "en" },
  { code: "ca", name: "Canada", lang: "en" },
  { code: "au", name: "Australia", lang: "en" },
  { code: "nz", name: "New Zealand", lang: "en" },
  { code: "ie", name: "Ireland", lang: "en" },
  { code: "sg", name: "Singapore", lang: "en" },
  { code: "ae", name: "United Arab Emirates", lang: "en" },
  { code: "za", name: "South Africa", lang: "en" },
  { code: "ph", name: "Philippines", lang: "en" },
  { code: "my", name: "Malaysia", lang: "en" },
  { code: "pk", name: "Pakistan", lang: "en" },
  { code: "ng", name: "Nigeria", lang: "en" },
  { code: "lk", name: "Sri Lanka", lang: "en" },
  { code: "bd", name: "Bangladesh", lang: "en" },
  { code: "np", name: "Nepal", lang: "en" },
  { code: "de", name: "Germany", lang: "de" },
  { code: "at", name: "Austria", lang: "de" },
  { code: "ch", name: "Switzerland", lang: "de" },
  { code: "fr", name: "France", lang: "fr" },
  { code: "be", name: "Belgium", lang: "fr" },
  { code: "nl", name: "Netherlands", lang: "nl" },
  { code: "es", name: "Spain", lang: "es" },
  { code: "mx", name: "Mexico", lang: "es" },
  { code: "ar", name: "Argentina", lang: "es" },
  { code: "co", name: "Colombia", lang: "es" },
  { code: "it", name: "Italy", lang: "it" },
  { code: "pt", name: "Portugal", lang: "pt" },
  { code: "br", name: "Brazil", lang: "pt" },
  { code: "se", name: "Sweden", lang: "sv" },
  { code: "no", name: "Norway", lang: "no" },
  { code: "dk", name: "Denmark", lang: "da" },
  { code: "fi", name: "Finland", lang: "fi" },
  { code: "pl", name: "Poland", lang: "pl" },
  { code: "tr", name: "Turkey", lang: "tr" },
  { code: "sa", name: "Saudi Arabia", lang: "ar" },
  { code: "jp", name: "Japan", lang: "ja" },
  { code: "kr", name: "South Korea", lang: "ko" },
  { code: "id", name: "Indonesia", lang: "id" },
];

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));
export const countryOf = (code: string): Country => BY_CODE.get(code.toLowerCase()) ?? COUNTRIES[0];
export const isCountry = (code: unknown): code is string => typeof code === "string" && BY_CODE.has(code.toLowerCase());

/** Domain endings that aren't the country code itself. */
const TLD_ALIAS: Record<string, string> = { uk: "gb" };
/** Country-code endings used worldwide as generic ones, so they say nothing about where the site's visitors are. */
const GENERIC_CC = new Set(["co", "io", "ai", "me", "tv", "ly", "fm", "gg", "to", "cc", "ws", "so", "sh"]);

/** Best guess for a site: its country domain ending (example.co.uk → gb, example.in → in), then the region in its
    language tag (en-IN → in), then the United States. */
export function guessCountry(host: string, lang?: string | null): string {
  const tld = host.toLowerCase().replace(/\.$/, "").split(".").pop() ?? "";
  const cc = TLD_ALIAS[tld] ?? tld;
  if (cc.length === 2 && !GENERIC_CC.has(cc) && BY_CODE.has(cc)) return cc;
  const region = lang?.split(/[-_]/)[1]?.toLowerCase();
  if (region && BY_CODE.has(region)) return region;
  return "us";
}
