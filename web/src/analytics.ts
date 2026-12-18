// Anonymous counts with GoatCounter (no cookies, nothing personal). Only the
// page path and three named events are sent, never the address's query string,
// which holds the household's spending. Off until VITE_GOATCOUNTER is set.

const ENDPOINT: string = import.meta.env.VITE_GOATCOUNTER ?? "";

export type CountedEvent = "budget-saved" | "summary-shared" | "returned-after-update";

export function countUrl(endpoint: string, path: string, event: boolean, rnd = Math.random()): string {
  const q = new URLSearchParams({ p: path, e: String(event), rnd: String(rnd) });
  return `${endpoint}?${q}`;
}

function send(path: string, event: boolean): void {
  if (!ENDPOINT || location.hostname === "localhost") return;
  try {
    // an image request: no script from another site runs on the page
    new Image().src = countUrl(ENDPOINT, path, event);
  } catch { /* counting is never worth breaking the page */ }
}

export const countVisit = () => send(location.pathname, false);
export const countEvent = (name: CountedEvent) => send(name, true);

/** Someone who saw an earlier forecast update has come back to a newer one. */
export function isReturnAfterUpdate(lastSeenVersion: string | null, currentVersion: string): boolean {
  return lastSeenVersion !== null && lastSeenVersion !== currentVersion;
}

const SEEN = "rr-seen-version";

/** Call once the forecasts load: counts a return after an update, then remembers this one. */
export function noteForecastVersion(version: string): void {
  try {
    if (isReturnAfterUpdate(localStorage.getItem(SEEN), version)) countEvent("returned-after-update");
    localStorage.setItem(SEEN, version);
  } catch { /* storage blocked */ }
}
