import React from "react";
import { TRANSLATIONS } from "./translations";

export const LangContext = React.createContext({ lang: "en", t: (k) => k, setLang: () => {} });

export function useT() { return React.useContext(LangContext); }

export function makeT(lang) {
  return (key, vars) => {
    let s = (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]);
    if (s == null) s = TRANSLATIONS.en[key];
    if (s == null) return key;
    if (vars) for (const k in vars) s = s.replace(new RegExp(`\\{${k}\\}`, "g"), vars[k]);
    return s;
  };
}
