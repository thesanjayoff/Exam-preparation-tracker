import { en } from './en';
import { ta } from './ta';
import type { AppLanguage } from '../config/app';

export const translations = { en, ta } as const;

export function getTranslator(lang: AppLanguage) {
  return translations[lang];
}

export function pickText(text: { en: string; ta?: string }, lang: AppLanguage): string {
  if (lang === 'ta' && text.ta && text.ta.trim().length > 0) {
    return text.ta;
  }
  return text.en;
}
