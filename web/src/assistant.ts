// The assistant: the existing /ask API, woken when someone opens it. It is sent
// the question and the household's summary numbers only: never income, pay or
// spending. The API stores nothing from real users' questions.

import type { Household } from "./budget";
import type { Key } from "./i18n";

export const API_URL: string = import.meta.env.VITE_API_URL ?? "https://inflation-api-lxxpkjdxja-as.a.run.app";
const MAX_QUESTION = 500;
const round2 = (x: number) => Math.round(x * 100) / 100;

export function askBody(question: string, h: Household, p: { state: string; horizon: number }) {
  return {
    question: question.trim().slice(0, MAX_QUESTION),
    state: p.state,
    horizon_months: p.horizon,
    household: {
      horizon_months: p.horizon,
      monthly_increase_rm: round2(h.total_projected_final - h.total_current),
      cost_of_living_rate_pct: round2(h.felt_inflation_pct),
      biggest_pressures: h.pressure
        .filter((x) => x.change_rm > 0)
        .slice(0, 5)
        .map((x) => ({ division: x.div, change_rm: round2(x.change_rm), share_pct: round2(x.share_pct) })),
    },
  };
}

export function errorKey(status: number): Key {
  if (status === 429) return "askTooFast";
  if (status === 0) return "askOffline";
  return "askBusy";
}

/** The API scales to zero; the first request starts it (about 20 seconds). */
export async function wakeAssistant(): Promise<boolean> {
  try {
    const r = await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(60_000) });
    return r.ok;
  } catch {
    return false;
  }
}

export async function ask(body: ReturnType<typeof askBody>): Promise<{ answer: string } | { error: Key }> {
  try {
    const r = await fetch(`${API_URL}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    if (!r.ok) return { error: errorKey(r.status) };
    const data = (await r.json()) as { answer?: string };
    return data.answer ? { answer: data.answer } : { error: "askBusy" };
  } catch {
    return { error: errorKey(0) };
  }
}
