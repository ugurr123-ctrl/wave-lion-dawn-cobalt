import { Capacitor } from '@capacitor/core';
import { AdMob, AdmobConsentStatus, BannerAdPosition, BannerAdSize, MaxAdContentRating } from '@capacitor-community/admob';
import { isPremiumActive, premiumChecked } from './premium';

export const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1265611390628500~1248085094';
export const ADMOB_IOS_APP_ID = 'ca-app-pub-1265611390628500~6648139448';
let requested = false;
let shown = false;
let initialized = false;
let privacyRequired = false;
let queue = Promise.resolve();
export function adsEnabled(): boolean {
  return Capacitor.isNativePlatform() && import.meta.env.VITE_FLORIA_ADS_ENABLED === 'true';
}
function adultProfile(): boolean {
  try {
    const age = JSON.parse(localStorage.getItem('flora-profile') ?? '{}').age;
    return typeof age === 'number' && age >= 18;
  } catch { return false; }
}
export function adPrivacyRequired(): boolean { return privacyRequired; }
export async function openAdPrivacy(): Promise<void> {
  if (!adsEnabled()) return;
  await hideAdMobBanner();
  await AdMob.showPrivacyOptionsForm();
  await showAdMobBanner();
}
export async function showAdMobBanner(): Promise<boolean> {
  requested = true;
  let result = false;
  queue = queue.catch(() => {}).then(async () => {
    if (!requested || !adsEnabled() || !adultProfile() || !premiumChecked() || isPremiumActive()) return;
    if (shown) { result = true; return; }
    let consent = await AdMob.requestConsentInfo();
    if (consent.status === AdmobConsentStatus.REQUIRED && consent.isConsentFormAvailable) consent = await AdMob.showConsentForm();
    privacyRequired = consent.privacyOptionsRequirementStatus === 'REQUIRED';
    window.dispatchEvent(new Event('flora-ad-privacy'));
    if (!consent.canRequestAds || !requested || isPremiumActive()) return;
    if (!initialized) {
      await AdMob.initialize({ initializeForTesting: import.meta.env.DEV, maxAdContentRating: MaxAdContentRating.ParentalGuidance });
      initialized = true;
    }
    if (!requested || isPremiumActive()) return;
    const ios = Capacitor.getPlatform() === 'ios';
    const adId = import.meta.env.DEV
      ? (ios ? 'ca-app-pub-3940256099942544/2934735716' : 'ca-app-pub-3940256099942544/6300978111')
      : (ios ? 'ca-app-pub-1265611390628500/4896074078' : 'ca-app-pub-1265611390628500/8198518122');
    await AdMob.showBanner({ adId, adSize: BannerAdSize.BANNER, position: BannerAdPosition.BOTTOM_CENTER,
      margin: 100, isTesting: import.meta.env.DEV, npa: true });
    shown = true;
    result = true;
  });
  await queue;
  return result;
}
export async function hideAdMobBanner(): Promise<void> {
  requested = false;
  queue = queue.catch(() => {}).then(async () => {
    if (shown) { await AdMob.removeBanner(); shown = false; }
  });
  await queue;
}
