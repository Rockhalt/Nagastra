import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Language, LocalizedText } from '../types';
import { en } from './en';
import { mr } from './mr';
import { hi } from './hi';

const LANG_KEY = '@nagastra_lang_v1';

const dictionaries: Record<Language, typeof en> = { en, mr, hi };

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: typeof en;
  loc: (text: LocalizedText) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: en,
  loc: (text) => text.en,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>('en');

  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY)
      .then((saved) => {
        if (saved === 'en' || saved === 'mr' || saved === 'hi') {
          setLangState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    AsyncStorage.setItem(LANG_KEY, next).catch(() => {});
  };

  const value: I18nContextValue = {
    lang,
    setLang,
    t: dictionaries[lang],
    loc: (text) => text[lang] || text.en,
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = () => useContext(I18nContext);
