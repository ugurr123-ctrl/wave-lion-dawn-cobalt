import { Capacitor } from '@capacitor/core';
import { AdMob, AdmobConsentStatus, BannerAdPosition, BannerAdSize, MaxAdContentRating } from '@capacitor-community/admob';
import { isPremiumActive, premiumChecked, premiumConfigured } from './premium';

export const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1265611390628500~1248085094';
export const ADMOB_IOS_APP_ID = 'ca-app-pub-1265611390628500~6648139448';
let requested = false;
let shown = false;
let initialized = false;
let privacyRequired = false;
let queue = Promise.resolve();
const GUIDE_INTERVAL_MS = 15 * 60 * 1000;
const GUIDE_READY_MS = 45 * 60 * 1000;
const GUIDE_LAST_AD_KEY = 'floria-guide-ad-last-shown-v1';
let guideAd: { adId: string; readyAt: number } | null = null;
let guideBusy = false;
let guideLastShown = 0;
let consentRevision = 0;
let privacyOpen = false;
const AD_AUDIENCE_KEY = 'flora-ad-audience-v1';
export type AdAudience = 'adult' | 'restricted' | 'unset';

function testInventory(): boolean {
  return import.meta.env.VITE_FLORIA_ADS_TEST_MODE === 'true' || import.meta.env.DEV === true;
}
async function initializeAds(): Promise<void> {
  if (initialized) return;
  await AdMob.initialize({ initializeForTesting: testInventory(), maxAdContentRating: MaxAdContentRating.ParentalGuidance });
  initialized = true;
}
function eligibleForAds(): boolean {
  return adsEnabled() && adultProfile() && premiumConfigured() && premiumChecked() && !isPremiumActive()
    && !privacyOpen && typeof document !== 'undefined' && document.visibilityState === 'visible';
}
function canUseGuideInterstitial(): boolean { return eligibleForAds(); }
function canShowBanner(revision: number): boolean {
  return requested && revision === consentRevision && eligibleForAds();
}
function guideCooldownPassed(now: number): boolean {
  try {
    const saved = Number(localStorage.getItem(GUIDE_LAST_AD_KEY) ?? 0);
    return now - Math.max(guideLastShown, Number.isFinite(saved) ? saved : 0) >= GUIDE_INTERVAL_MS;
  } catch { return now - guideLastShown >= GUIDE_INTERVAL_MS; }
}
function guideAdUnit(): string | null {
  const platform = Capacitor.getPlatform();
  if (platform !== 'ios' && platform !== 'android') return null;
  if (testInventory()) return platform === 'ios' ? 'ca-app-pub-3940256099942544/4411468910' : 'ca-app-pub-3940256099942544/1033173712';
  const adId = platform === 'ios' ? (import.meta.env.VITE_FLORIA_IOS_INTERSTITIAL_ID || 'ca-app-pub-1265611390628500/8496573005') : import.meta.env.VITE_FLORIA_ANDROID_INTERSTITIAL_ID;
  return /^ca-app-pub-1265611390628500\/\d{10}$/.test(adId ?? '') ? adId : null;
}

/** Warm inventory after an explicit guide entry. This never opens a consent or ad screen. */
export async function prepareGuideReturnAd(): Promise<void> {
  const unit = guideAdUnit();
  if (!unit || guideBusy || !canUseGuideInterstitial() || !guideCooldownPassed(Date.now())) return;
  if (guideAd?.adId === unit && Date.now() - guideAd.readyAt < GUIDE_READY_MS) return;
  guideBusy = true;
  guideAd = null;
  const revision = consentRevision;
  try {
    await (queue = queue.catch(() => {}).then(async () => {
      if (!canUseGuideInterstitial() || revision !== consentRevision) return;
      const consent = await AdMob.requestConsentInfo();
      if (consent.status === AdmobConsentStatus.REQUIRED || !consent.canRequestAds || revision !== consentRevision) return;
      await initializeAds();
      if (!canUseGuideInterstitial() || revision !== consentRevision) return;
      // The native plugin substitutes its own generic unit when isTesting is true.
      // Our test path already uses Google's official platform-specific demo unit.
      await AdMob.prepareInterstitial({ adId: unit, isTesting: false, npa: true });
      if (canUseGuideInterstitial() && revision === consentRevision) guideAd = { adId: unit, readyAt: Date.now() };
    }));
  } catch { /* unavailable inventory must not interrupt the guide */ }
  finally { guideBusy = false; }
}

