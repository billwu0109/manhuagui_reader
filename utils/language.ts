import { createContext, useContext } from "react";
import simplified from "../locales/zh-CN.json";
import traditional from "../locales/zh-TW.json";

export const languages = {
  "zh-CN": { name: "简体中文", strings: simplified },
  "zh-TW": { name: "繁體中文", strings: traditional },
};
export type Language = keyof typeof languages;
export function translate(language: Language, key: string) {
  const dictionary: Record<string, string> = languages[language].strings;
  if (Object.hasOwn(dictionary, key)) return dictionary[key];
  const page = /^第(\d+)页$/.exec(key);
  if (page)
    return (dictionary["第{page}页"] ?? "第{page}页").replace(
      "{page}",
      page[1],
    );
  return key;
}
export const LanguageContext = createContext<{
  language: Language;
  change: (language: Language) => Promise<void>;
}>({ language: "zh-CN", change: async () => {} });
export function useTranslation() {
  const { language } = useContext(LanguageContext);
  return (key: string) => translate(language, key);
}
