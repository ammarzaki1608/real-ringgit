// Loads the public files the pipeline writes on the 3rd of each month
// (docs/adr/0001-static-site-reads-a-public-forecast-file.md).

import type { ForecastRow } from "./budget";
import type { Scorecard } from "./trackRecord";

const BUCKET = "https://storage.googleapis.com/modular-rush-495414-i2-public/forecasts";

export const FORECAST_URL: string = import.meta.env.VITE_FORECAST_URL ?? `${BUCKET}/latest.json`;
export const SCORECARD_URL: string = import.meta.env.VITE_SCORECARD_URL ?? `${BUCKET}/scorecard.json`;

export interface ForecastFile {
  meta: { version: string; base_date: string; generated_at: string; interval_level: number };
  rows: ForecastRow[];
}

export async function loadForecasts(url = FORECAST_URL): Promise<ForecastFile> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Forecast file returned ${response.status}`);
  const file = (await response.json()) as ForecastFile;
  if (!Array.isArray(file.rows) || file.rows.length === 0) throw new Error("Forecast file has no rows");
  return file;
}

/** The Track record is extra: if it is missing or fails, the page simply leaves it out. */
export async function loadScorecard(url = SCORECARD_URL): Promise<Scorecard | null> {
  try {
    const response = await fetch(url);
    return response.ok ? ((await response.json()) as Scorecard) : null;
  } catch {
    return null;
  }
}
