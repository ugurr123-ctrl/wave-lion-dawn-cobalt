import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
async function fixture() {
 const s = { age: 25, premium: false, checked: true, consent: true, requests: 0, shows: 0, removes: 0 };
 globalThis.window = new EventTarget(); globalThis.localStorage = { getItem: () => JSON.stringify({ age: s.age }) };
 globalThis.__adsMock = { Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
  AdmobConsentStatus: { REQUIRED: 'REQUIRED' }, BannerAdPosition: { BOTTOM_CENTER: 'bottom' }, BannerAdSize: { BANNER: 'banner' }, MaxAdContentRating: { ParentalGuidance: 'PG' },
  isPremiumActive: () => s.premium, premiumChecked: () => s.checked,
  AdMob: { requestConsentInfo: async () => { s.requests++; return { status: 'OBTAINED', canRequestAds: s.consent }; }, initialize: async () => {}, showBanner: async () => { s.shows++; }, removeBanner: async () => { s.removes++; } } };
 let source = (await readFile(new URL('../src/flora/admob.ts', import.meta.url), 'utf8')).replace(/^import .*$/gm,'')
  .replaceAll('import.meta.env.VITE_FLORIA_ADS_ENABLED', "'true'").replaceAll('import.meta.env.DEV', 'false');
 source = 'const { Capacitor, AdMob, AdmobConsentStatus, BannerAdPosition, BannerAdSize, MaxAdContentRating, isPremiumActive, premiumChecked } = globalThis.__adsMock;\n' + source;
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
