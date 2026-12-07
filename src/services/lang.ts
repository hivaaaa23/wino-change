import { EN } from './en';

export type Lang = 'fa' | 'en';

let current: Lang = 'fa';

/** Language of the first launch: Persian if the OS/browser is Persian, English otherwise. */
export function detectDefaultLanguage(): Lang {
  try {
    const l = (navigator.language || '').toLowerCase();
    return l.startsWith('fa') ? 'fa' : 'en';
  } catch {
    return 'fa';
  }
}

export function setLang(lang: Lang) {
  current = lang === 'en' ? 'en' : 'fa';
  try {
    document.documentElement.lang = current;
    // Layout direction is always left-to-right, so switching language never moves the panels.
    document.documentElement.dir = 'ltr';
  } catch {
    // no document (SSR/tests)
  }
}

export function getLang(): Lang {
  return current;
}

export function getDir(): 'rtl' | 'ltr' {
  return 'ltr';
}

/**
 * Translate. The Persian text IS the key.
 *   tr('سلام')                      -> 'Hello' in English mode
 *   tr('{n} دقیقه', { n: 5 })       -> '5 min'
 * If an English version is missing, the Persian text is shown (nothing breaks).
 */
export function tr(fa: string, vars?: Record<string, string | number>): string {
  let text = current === 'en' ? EN[fa] ?? fa : fa;
  if (vars) {
    for (const k of Object.keys(vars)) {
      text = text.split('{' + k + '}').join(String(vars[k]));
    }
  }
  return text;
}

/** Pick title/message of stored items that keep both an English and a Persian field. */
export function pickText(item: { title?: string; titleFa?: string }, field: 'title'): string;
export function pickText(item: { message?: string; messageFa?: string }, field: 'message'): string;
export function pickText(item: any, field: 'title' | 'message'): string {
  const fa = item[field + 'Fa'] as string | undefined;
  const en = item[field] as string | undefined;
  if (current === 'en') return en || fa || '';
  return fa || en || '';
}
