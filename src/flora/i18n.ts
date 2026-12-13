import { useSyncExternalStore } from 'react';
import english from './locales/en.json';
export type Language = 'tr' | 'en';
const KEY = 'floria-language';
const EVENT = 'floria-language-change';
export function getLanguage(): Language {
  if (typeof window === 'undefined') return 'tr';
  try { const saved = localStorage.getItem(KEY); if (saved === 'tr' || saved === 'en') return saved; } catch { /* Device language remains available. */ }
  return (navigator.languages?.[0] || navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';
}
export function getLocale(): string { return getLanguage() === 'tr' ? 'tr-TR' : 'en-US'; }
export function setLanguage(language: Language) {
  try { localStorage.setItem(KEY, language); } catch { return; }
  document.documentElement.lang = language;
  window.dispatchEvent(new Event(EVENT));
}
function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback); window.addEventListener('storage', callback);
  return () => { window.removeEventListener(EVENT, callback); window.removeEventListener('storage', callback); };
}
export function useLanguage() { return useSyncExternalStore(subscribe, getLanguage, () => 'tr' as Language); }
const dictionary: Record<string, string> = {
  ...english,
  'Reklamsız kullanım': 'Ad-free experience',
  'Yaş beyanı': 'Age declaration',
  'Floria’yı kullanmak için 18 yaşında veya daha büyük olman gerekir.': 'You must be 18 or older to use Floria.',
  '18 yaşında veya daha büyük olduğumu beyan ediyorum.': 'I confirm that I am 18 or older.',
  'Doğum tarihi veya kimlik istemiyoruz. Beyanın yalnızca bu cihazda saklanır.': 'We do not ask for your date of birth or ID. Your declaration stays on this device.',
  'Beyan kaydedilemedi. Cihaz depolamasını kontrol edip tekrar dene.': 'Your declaration could not be saved. Check device storage and try again.',
  'Devam et': 'Continue',
  'Rehber, PDF raporları ve döngü takibi herkes için ücretsiz.': 'Guide, PDF reports and cycle tracking are free for everyone.',
  'Premium yalnızca reklamları kaldırır.': 'Premium only removes ads.',
  '{0} açık. {1} tarihine kadar reklamsız kullanım açık.': '{0} is active. Ad-free until {1}.',
  'tarihine kadar reklamsız.': 'ad-free until.',
  'Şu anda reklam gösterilmiyor. Reklam kaldırmak için ödeme gerekmez.': 'Ads are off right now. There’s nothing to pay to remove.',
};
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns = Object.entries(dictionary)
  .filter(([key]) => /\{\d+\}/.test(key) && key.replace(/\{\d+\}/g, '').replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ]/g, '').length >= 3)
  .sort(([a], [b]) => b.replace(/\{\d+\}/g, '').length - a.replace(/\{\d+\}/g, '').length)
  .map(([key, value]) => {
    const ids: string[] = [];
    const chunks = key.trim().split(/(\{\d+\})/g).map(part => { if (/^\{\d+\}$/.test(part)) { ids.push(part); return '([\\s\\S]*?)'; } return escape(part); });
    return { regex: new RegExp('^' + chunks.join('') + '$'), ids, value };
  });
/** Translates display text only; stored keys, user records and purchases stay unchanged. */
export function translateDisplay<T>(value: T): T {
  if (getLanguage() === 'tr') return value;
  if (Array.isArray(value)) return value.map(item => translateDisplay(item)) as T;
  if (typeof value !== 'string' || !value.trim()) return value;
  const key = value.trim();
  const exact = dictionary[value] ?? dictionary[key];
  let translated = exact;
  if (!translated) for (const pattern of patterns) {
    const match = pattern.regex.exec(key);
    if (match) { translated = pattern.value.replace(/\{\d+\}/g, id => { const index = pattern.ids.indexOf(id); return index < 0 ? id : match[index + 1]; }); break; }
  }
  if (!translated) return value;
  return (value.match(/^\s*/)?.[0] + translated.trim() + value.match(/\s*$/)?.[0]) as T;
}
