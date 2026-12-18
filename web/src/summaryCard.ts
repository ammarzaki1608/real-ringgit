// The Summary card: one picture of a household's answer, made to send to someone
// else. It deliberately leaves out income, pay and what the household spends.

import type { Household } from "./budget";
import { monthLabel, rm, signedRm, pct } from "./format";
import { t, type Lang } from "./i18n";

export const SITE = "ammarzaki1608.github.io/real-ringgit";

export interface CardContent {
  context: string;
  figure: string;
  figureLabel: string;
  rate: string;
  rows: { name: string; amount: string; share: number }[];
}

export function cardContent(
  h: Household,
  p: { state: string; horizon: number; income: number; pay_rise: number | null },
  lang: Lang,
): CardContent {
  const base = h.latest_real_date ?? "";
  const increase = h.total_projected_final - h.total_current;
  return {
    context: t(lang, "context", { state: p.state, h: p.horizon }),
    figure: signedRm(increase),
    figureLabel: t(lang, increase < 0 ? "cardLess" : "cardMore", {
      month: monthLabel(base, lang, p.horizon), base: monthLabel(base, lang),
    }),
    rate: t(lang, "cardRate", { rate: pct(h.felt_inflation_pct) }),
    rows: h.pressure
      .filter((x) => x.change_rm > 0)
      .slice(0, 3)
      .map((x) => ({ name: x.name, amount: "+" + rm(x.change_rm), share: Math.round(x.share_pct) })),
  };
}

// ── drawing ─────────────────────────────────────────────────────────────────

const W = 1080, H = 1350, M = 88;
const C = { ink: "#14213D", paper: "#F6F3EC", muted: "#4A5568", rule: "#D8D0BE",
  orange: "#C2620E", orangeText: "#9A4A09", tint: "#F2D9C2" };
const DISPLAY = '"Space Grotesk", "Segoe UI", Arial, sans-serif';
const TEXT = '"Inter", "Segoe UI", Arial, sans-serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function drawCard(card: CardContent, lang: Lang): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`700 200px ${DISPLAY}`), document.fonts.load(`500 40px ${DISPLAY}`),
    document.fonts.load(`500 36px ${TEXT}`), document.fonts.load(`400 30px ${TEXT}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";
  const rule = (y: number) => { ctx.fillStyle = C.rule; ctx.fillRect(M, y, W - 2 * M, 2); };

  ctx.fillStyle = C.ink; ctx.font = `700 44px ${DISPLAY}`;
  ctx.fillText("Real Ringgit", M, 130);
  ctx.fillStyle = C.muted; ctx.font = `400 34px ${TEXT}`;
  ctx.fillText(card.context, M, 196);

  // the one bold element
  ctx.fillStyle = card.figure.startsWith("−") ? "#1F6F6A" : C.orangeText;
  let size = 210;
  ctx.font = `700 ${size}px ${DISPLAY}`;
  while (ctx.measureText(card.figure).width > W - 2 * M && size > 120) ctx.font = `700 ${(size -= 10)}px ${DISPLAY}`;
  ctx.fillText(card.figure, M - 8, 400);

  ctx.fillStyle = C.ink; ctx.font = `500 44px ${DISPLAY}`;
  let y = 480;
  for (const line of wrap(ctx, card.figureLabel, W - 2 * M)) { ctx.fillText(line, M, y); y += 56; }
  ctx.fillStyle = C.muted; ctx.font = `400 34px ${TEXT}`;
  ctx.fillText(card.rate, M, y + 10);

  y += 60; rule(y); y += 76;
  ctx.fillStyle = C.ink; ctx.font = `500 42px ${DISPLAY}`;
  ctx.fillText(t(lang, "pushingTitle"), M, y);
  y += 20;
  for (const row of card.rows) {
    y += 56;
    ctx.fillStyle = C.ink; ctx.font = `500 38px ${TEXT}`;
    ctx.fillText(row.name, M, y);
    ctx.fillStyle = C.orangeText; ctx.font = `700 42px ${DISPLAY}`;
    ctx.textAlign = "right"; ctx.fillText(row.amount, W - M, y); ctx.textAlign = "left";
    y += 22;
    ctx.fillStyle = C.tint; ctx.fillRect(M, y, W - 2 * M, 12);
    ctx.fillStyle = C.orange; ctx.fillRect(M, y, ((W - 2 * M) * row.share) / 100, 12);
    y += 44;
    ctx.fillStyle = C.muted; ctx.font = `400 30px ${TEXT}`;
    ctx.fillText(t(lang, "share", { share: row.share }), M, y);
  }

  rule(H - 170);
  ctx.fillStyle = C.ink; ctx.font = `500 34px ${TEXT}`;
  ctx.fillText(t(lang, "cardCta", { site: SITE }), M, H - 104);
  ctx.fillStyle = C.muted; ctx.font = `400 28px ${TEXT}`;
  ctx.fillText(t(lang, "cardSource"), M, H - 58);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not draw the picture"))), "image/png"));
}

/** Share sheet on phones that can share files; otherwise save the picture. */
export async function shareCard(blob: Blob, lang: Lang): Promise<"shared" | "saved" | "cancelled"> {
  const file = new File([blob], "real-ringgit.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `${t(lang, "shareText")} https://${SITE}/` });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return "saved";
}