/** Call only after the user explicitly returns to the list. Never wait for inventory. */
export async function showPreparedGuideReturnAd(): Promise<void> {
  const prepared = guideAd;
  const now = Date.now();
  if (!prepared || now - prepared.readyAt >= GUIDE_READY_MS || !canUseGuideInterstitial() || !guideCooldownPassed(now)) return;
  guideAd = null;
  // Reserve before dispatch to prevent duplicates, even if the SDK callback fails.
  guideLastShown = now;
  try { localStorage.setItem(GUIDE_LAST_AD_KEY, String(now)); } catch { /* session quota still applies */ }
  try { await AdMob.showInterstitial({ adId: prepared.adId }); }
  catch { /* keep the transition unblocked, no retries */ }
}
export function adsEnabled(): boolean {
  const mode = import.meta.env.VITE_FLORIA_ADS_TEST_MODE;
  return Capacitor.isNativePlatform() && import.meta.env.VITE_FLORIA_ADS_ENABLED === 'true'
    && (mode === 'true' || mode === 'false' || import.meta.env.DEV === true);
}
export function adFreePurchaseAvailable(): boolean {
  return adsEnabled() && !testInventory() && adultProfile() && premiumConfigured();
}
function adultProfile(): boolean {
  return readAdAudience() === 'adult';
}
export function readAdAudience(): AdAudience {
  try {
    const choice = localStorage.getItem(AD_AUDIENCE_KEY);
    return choice === 'adult' || choice === 'restricted' ? choice : 'unset';
  } catch { return 'unset'; }
}
export function setAdAudience(choice: AdAudience): boolean {
  try {
    if (choice === 'unset') localStorage.removeItem(AD_AUDIENCE_KEY);
    else localStorage.setItem(AD_AUDIENCE_KEY, choice);
  } catch { return false; }
  consentRevision++;
  guideAd = null;
  if (choice !== 'adult') void hideAdMobBanner().catch(() => {});
  window.dispatchEvent(new Event('flora-ad-audience'));
  return true;
}
export function adPrivacyRequired(): boolean { return privacyRequired; }
export async function openAdPrivacy(): Promise<void> {
  if (!adsEnabled() || !privacyRequired || privacyOpen) return;
  privacyOpen = true;
  consentRevision++;
  guideAd = null;
  try {
    await hideAdMobBanner();
    await AdMob.showPrivacyOptionsForm();
  } finally {
    privacyOpen = false;
  }
  await showAdMobBanner();
}
export async function showAdMobBanner(): Promise<boolean> {
  requested = true;
  let result = false;
  const revision = consentRevision;
  queue = queue.catch(() => {}).then(async () => {
    if (!canShowBanner(revision)) return;
    if (shown) { result = true; return; }
    let consent = await AdMob.requestConsentInfo();
    if (consent.status === AdmobConsentStatus.REQUIRED && consent.isConsentFormAvailable && canShowBanner(revision)) consent = await AdMob.showConsentForm();
    privacyRequired = consent.privacyOptionsRequirementStatus === 'REQUIRED';
    window.dispatchEvent(new Event('flora-ad-privacy'));
    if (consent.status === AdmobConsentStatus.REQUIRED || !consent.canRequestAds || !canShowBanner(revision)) return;
    await initializeAds();
    if (!canShowBanner(revision)) return;
    const ios = Capacitor.getPlatform() === 'ios';
    const adId = testInventory()
      ? (ios ? 'ca-app-pub-3940256099942544/2934735716' : 'ca-app-pub-3940256099942544/6300978111')
      : (ios ? 'ca-app-pub-1265611390628500/4896074078' : 'ca-app-pub-1265611390628500/8198518122');
    await AdMob.showBanner({ adId, adSize: BannerAdSize.BANNER, position: BannerAdPosition.BOTTOM_CENTER,
      margin: 100, isTesting: false, npa: true });
    shown = true;
    if (!canShowBanner(revision)) {
      await AdMob.removeBanner();
      shown = false;
      return;
    }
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
