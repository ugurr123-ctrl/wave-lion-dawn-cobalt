import React, { useEffect, useState } from 'react';
import { AdMob, BannerAdPluginEvents } from '@capacitor-community/admob';
import { adsEnabled, bannerActuallyVisible, hideAdMobBanner, showAdMobBanner } from '../admob';
import { oneDelayedRecovery } from '../adRecovery';
import { ADULT_ACCESS_EVENT } from '../ageAccess';
import { isPremiumActive } from '../premium';

export function AdBanner({ premium }: { premium: boolean; onRemove: () => void }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!adsEnabled()) { setVisible(false); return; }
    let disposed = false;
    let screenRead = 0;
    const refreshSize = async () => {
      const current = ++screenRead;
      const attached = !premium && !isPremiumActive() && await bannerActuallyVisible();
      if (!disposed && current === screenRead) setVisible(attached);
    };
    const sync = async (foreground: boolean) => {
      if (disposed) return;
      if (premium || isPremiumActive()) {
        screenRead++;
        setVisible(false);
        await hideAdMobBanner().catch(() => {});
        return;
      }
      if (document.visibilityState !== 'visible') return;
      await showAdMobBanner(foreground).catch(() => false);
      if (!disposed) await refreshSize();
    };
    // The iOS bridge removes the native view on a failed load, so its
    // visible-banner auto-refresh cannot recover that initial request.
    const retryFailedBanner = oneDelayedRecovery(() => {
      if (!disposed && document.visibilityState === 'visible') void sync(true);
    }, 60_000);
    const onEligibility = () => { void sync(false); };
    const onForeground = () => { void sync(true); };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') onForeground();
      else { screenRead++; setVisible(false); }
    };
    const subscriptions = [
      AdMob.addListener(BannerAdPluginEvents.SizeChanged, () => { void refreshSize(); }),
      AdMob.addListener(BannerAdPluginEvents.Loaded, () => { retryFailedBanner.cancel(); void refreshSize(); }),
      AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => {
        screenRead++;
        if (!disposed) {
          setVisible(false);
          retryFailedBanner.schedule();
        }
      }),
    ].map(listener => listener.catch(() => null));
    window.addEventListener('flora-premium', onEligibility);
    window.addEventListener(ADULT_ACCESS_EVENT, onEligibility);
    window.addEventListener('floria-ios-foreground', onForeground);
    document.addEventListener('visibilitychange', onVisibility);
    void Promise.all(subscriptions).then(() => sync(false));

    return () => {
      disposed = true;
      retryFailedBanner.cancel();
      window.removeEventListener('flora-premium', onEligibility);
      window.removeEventListener(ADULT_ACCESS_EVENT, onEligibility);
      window.removeEventListener('floria-ios-foreground', onForeground);
      document.removeEventListener('visibilitychange', onVisibility);
      subscriptions.forEach(subscription => { void subscription.then(handle => handle?.remove()).catch(() => {}); });
      void hideAdMobBanner().catch(() => {});
    };
  }, [premium]);

  return !premium && visible ? <div className="h-16" aria-hidden="true" /> : null;
}
