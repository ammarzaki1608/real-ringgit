import { useEffect, useMemo, useState, type ReactNode } from "react";
import { householdForecast, resultsFromRows, salaryCheck, type Household } from "./budget";
import { CATEGORY_NAMES, CATEGORY_SHORT, DIVISIONS, HORIZONS, STATES } from "./data";
import { loadForecasts, loadScorecard, type ForecastFile } from "./forecasts";
import { monthLabel, pct, rm } from "./format";
import { initialLang, rememberLang, t, type Lang } from "./i18n";
import {
  MAX_CATEGORY, MAX_INCOME, profileToSearch, startingProfile, typicalSpending, type Profile,
} from "./profile";
import { summariseTrackRecord, type TrackRecord } from "./trackRecord";
import { cardContent, drawCard, shareCard } from "./summaryCard";
import { countEvent, countVisit, noteForecastVersion } from "./analytics";
import { ask, askBody, wakeAssistant } from "./assistant";
import type { Key } from "./i18n";

type Load = { status: "loading" } | { status: "error" } | { status: "ready"; file: ForecastFile };

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [profile, setProfile] = useState<Profile>(() => startingProfile(window.location.search, keptProfile())[0]);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [track, setTrack] = useState<TrackRecord | null>(null);

  useEffect(() => {
    countVisit();
    loadForecasts()
      .then((file) => { setLoad({ status: "ready", file }); noteForecastVersion(file.meta.version); })
      .catch(() => setLoad({ status: "error" }));
    loadScorecard().then((card) => setTrack(summariseTrackRecord(card)));
  }, []);

  // The Saved link: every change is written into the address, so the link is the save.
  useEffect(() => {
    const search = profileToSearch(profile);
    window.history.replaceState(null, "", search);
    keepProfile(search);
  }, [profile]);

  useEffect(() => {
    document.documentElement.lang = lang;
    rememberLang(lang);
  }, [lang]);

  const household = useMemo(() => {
    if (load.status !== "ready") return null;
    const results = resultsFromRows(load.file.rows, profile.state, profile.horizon);
    return householdForecast(results, profile.spending, profile.income, profile.horizon, CATEGORY_SHORT[lang]);
  }, [load, profile, lang]);

  return (
    <div className="page">
      <header className="top">
        <span className="brand">Real Ringgit</span>
        <LangSwitch lang={lang} onChange={setLang} />
      </header>

      <main>
        {load.status === "loading" && <p className="status" role="status">{t(lang, "loading")}</p>}
        {load.status === "error" && (
          <div className="status" role="alert">
            <p>{t(lang, "loadError")}</p>
            <button type="button" className="button" onClick={() => window.location.reload()}>{t(lang, "reload")}</button>
          </div>
        )}
        {load.status === "ready" && (
          <>
            <p className="context">
              {t(lang, "context", { state: profile.state, h: profile.horizon })}{" "}
              <a href="#details">{t(lang, "change")}</a>
            </p>
            {household ? (
              <Answer household={household} profile={profile} lang={lang} updated={updatedLine(load.file, lang)} />
            ) : (
              <p className="status">{t(lang, "empty")}</p>
            )}
            {track && <Track track={track} lang={lang} />}
            {household && <Assistant household={household} profile={profile} lang={lang} />}
            <Details profile={profile} onChange={setProfile} lang={lang} />
            <Footer lang={lang} />
          </>
        )}
      </main>
    </div>
  );
}

// Also kept on the phone, because an app opened from the home screen starts without the link.
const KEPT = "rr-profile";
function keptProfile(): string | null {
  try { return localStorage.getItem(KEPT); } catch { return null; }
}
function keepProfile(search: string): void {
  try { localStorage.setItem(KEPT, search); } catch { /* the link still holds it */ }
}

function LangSwitch({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div className="lang" role="group" aria-label={t(lang, "langLabel")}>
      {(["en", "ms"] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => onChange(l)}>
          {l === "en" ? "EN" : "BM"}
        </button>
      ))}
    </div>
  );
}

