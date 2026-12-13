// Separate from the old optional ad preference: it did not authorize app access.
export const ADULT_ACCESS_KEY = 'flora-adult-access-v1';
export const ADULT_ACCESS_EVENT = 'floria-adult-access-change';

export function hasAdultAccess(): boolean {
  try { return localStorage.getItem(ADULT_ACCESS_KEY) === 'confirmed'; }
  catch { return false; }
}

export function confirmAdultAccess(checked: boolean): boolean {
  if (!checked) return false;
  try {
    localStorage.setItem(ADULT_ACCESS_KEY, 'confirmed');
    if (!hasAdultAccess()) return false;
    window.dispatchEvent(new Event(ADULT_ACCESS_EVENT));
    return true;
  } catch { return false; }
}

export function notifyAdultAccessChange(): void {
  window.dispatchEvent(new Event(ADULT_ACCESS_EVENT));
}

export function subscribeAdultAccess(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === ADULT_ACCESS_KEY) onChange();
  };
  window.addEventListener(ADULT_ACCESS_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(ADULT_ACCESS_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}
