// Fixed lists shared by the whole site. Words follow GLOSSARY.md.

export const DIVISIONS = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13"] as const;
export type Division = (typeof DIVISIONS)[number];

export const HORIZONS = [3, 6, 12] as const;
export type Horizon = (typeof HORIZONS)[number];

export const STATES = [
  "Johor", "Kedah", "Kelantan", "Melaka", "Negeri Sembilan", "Pahang", "Perak", "Perlis",
  "Pulau Pinang", "Sabah", "Sarawak", "Selangor", "Terengganu",
  "W.P. Kuala Lumpur", "W.P. Labuan", "W.P. Putrajaya",
];
export const DEFAULT_STATE = "Selangor";

export const CATEGORY_NAMES: Record<"en" | "ms", Record<string, string>> = {
  en: {
    "01": "Food & Non-Alcoholic Beverages", "02": "Alcoholic Beverages & Tobacco",
    "03": "Clothing & Footwear", "04": "Housing, Water, Electricity & Gas",
    "05": "Furnishings & Household Equipment", "06": "Health", "07": "Transport",
    "08": "Information & Communication", "09": "Recreation, Sport & Culture", "10": "Education",
    "11": "Restaurants & Accommodation", "12": "Insurance & Financial Services",
    "13": "Personal Care & Miscellaneous",
  },
  ms: {
    "01": "Makanan & Minuman Tanpa Alkohol", "02": "Minuman Beralkohol & Tembakau",
    "03": "Pakaian & Kasut", "04": "Perumahan, Air, Elektrik & Gas",
    "05": "Perabot & Peralatan Rumah", "06": "Kesihatan", "07": "Pengangkutan",
    "08": "Maklumat & Komunikasi", "09": "Rekreasi, Sukan & Kebudayaan", "10": "Pendidikan",
    "11": "Restoran & Penginapan", "12": "Insurans & Perkhidmatan Kewangan",
    "13": "Penjagaan Diri & Pelbagai",
  },
};

// Short names for tight phone layouts.
export const CATEGORY_SHORT: Record<"en" | "ms", Record<string, string>> = {
  en: {
    "01": "Food", "02": "Alcohol & tobacco", "03": "Clothing", "04": "Housing & utilities",
    "05": "Furnishings", "06": "Health", "07": "Transport", "08": "Phone & internet",
    "09": "Recreation", "10": "Education", "11": "Eating out", "12": "Insurance", "13": "Personal care",
  },
  ms: {
    "01": "Makanan", "02": "Alkohol & tembakau", "03": "Pakaian", "04": "Rumah & utiliti",
    "05": "Perabot", "06": "Kesihatan", "07": "Pengangkutan", "08": "Telefon & internet",
    "09": "Rekreasi", "10": "Pendidikan", "11": "Makan di luar", "12": "Insurans", "13": "Penjagaan diri",
  },
};
