import React, { useEffect, useState } from 'react';
import { hideAdMobBanner, showAdMobBanner } from '../admob';
import { isPremiumActive } from '../premium';

export function AdBanner({ premium }: { premium: boolean; onRemove: () => void }) {
  const [revision, setRevision] = useState(0);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const sync = () => setRevision(value => value + 1);
    window.addEventListener('flora-premium', sync);
    return () => window.removeEventListener('flora-premium', sync);
  }, []);
  useEffect(() => {
    let disposed = false;
    if (premium || isPremiumActive()) { void hideAdMobBanner().catch(() => {}); setVisible(false); }
    else void showAdMobBanner().then(shown => { if (!disposed) setVisible(shown); }).catch(() => { if (!disposed) setVisible(false); });
    return () => { disposed = true; void hideAdMobBanner().catch(() => {}); };
  }, [premium, revision]);
  return visible ? <div className="h-16" aria-hidden="true" /> : null;
}
