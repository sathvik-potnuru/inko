import AsyncStorage from "@react-native-async-storage/async-storage";
import { describeSet, LANGUAGES, STRINGS, translate, type Language, type LoggedSet, type TextKey, type Values } from "@inko/shared";
import { loadAsync } from "expo-font";
import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import { FONTS } from "./fonts";

const KEY = "inko.language";

interface LanguageStore {
  language: Language;
  choose: (language: Language) => void;
  /** One sentence in the chosen language. */
  t: (key: TextKey, values?: Values) => string;
  /** A set in words, such as "60 kg × 8". */
  describe: (set: Pick<LoggedSet, "reps" | "weight_kg">) => string;
  months: readonly string[];
  weekdays: readonly string[];
  /** False until the saved choice and its font are in. */
  ready: boolean;
}

const LanguageContext = createContext<LanguageStore | null>(null);

export function useLanguage(): LanguageStore {
  const store = use(LanguageContext);
  if (!store) throw new Error("useLanguage needs LanguageProvider above it");
  return store;
}

/** If a font can't load, the phone's own font is used, which is fine. */
const loadFont = (language: Language) => loadAsync(FONTS[language].files).catch(() => {});

/**
 * Starts in English until someone picks a language. Don't follow the phone's
 * language yet: that would put people into Beta wording they didn't choose.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  const [ready, setReady] = useState(false);
  // The newest tap wins, even if an earlier font finishes later.
  const latest = useRef<Language>("en");

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .catch(() => null)
      .then(async (saved) => {
        const found = LANGUAGES.find((l) => l.code === saved)?.code ?? "en";
        latest.current = found;
        await loadFont(found);
        setLanguage(found);
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") document.documentElement.lang = language;
  }, [language]);

  const store = useMemo<LanguageStore>(() => ({
    language,
    ready,
    choose: (next) => {
      latest.current = next;
      AsyncStorage.setItem(KEY, next).catch(() => {}); // still applies until the app closes
      void loadFont(next).then(() => {
        if (latest.current === next) setLanguage(next);
      });
    },
    t: (key, values) => translate(language, key, values),
    describe: (set) => describeSet(set, language),
    months: STRINGS[language].months,
    weekdays: STRINGS[language].weekdays,
  }), [language, ready]);
  return <LanguageContext value={store}>{children}</LanguageContext>;
}
