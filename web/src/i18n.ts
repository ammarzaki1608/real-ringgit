// Every word on the page, in English and Bahasa Melayu. Terms follow GLOSSARY.md.

export type Lang = "en" | "ms";

type Vars = Record<string, string | number>;
const fill = (s: string, v: Vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

const STRINGS = {
  en: {
    loading: "Loading this month's forecasts…",
    loadError: "The forecasts didn't load. Check your connection, then reload the page.",
    reload: "Reload",
    context: "{state}, next {h} months",
    change: "Change your details",
    lead: "By {month}, the things you buy each month will cost",
    more: "{rm} more",
    less: "{rm} less",
    tail: "than in {base}.",
    totals: "From {now} to {then} a month. Your cost of living rate: {rate}.",
    range: "Likely between {lo} and {hi} a month. Past forecasts landed inside this range about 8 times in 10.",
    pushingTitle: "What's pushing it up",
    share: "{share}% of the increase",
    noneRising: "None of your categories is forecast to cost more.",
    cheaper: "Getting cheaper: {names}.",
    others: "{n} more categories add {rm} between them.",
    totalExtra: "Across the {h} months, that adds up to {rm} extra.",
    payTitle: "Is your pay keeping up?",
    payAhead: "Your pay rose {pay} last year while your own costs rose {cost}. You're {pts} points ahead.",
    payBehind: "Your pay rose {pay} last year while your own costs rose {cost}. You're {pts} points behind.",
    payMissing: "Add last year's pay rise below to see whether your pay is keeping up.",
    neededRaise: "To keep today's monthly leftover, you'd need about {rm} more pay a month by {month}.",
    detailsTitle: "Your details",
    privacy: "Saved in this page's link only. Nothing is sent to a server.",
    state: "State",
    horizon: "Look ahead",
    months: "{n} months",
    income: "Monthly income (RM)",
    payRise: "Pay rise last year (%)",
    optional: "optional",
    spendTitle: "What you spend each month (RM)",
    useTypical: "Fill in the average {state} household",
    total: "Total",
    copyLink: "Copy your link",
    copied: "Link copied. Open it any time to see this month's numbers.",
    empty: "Enter what you spend each month to see your answer.",
    footer: "Forecasts from DOSM price data up to {base}, updated {updated}. Next update around 3 {next}.",
    footerNote: "Prices only: it assumes you keep buying the same things. It is not financial advice.",
    langLabel: "Language",
  },
  ms: {
    loading: "Memuatkan unjuran bulan ini…",
    loadError: "Unjuran tidak dapat dimuatkan. Semak sambungan anda, kemudian muat semula halaman.",
    reload: "Muat semula",
    context: "{state}, {h} bulan akan datang",
    change: "Ubah maklumat anda",
    lead: "Menjelang {month}, barangan yang anda beli setiap bulan akan menelan kos",
    more: "{rm} lagi",
    less: "{rm} kurang",
    tail: "berbanding {base}.",
    totals: "Daripada {now} kepada {then} sebulan. Kadar kos sara hidup anda: {rate}.",
    range: "Berkemungkinan antara {lo} dan {hi} sebulan. Unjuran lalu berada dalam julat ini kira-kira 8 daripada 10 kali.",
    pushingTitle: "Punca utama kenaikan",
    share: "{share}% daripada kenaikan",
    noneRising: "Tiada kategori anda dijangka meningkat kosnya.",
    cheaper: "Semakin murah: {names}.",
    others: "{n} kategori lain menambah {rm} bersama-sama.",
    totalExtra: "Sepanjang {h} bulan, jumlah tambahannya ialah {rm}.",
    payTitle: "Adakah gaji anda seiring?",
    payAhead: "Gaji anda naik {pay} tahun lalu manakala kos anda sendiri naik {cost}. Anda {pts} mata ke hadapan.",
    payBehind: "Gaji anda naik {pay} tahun lalu manakala kos anda sendiri naik {cost}. Anda ketinggalan {pts} mata.",
    payMissing: "Masukkan kenaikan gaji tahun lalu di bawah untuk melihat sama ada gaji anda seiring.",
    neededRaise: "Untuk mengekalkan baki bulanan hari ini, anda perlukan kira-kira {rm} lagi sebulan menjelang {month}.",
    detailsTitle: "Maklumat anda",
    privacy: "Disimpan dalam pautan halaman ini sahaja. Tiada apa-apa dihantar ke pelayan.",
    state: "Negeri",
    horizon: "Tempoh unjuran",
    months: "{n} bulan",
    income: "Pendapatan bulanan (RM)",
    payRise: "Kenaikan gaji tahun lalu (%)",
    optional: "pilihan",
    spendTitle: "Perbelanjaan anda setiap bulan (RM)",
    useTypical: "Isi dengan purata isi rumah {state}",
    total: "Jumlah",
    copyLink: "Salin pautan anda",
    copied: "Pautan disalin. Buka bila-bila masa untuk melihat angka bulan ini.",
    empty: "Masukkan perbelanjaan bulanan anda untuk melihat jawapan.",
    footer: "Unjuran daripada data harga DOSM hingga {base}, dikemas kini {updated}. Kemas kini seterusnya sekitar 3 {next}.",
    footerNote: "Harga sahaja: ia menganggap anda terus membeli barangan yang sama. Ini bukan nasihat kewangan.",
    langLabel: "Bahasa",
  },
} as const;

export type Key = keyof (typeof STRINGS)["en"];

export function t(lang: Lang, key: Key, vars?: Vars): string {
  return fill(STRINGS[lang][key], vars);
}

/** The language a visitor saw last time, else their browser's. */
export function initialLang(): Lang {
  try {
    const saved = localStorage.getItem("rr-lang");
    if (saved === "en" || saved === "ms") return saved;
  } catch { /* storage blocked: fall through */ }
  return navigator.language?.toLowerCase().startsWith("ms") ? "ms" : "en";
}

export function rememberLang(lang: Lang): void {
  try { localStorage.setItem("rr-lang", lang); } catch { /* not essential */ }
}
