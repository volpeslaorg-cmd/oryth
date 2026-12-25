import { useCallback, useMemo } from 'react';
import { useApp } from '../state';
import { dirOf, translate, type TKey } from './i18n';
import type { Lang } from '../types';

export type TVars = Record<string, string | number>;

/** دسترسی به زبان فعلی و تابع ترجمه در کامپوننت‌ها */
export function useT(): { lang: Lang; t: (key: TKey, vars?: TVars) => string; dir: 'rtl' | 'ltr' } {
  const app = useApp();
  const lang = app.data.prefs?.language === 'en' ? 'en' : 'fa';
  const t = useCallback((key: TKey, vars?: TVars) => translate(lang, key, vars), [lang]);
  return useMemo(() => ({ lang, t, dir: dirOf(lang) }), [lang, t]);
}
