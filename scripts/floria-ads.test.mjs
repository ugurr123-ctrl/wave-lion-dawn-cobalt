import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
async function fixture({ testMode = false, adsEnabled = true, live = '', saved = new Map() } = {}) {
 const s = { resolveConsent: null, consentStatus: 'OBTAINED', age: 25, premium: false, checked: true, consent: true, requests: 0, shows: 0, bannerOptions: [], removes: 0, configured: true, prepares: [], fullscreen: [], failLoad: false, failShow: false, attached: false, retained: false, resumes: 0, advance: 0 };
 globalThis.window = new EventTarget(); globalThis.document = { visibilityState: 'visible' };
 globalThis.localStorage = {
  getItem: key => saved.has(key) ? saved.get(key) : key === 'flora-adult-access-v1'
   ? (typeof s.age !== 'number' ? null : s.age >= 18 ? 'confirmed' : null) : null,
  setItem: (key, value) => { saved.set(key, value); if (key === 'flora-adult-access-v1') s.age = undefined; },
  removeItem: (key) => { saved.delete(key); if (key === 'flora-adult-access-v1') s.age = undefined; },
 };
 globalThis.__adsMock = { Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
  AdmobConsentStatus: { REQUIRED: 'REQUIRED' }, BannerAdPosition: { BOTTOM_CENTER: 'bottom' }, BannerAdSize: { BANNER: 'banner' }, MaxAdContentRating: { ParentalGuidance: 'PG' },
  clock: () => Date.now()+s.advance, isPremiumActive: () => s.premium, premiumChecked: () => s.checked, premiumConfigured: () => s.configured,
  AdMob: { requestConsentInfo: async () => { s.requests++; if (s.resolveConsent) await s.resolveConsent; return { status: s.consentStatus, canRequestAds: s.consent }; }, initialize: async () => {}, showBanner: async options => { s.shows++; s.bannerOptions.push(options); }, removeBanner: async () => { s.removes++; s.attached=false; s.retained=false; },
   getBannerSize: async () => ({width:s.attached ? 320 : 0, height:s.attached ? 50 : 0}),
   resumeBanner: async () => { s.resumes++; if(!s.retained) throw Error('native banner missing'); s.attached=true; },
   showPrivacyOptionsForm: async () => {},
   prepareInterstitial: async options => { s.prepares.push(options); if (s.failLoad) throw Error('no ad'); },
   showInterstitial: async options => { s.fullscreen.push(options); if (s.failShow) throw Error('show failed'); } } };
 let source = (await readFile(new URL('../src/flora/admob.ts', import.meta.url), 'utf8')).replace(/^import .*$/gm,'')
  .replaceAll('import.meta.env.VITE_FLORIA_ADS_ENABLED', JSON.stringify(String(adsEnabled))).replaceAll('import.meta.env.DEV', 'false')
  .replaceAll('import.meta.env.VITE_FLORIA_ADS_TEST_MODE', JSON.stringify(String(testMode)))
  .replaceAll('import.meta.env.VITE_FLORIA_IOS_INTERSTITIAL_ID', JSON.stringify(live))
  .replaceAll('import.meta.env.VITE_FLORIA_ANDROID_INTERSTITIAL_ID', "''").replaceAll('Date.now()', 'clock()');
 const access = await readFile(new URL('../src/flora/ageAccess.ts', import.meta.url), 'utf8');
 source = access + '\n' + 'const { clock, Capacitor, AdMob, AdmobConsentStatus, BannerAdPosition, BannerAdSize, MaxAdContentRating, isPremiumActive, premiumChecked, premiumConfigured } = globalThis.__adsMock;\n' + source;
 const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
 return { s, api: await import('data:text/javascript;base64,' + Buffer.from(js + '\n//' + Math.random()).toString('base64')) };
}
test('unknown/minor age and unresolved or active premium never request ads', async () => {
 const { s, api } = await fixture();
 for (const age of [undefined, 13, 17]) { s.age = age; assert.equal(await api.showAdMobBanner(), false); }
 s.age = 25; s.checked = false; await api.showAdMobBanner(); s.checked = true; s.premium = true; await api.showAdMobBanner();
 assert.equal(s.requests, 0); assert.equal(s.shows, 0);
});
test('an explicit local adult choice opens the demo path; clearing it closes both placements', async () => {
 const { s, api } = await fixture({ testMode: true });
 s.age = undefined;
 assert.equal(api.hasAdultAccess(), false);
 localStorage.setItem('flora-ad-audience-v1', 'adult');
 assert.equal(api.hasAdultAccess(), false);
 assert.equal(api.confirmAdultAccess(false), false);
 localStorage.setItem('flora-profile', JSON.stringify({ age: 31, cycleLength: 28, fictionalSymptoms: ['cramps'] }));
 assert.equal(await api.showAdMobBanner(), false);
 assert.equal(api.confirmAdultAccess(true), true);
 assert.equal(await api.showAdMobBanner(), true);
 await api.prepareGuideReturnAd();
 assert.equal(s.prepares.length, 1);
 localStorage.removeItem(api.ADULT_ACCESS_KEY);
 api.resetAdAccess();
 await api.hideAdMobBanner();
 await api.showPreparedGuideReturnAd();
 assert.equal(s.removes, 1);
 assert.equal(s.fullscreen.length, 0);
 assert.equal(await api.showAdMobBanner(), false);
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
 assert.deepEqual(s.prepares, [{ adId: 'ca-app-pub-3940256099942544/4411468910', isTesting: false, npa: true }]);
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

test('iOS ads fail closed without explicit inventory mode; test mode cannot sell ad removal', async () => {
 for (const configuration of [{ adsEnabled: false }, { testMode: '' }, { testMode: 'unexpected' }]) {
  const { s, api } = await fixture(configuration);
  assert.equal(api.adsEnabled(), false);
  assert.equal(api.adFreePurchaseAvailable(), false);
  assert.equal(await api.showAdMobBanner(), false);
  assert.equal(s.requests, 0);
 }
 const { s, api } = await fixture({ testMode: true });
 assert.equal(api.adsEnabled(), true);
 assert.equal(api.adFreePurchaseAvailable(), false);
 assert.equal(await api.showAdMobBanner(), true);
 assert.equal(s.bannerOptions[0].adId, 'ca-app-pub-3940256099942544/2934735716');
 assert.equal(s.bannerOptions[0].isTesting, false);
 assert.equal(s.bannerOptions[0].npa, true);
});

test('banner never runs without configured purchases or unresolved required consent', async () => {
 const { s, api } = await fixture();
 s.configured = false;
 assert.equal(api.adFreePurchaseAvailable(), false);
 assert.equal(await api.showAdMobBanner(), false);
 assert.equal(s.requests, 0);
 s.configured = true;
 assert.equal(api.adFreePurchaseAvailable(), true);
 s.consentStatus = 'REQUIRED';
 assert.equal(await api.showAdMobBanner(), false);
 assert.equal(s.shows, 0);
});

test('banner rechecks age and entitlement after asynchronous consent lookup', async () => {
 const { s, api } = await fixture();
 let complete;
 s.resolveConsent = new Promise(resolve => { complete = resolve; });
 const shown = api.showAdMobBanner();
 for (let i = 0; i < 5 && !s.requests; i++) await Promise.resolve();
 assert.equal(s.requests, 1);
 s.age = 17;
 complete();
 assert.equal(await shown, false);
 assert.equal(s.shows, 0);
});

test('foreground leaves an attached banner alone and restores a retained hidden banner', async () => {
 const {s,api}=await fixture();
 assert.equal(await api.showAdMobBanner(),true);
 s.attached=true; s.retained=true; s.advance=10000;
 document.visibilityState='hidden';
 assert.equal(await api.showAdMobBanner(true),false);
 assert.equal(await api.bannerActuallyVisible(),false);
 document.visibilityState='visible';
 assert.equal(await api.showAdMobBanner(true),true);
 assert.equal(await api.bannerActuallyVisible(),true);
 assert.equal(s.shows,1); assert.equal(s.resumes,0); assert.equal(s.removes,0);
 s.attached=false; s.advance+=3000;
 await Promise.all([api.showAdMobBanner(true),api.showAdMobBanner(true)]);
 assert.equal(s.resumes,1);assert.equal(s.shows,1);
 assert.equal(await api.bannerActuallyVisible(),true);
});

test('lost banner recovers once after foreground, without inventing a displayed ad', async () => {
 const {s,api}=await fixture();
 await api.showAdMobBanner();
 assert.equal(await api.bannerActuallyVisible(),false);
 await api.showAdMobBanner(true);
 assert.equal(s.shows,1); assert.equal(s.resumes,0);
 s.advance=10000;
 await Promise.all([api.showAdMobBanner(true),api.showAdMobBanner(true)]);
 assert.equal(s.resumes,1); assert.equal(s.removes,1); assert.equal(s.shows,2);
 assert.equal(await api.bannerActuallyVisible(),false);
 s.attached=true;
 assert.equal(await api.bannerActuallyVisible(),true);
});

test('foreground never recovers inventory for Premium, lost consent or revoked adult access', async () => {
 for (const change of [s=>{s.premium=true;},s=>{s.consent=false;},s=>{s.age=16;}]){
   const {s,api}=await fixture(); await api.showAdMobBanner(); s.advance=10000;
   change(s); assert.equal(await api.showAdMobBanner(true),false);
   assert.equal(s.shows,1);
 }
});