function Answer({ household: h, profile, lang, updated }: {
  household: Household; profile: Profile; lang: Lang; updated: string;
}) {
  const base = h.latest_real_date ?? "";
  const endMonth = monthLabel(base, lang, profile.horizon);
  const increase = h.total_projected_final - h.total_current;
  const rising = h.pressure.filter((p) => p.change_rm > 0);
  const top = rising.slice(0, 3);
  const rest = rising.slice(3);
  const falling = h.pressure.filter((p) => p.change_rm < 0).map((p) => p.name);
  const pay = salaryCheck(h.personal_past_12m_pct, profile.pay_rise, profile.income, h.total_current, h.total_projected_final);

  return (
    <>
      <section className="answer" aria-live="polite">
        <h1>
          <span className="lead">{t(lang, "lead", { month: endMonth })}</span>{" "}
          <span key={Math.round(increase)} className={`figure ${increase < 0 ? "down" : "up"}`}>
            {t(lang, increase < 0 ? "less" : "more", { rm: rm(increase) })}
          </span>{" "}
          <span className="lead">{t(lang, "tail", { base: monthLabel(base, lang) })}</span>
        </h1>
        <p>
          {t(lang, "totals", {
            now: rm(h.total_current), then: rm(h.total_projected_final), rate: pct(h.felt_inflation_pct),
          })}
        </p>
        <p className="muted">
          {t(lang, "range", { lo: rm(h.total_projected_low), hi: rm(h.total_projected_high) })}
        </p>
        <p className="updated">{updated}</p>
      </section>

      <section className="block">
        <h2>{t(lang, "pushingTitle")}</h2>
        {top.length === 0 ? (
          <p>{t(lang, "noneRising")}</p>
        ) : (
          <ul className="pressure">
            {top.map((p) => (
              <li key={p.div}>
                <span className="name">{p.name}</span>
                <span className="amount">+{rm(p.change_rm)}</span>
                <span className="bar" aria-hidden="true"><span style={{ width: `${p.share_pct}%` }} /></span>
                <span className="share">{t(lang, "share", { share: Math.round(p.share_pct) })}</span>
              </li>
            ))}
          </ul>
        )}
        {rest.length > 0 && (
          <p className="muted">
            {t(lang, "others", { n: rest.length, rm: rm(rest.reduce((s, p) => s + p.change_rm, 0)) })}
          </p>
        )}
        {falling.length > 0 && <p className="fine">{t(lang, "cheaper", { names: falling.join(", ") })}</p>}
        <p>{t(lang, "totalExtra", { h: profile.horizon, rm: rm(h.cumulative_extra_rm) })}</p>
        <ShareButton household={h} profile={profile} lang={lang} />
      </section>

      <section className="block">
        <h2>{t(lang, "payTitle")}</h2>
        {pay.real_change_pts !== null && profile.pay_rise !== null && h.personal_past_12m_pct !== null ? (
          <p className={pay.real_change_pts >= 0 ? "fine" : "pressure-text"}>
            {t(lang, pay.real_change_pts >= 0 ? "payAhead" : "payBehind", {
              pay: pct(profile.pay_rise), cost: pct(h.personal_past_12m_pct), pts: Math.abs(pay.real_change_pts).toFixed(1),
            })}
          </p>
        ) : (
          <p className="muted">{t(lang, "payMissing")}</p>
        )}
        {pay.needed_raise_rm !== null && pay.needed_raise_rm > 0 && profile.income > 0 && (
          <p>{t(lang, "neededRaise", { rm: rm(pay.needed_raise_rm), month: endMonth })}</p>
        )}
      </section>
    </>
  );
}

