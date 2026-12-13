import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
async function fixture({ testMode = false, live = '', saved = new Map() } = {}) {
 const s = { age: 25, premium: false, checked: true, consent: true, requests: 0, shows: 0, removes: 0, configured: true, prepares: [], fullscreen: [], failLoad: false, failShow: false };
 globalThis.window = new EventTarget(); globalThis.document = { visibilityState: 'visible' };
 globalThis.localStorage = {
  getItem: key => key === 'flora-profile' ? JSON.stringify({ age: s.age }) : saved.get(key),
  setItem: (key, value) => saved.set(key, value),
 };
 globalThis.__adsMock = { Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
  AdmobConsentStatus: { REQUIRED: 'REQUIRED' }, BannerAdPosition: { BOTTOM_CENTER: 'bottom' }, BannerAdSize: { BANNER: 'banner' }, MaxAdContentRating: { ParentalGuidance: 'PG' },
  isPremiumActive: () => s.premium, premiumChecked: () => s.checked, premiumConfigured: () => s.configured,
  AdMob: { requestConsentInfo: async () => { s.requests++; return { status: 'OBTAINED', canRequestAds: s.consent }; }, initialize: async () => {}, showBanner: async () => { s.shows++; }, removeBanner: async () => { s.removes++; },
   showPrivacyOptionsForm: async () => {},
   prepareInterstitial: async options => { s.prepares.push(options); if (s.failLoad) throw Error('no ad'); },
   showInterstitial: async options => { s.fullscreen.push(options); if (s.failShow) throw Error('show failed'); } } };
 let source = (await readFile(new URL('../src/flora/admob.ts', import.meta.url), 'utf8')).replace(/^import .*$/gm,'')
  .replaceAll('import.meta.env.VITE_FLORIA_ADS_ENABLED', "'true'").replaceAll('import.meta.env.DEV', 'false')
  .replaceAll('import.meta.env.VITE_FLORIA_ADS_TEST_MODE', JSON.stringify(String(testMode)))
  .replaceAll('import.meta.env.VITE_FLORIA_IOS_INTERSTITIAL_ID', JSON.stringify(live))
  .replaceAll('import.meta.env.VITE_FLORIA_ANDROID_INTERSTITIAL_ID', "''");
 source = 'const { Capacitor, AdMob, AdmobConsentStatus, BannerAdPosition, BannerAdSize, MaxAdContentRating, isPremiumActive, premiumChecked, premiumConfigured } = globalThis.__adsMock;\n' + source;
 const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
 return { s, api: await import('data:text/javascript;base64,' + Buffer.from(js + '\n//' + Math.random()).toString('base64')) };
}
test('unknown/minor age and unresolved or active premium never request ads', async () => {
 const { s, api } = await fixture();
 for (const age of [undefined, 13, 17]) { s.age = age; assert.equal(await api.showAdMobBanner(), false); }
 s.age = 25; s.checked = false; await api.showAdMobBanner(); s.checked = true; s.premium = true; await api.showAdMobBanner();
 assert.equal(s.requests, 0); assert.equal(s.shows, 0);
});
test('consent blocks ads; repeated show does not duplicate; hide removes banner', async () => {
 const { s, api } = await fixture(); s.consent = false; assert.equal(await api.showAdMobBanner(), false); assert.equal(s.shows, 0);
 s.consent = true; assert.equal(await api.showAdMobBanner(), true); await api.showAdMobBanner(); assert.equal(s.shows, 1);
 await api.hideAdMobBanner(); assert.equal(s.removes, 1);
});

test('guide return does not show before preload, uses non-personalized iOS test ads, then caps relaunches', async () => {
 const saved = new Map();
 const { s, api } = await fixture({ testMode: true, saved });
 await api.showPreparedGuideReturnAd();
 assert.deepEqual(s.fullscreen, []);
 await api.prepareGuideReturnAd();
 assert.deepEqual(s.prepares, [{ adId: 'ca-app-pub-3940256099942544/4411468910', isTesting: true, npa: true }]);
 assert.deepEqual(s.fullscreen, []);
 await Promise.all([api.showPreparedGuideReturnAd(), api.showPreparedGuideReturnAd()]);
 assert.deepEqual(s.fullscreen, [{ adId: 'ca-app-pub-3940256099942544/4411468910' }]);
 await api.prepareGuideReturnAd();
 assert.equal(s.prepares.length, 1);
 const next = await fixture({ testMode: true, saved });
 await next.api.prepareGuideReturnAd();
 assert.equal(next.s.prepares.length, 0);
 saved.set('floria-guide-ad-last-shown-v1', String(Date.now() - 15 * 60 * 1000));
 await next.api.prepareGuideReturnAd();
 assert.equal(next.s.prepares.length, 1);
});
test('fullscreen inventory requires an allowlisted live unit, adult free entitlement and consent', async () => {
 const invalid = await fixture({ live: 'ca-app-pub-3940256099942544/4411468910' });
 await invalid.api.prepareGuideReturnAd();
 assert.equal(invalid.s.requests, 0);
 const { s, api } = await fixture({ live: 'ca-app-pub-1265611390628500/1234567890' });
 for (const [field, disallowed, allowed] of [['age', 17, 25], ['configured', false, true], ['checked', false, true], ['premium', true, false]]) {
  s[field] = disallowed;
  await api.prepareGuideReturnAd();
  s[field] = allowed;
 }
 assert.equal(s.requests, 0);
 s.consent = false;
 await api.prepareGuideReturnAd();
 assert.equal(s.prepares.length, 0);
 s.consent = true;
 s.failLoad = true;
 await api.prepareGuideReturnAd();
 await api.showPreparedGuideReturnAd();
 assert.equal(s.fullscreen.length, 0);
 s.failLoad = false;
 await api.prepareGuideReturnAd();
 assert.deepEqual(s.prepares[1], { adId: 'ca-app-pub-1265611390628500/1234567890', isTesting: false, npa: true });
 s.premium = true;
 await api.showPreparedGuideReturnAd();
 assert.equal(s.fullscreen.length, 0);
});
test('guide interstitial never waits for a load on return', async () => {
 const { s, api } = await fixture({ testMode: true });
 const load = api.prepareGuideReturnAd();
 await api.showPreparedGuideReturnAd();
 assert.equal(s.fullscreen.length, 0);
 await load;
 document.visibilityState = 'hidden';
 await api.showPreparedGuideReturnAd();
 assert.equal(s.fullscreen.length, 0);
 document.visibilityState = 'visible';
 s.failShow = true;
 await api.showPreparedGuideReturnAd();
 await api.prepareGuideReturnAd();
 assert.equal(s.fullscreen.length, 1);
 assert.equal(s.prepares.length, 1);
});
