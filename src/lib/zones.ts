/** Zone lookup rules shared by the web pages and tests. Mirrors SeasonalRegionBand (ADR-051). */

export const BANDS = [
  { code: 'US-HZ3-5', slug: 'zones-3-5', label: '3a–5b', first: 3, last: 5 },
  { code: 'US-HZ6-7', slug: 'zones-6-7', label: '6a–7b', first: 6, last: 7 },
  { code: 'US-HZ8-9', slug: 'zones-8-9', label: '8a–9b', first: 8, last: 9 },
  { code: 'US-HZ10-11', slug: 'zones-10-11', label: '10a–11b', first: 10, last: 11 },
] as const;

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

/** 1a through 13b. */
export const ZONES = Array.from({ length: 13 }, (_, i) => [`${i + 1}a`, `${i + 1}b`]).flat();

/** The calendar band for a zone such as "7b", or undefined when there is none. */
export function bandFor(zone: string) {
  const number = parseInt(zone, 10);
  return BANDS.find((band) => number >= band.first && number <= band.last);
}

/** Five digits, or ZIP+4. Returns the five-digit ZIP, or undefined when it is not one. */
export function parseZip(input: string): string | undefined {
  return /^(\d{5})(?:-?\d{4})?$/.exec(input.trim())?.[1];
}

/** "03/30" → "March 30"; undefined when there is no usable date. */
export function monthDay(value: string | undefined): string | undefined {
  const match = /^(\d{2})\/(\d{2})$/.exec(value ?? '');
  const month = match && MONTHS[Number(match[1]) - 1];
  return month ? `${month} ${Number(match![2])}` : undefined;
}

export type Lookup =
  | { status: 'invalid' }
  | { status: 'unknown'; zip: string }
  | { status: 'unavailable'; zip: string }
  | { status: 'found'; zip: string; zone: string; lastSpring?: string; firstAutumn?: string };

/**
 * Looks up a ZIP in the file for its first three digits, so the full ZIP is never sent.
 * `unknown`: not in the data. `unavailable`: the file could not be loaded; try again.
 */
export async function lookupZip(input: string, fetcher: (url: string) => Promise<Response>): Promise<Lookup> {
  const zip = parseZip(input);
  if (!zip) return { status: 'invalid' };
  try {
    const response = await fetcher(`/data/zip/${zip.slice(0, 3)}.json`);
    if (response.status === 404) return { status: 'unknown', zip };
    if (!response.ok) return { status: 'unavailable', zip };
    const row: string[] | undefined = (await response.json())[zip];
    if (!row) return { status: 'unknown', zip };
    return { status: 'found', zip, zone: row[0], lastSpring: monthDay(row[1]), firstAutumn: monthDay(row[2]) };
  } catch {
    return { status: 'unavailable', zip };
  }
}