function ShareButton({ household, profile, lang }: { household: Household; profile: Profile; lang: Lang }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function share() {
    setBusy(true);
    try {
      const blob = await drawCard(cardContent(household, profile, lang), lang);
      const outcome = await shareCard(blob, lang);
      if (outcome !== "cancelled") { setDone(true); countEvent("summary-shared"); }
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="share">
      <button type="button" className="button" onClick={share} disabled={busy}>{t(lang, "shareCard")}</button>
      <p className="muted small">{done ? t(lang, "shared") : t(lang, "shareCardNote")}</p>
    </div>
  );
}

type Message = { from: "you" | "assistant"; text: string };

function Assistant({ household, profile, lang }: { household: Household; profile: Profile; lang: Lang }) {
  const [stage, setStage] = useState<"closed" | "waking" | "failed" | "ready">("closed");
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const top = household.pressure.find((x) => x.change_rm > 0)?.name;

  async function open() {
    setStage("waking");
    setStage((await wakeAssistant()) ? "ready" : "failed");
  }

  async function send(text: string) {
    if (!text.trim() || pending) return;
    setPending(true); setError(null);
    setMessages((m) => [...m, { from: "you", text: text.trim() }]);
    setQuestion("");
    const result = await ask(askBody(text, household, profile));
    if ("answer" in result) {
      setMessages((m) => [...m, { from: "assistant", text: result.answer.replace(/\*\*/g, "") }]);
    } else {
      setError(result.error);
    }
    setPending(false);
  }

  return (
    <section className="block assistant" aria-labelledby="ask-title">
      <h2 id="ask-title">{t(lang, "askTitle")}</h2>
      <p className="muted">{t(lang, "askIntro")}</p>
      {stage === "closed" && <button type="button" className="button" onClick={open}>{t(lang, "askOpen")}</button>}
      {stage === "waking" && <p role="status">{t(lang, "askWaking")}</p>}
      {stage === "failed" && (
        <>
          <p role="alert">{t(lang, "askWakeFailed")}</p>
          <button type="button" className="button" onClick={open}>{t(lang, "askOpen")}</button>
        </>
      )}
      {stage === "ready" && (
        <>
          <div className="messages" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={`message ${m.from}`}>
                <span className="who">{t(lang, m.from === "you" ? "askYou" : "askAssistant")}</span>
                <p>{m.text}</p>
              </div>
            ))}
            {pending && <p className="muted" role="status">{t(lang, "askThinking")}</p>}
            {error && <p className="pressure-text" role="alert">{t(lang, error)}</p>}
          </div>
          {messages.length === 0 && (
            <div className="examples">
              {top && (
                <button type="button" className="link-button" onClick={() => send(t(lang, "askExample1", { name: top.toLowerCase() }))}>
                  {t(lang, "askExample1", { name: top.toLowerCase() })}
                </button>
              )}
              <button type="button" className="link-button" onClick={() => send(t(lang, "askExample2"))}>
                {t(lang, "askExample2")}
              </button>
            </div>
          )}
          <form className="ask-form" onSubmit={(e) => { e.preventDefault(); send(question); }}>
            <label htmlFor="question">{t(lang, "askLabel")}</label>
            <div className="ask-row">
              <input id="question" type="text" maxLength={500} value={question} autoComplete="off"
                onChange={(e) => setQuestion(e.target.value)} />
              <button type="submit" className="button" disabled={pending || !question.trim()}>{t(lang, "askSend")}</button>
            </div>
          </form>
          <p className="muted small">{t(lang, "askPrivacy")}</p>
        </>
      )}
    </section>
  );
}

function NumberField({ id, label, value, max, onChange, allowEmpty = false, step = 1 }: {
  id: string; label: ReactNode; value: number | null; max: number; step?: number;
  allowEmpty?: boolean; onChange: (v: number | null) => void;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id} type="number" inputMode="decimal" min={allowEmpty ? -50 : 0} max={max} step={step}
        value={value ?? ""}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") return onChange(allowEmpty ? null : 0);
          const n = Number(raw);
          if (Number.isFinite(n)) onChange(Math.min(max, allowEmpty ? n : Math.max(0, Math.round(n))));
        }}
      />
    </div>
  );
}

