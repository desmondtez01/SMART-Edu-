/* ---------------- Internationalisation (parent portal) ----------------
   Only the parent-facing portal is translated. A parent picks their language
   from the top bar; everyone else always sees English. Strings are looked up
   by key, with English as the fallback for any missing translation. */
export const LANGUAGES = {
  // `dateLocale` drives date formatting; English keeps the browser default.
  en: { label: "English (Malaysia)", native: "English", dateLocale: undefined },
  zh: { label: "Chinese (China)", native: "简体中文", dateLocale: "zh-CN" },
  ko: { label: "Korean (Korea)", native: "한국어", dateLocale: "ko-KR" },
  ja: { label: "Japanese (Japan)", native: "日本語", dateLocale: "ja-JP" },
};
