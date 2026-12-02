import { createI18n } from 'vue-i18n';
import type { LocaleCode } from '@/config/common';
import zhHans from './messages/zhHans';
import en from './messages/en';
import pt from './messages/pt';

export function detectInitialLocale(): LocaleCode {
  const saved = localStorage.getItem('lang');
  if (saved === 'zhHans' || saved === 'en' || saved === 'pt') {
    return saved;
  }
  const nav = (navigator.language || '').toLowerCase();
  if (nav.startsWith('zh')) return 'zhHans';
  if (nav.startsWith('pt')) return 'pt';
  return 'en';
}

export const i18n = createI18n({
  legacy: false,
  locale: detectInitialLocale(),
  fallbackLocale: 'en',
  messages: {
    zhHans,
    en,
    pt,
  },
});

export default i18n;
