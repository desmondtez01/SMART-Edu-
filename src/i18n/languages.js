/* ---------------- Internationalisation (parent portal) ----------------
   Only the parent-facing portal is translated. A parent picks their language
   from the top bar; everyone else always sees English. Strings are looked up
   by key, with English as the fallback for any missing translation. */
export const LANGUAGES = {
  en: { label: "English (Malaysia)", native: "English" },
  zh: { label: "Chinese (China)", native: "简体中文" },
  ko: { label: "Korean (Korea)", native: "한국어" },
  ja: { label: "Japanese (Japan)", native: "日本語" },
};
