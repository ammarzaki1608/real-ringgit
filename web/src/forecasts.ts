// Loads the public forecast file the pipeline writes on the 3rd of each month
// (docs/adr/0001-static-site-reads-a-public-forecast-file.md).

import type { ForecastRow } from "./budget";

export const FORECAST_URL: string =
  import.meta.env.VITE_FORECAST_URL ??
  "https://storage.googleapis.com/modular-rush-495414-i2-public/forecasts/latest.json";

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