function Details({ profile, onChange, lang }: { profile: Profile; onChange: (p: Profile) => void; lang: Lang }) {
  const [copied, setCopied] = useState(false);
  const set = (patch: Partial<Profile>) => { setCopied(false); onChange({ ...profile, ...patch }); };
  const total = DIVISIONS.reduce((s, d) => s + (profile.spending[d] ?? 0), 0);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      countEvent("budget-saved");
    } catch { /* the address bar still holds the link */ }
  }

  return (
    <section id="details" className="block details">
      <h2>{t(lang, "detailsTitle")}</h2>
      <p className="muted">{t(lang, "privacy")}</p>

      <div className="field">
        <label htmlFor="state">{t(lang, "state")}</label>
        <select id="state" value={profile.state} onChange={(e) => set({ state: e.target.value })}>
          {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <fieldset className="field">
        <legend>{t(lang, "horizon")}</legend>
        <div className="segments">
          {HORIZONS.map((h) => (
            <label key={h} className={profile.horizon === h ? "on" : ""}>
              <input type="radio" name="horizon" value={h} checked={profile.horizon === h}
                onChange={() => set({ horizon: h })} />
              {t(lang, "months", { n: h })}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="pair">
        <NumberField id="income" label={t(lang, "income")} value={profile.income} max={MAX_INCOME}
          onChange={(v) => set({ income: v ?? 0 })} />
        <NumberField id="payrise" step={0.5} allowEmpty max={100}
          label={<>{t(lang, "payRise")} <span className="muted">{t(lang, "optional")}</span></>}
          value={profile.pay_rise} onChange={(v) => set({ pay_rise: v })} />
      </div>

      <h3>{t(lang, "spendTitle")}</h3>
      <button type="button" className="link-button" onClick={() => set({ spending: typicalSpending(profile.state) })}>
        {t(lang, "useTypical", { state: profile.state })}
      </button>
      <div className="spending">
        {DIVISIONS.map((d) => (
          <NumberField key={d} id={`sp-${d}`} label={CATEGORY_NAMES[lang][d]} value={profile.spending[d] ?? 0}
            max={MAX_CATEGORY} onChange={(v) => set({ spending: { ...profile.spending, [d]: v ?? 0 } })} />
        ))}
        <div className="field total">
          <span>{t(lang, "total")}</span>
          <span>{rm(total)}</span>
        </div>
      </div>

      <button type="button" className="button" onClick={copyLink}>{t(lang, "copyLink")}</button>
      {copied && <p className="fine" role="status">{t(lang, "copied")}</p>}
    </section>
  );
}

/** "Updated 3 Dec 2026 with DOSM prices up to Oct 2026. Next update around 3 Jan 2027." */
function updatedLine(file: ForecastFile, lang: Lang): string {
  const day = file.meta.generated_at.slice(0, 10);
  return t(lang, "updated", {
    updated: `${Number(day.slice(8, 10))} ${monthLabel(day, lang)}`,
    base: monthLabel(file.meta.base_date, lang),
    next: monthLabel(day, lang, 1),
  });
}

function Track({ track, lang }: { track: TrackRecord; lang: Lang }) {
  return (
    <section className="block">
      <h2>{t(lang, "trackTitle")}</h2>
      <p className="muted">{t(lang, "trackIntro", { n: track.scored.toLocaleString("en-MY"), m: track.months })}</p>
      {track.horizons.map((x) => (
        <div key={x.h} className="track">
          <h3>{x.h === 1 ? t(lang, "trackH1") : t(lang, "trackH", { h: x.h })}</h3>
          <p>{t(lang, "trackError", { pts: x.errorPts.toFixed(2) })} {t(lang, x.verdict)}</p>
          <p>{t(lang, "trackRange", { pct: x.coveragePct })}</p>
        </div>
      ))}
      {!track.horizons.some((x) => x.h === 12) && <p className="muted">{t(lang, "trackLater")}</p>}
    </section>
  );
}

function Footer({ lang }: { lang: Lang }) {
  return (
    <footer className="foot">
      <p>{t(lang, "footer")}</p>
      <p>{t(lang, "footerNote")}</p>
      <p>{t(lang, "footerCount")}</p>
    </footer>
  );
}
