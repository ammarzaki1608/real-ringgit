import { useEffect, useMemo, useState, type ReactNode } from "react";
import { householdForecast, resultsFromRows, salaryCheck, type Household } from "./budget";
import { CATEGORY_NAMES, CATEGORY_SHORT, DIVISIONS, HORIZONS, STATES } from "./data";
import { loadForecasts, type ForecastFile } from "./forecasts";
import { monthLabel, pct, rm } from "./format";
import { initialLang, rememberLang, t, type Lang } from "./i18n";
import {
  MAX_CATEGORY, MAX_INCOME, profileFromLocation, profileToSearch, typicalSpending, type Profile,
} from "./profile";

type Load = { status: "loading" } | { status: "error" } | { status: "ready"; file: ForecastFile };

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [profile, setProfile] = useState<Profile>(() => profileFromLocation(window.location.search)[0]);
  const [load, setLoad] = useState<Load>({ status: "loading" });

  useEffect(() => {
    loadForecasts()
      .then((file) => setLoad({ status: "ready", file }))
      .catch(() => setLoad({ status: "error" }));
  }, []);

  // The Saved link: every change is written into the address, so the link is the save.
  useEffect(() => {
    window.history.replaceState(null, "", profileToSearch(profile));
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
              <Answer household={household} profile={profile} lang={lang} />
            ) : (
              <p className="status">{t(lang, "empty")}</p>
            )}
            <Details profile={profile} onChange={setProfile} lang={lang} />
            <Footer file={load.file} lang={lang} />
          </>
        )}
      </main>
    </div>
  );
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

function Answer({ household: h, profile, lang }: { household: Household; profile: Profile; lang: Lang }) {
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

function Footer({ file, lang }: { file: ForecastFile; lang: Lang }) {
  const updated = file.meta.generated_at.slice(0, 10);
  return (
    <footer className="foot">
      <p>
        {t(lang, "footer", {
          base: monthLabel(file.meta.base_date, lang),
          updated: `${Number(updated.slice(8, 10))} ${monthLabel(updated, lang)}`,
          next: monthLabel(updated, lang, 1),
        })}
      </p>
      <p>{t(lang, "footerNote")}</p>
    </footer>
  );
}
