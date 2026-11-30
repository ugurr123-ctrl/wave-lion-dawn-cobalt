import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function fixture() {
  let info = { entitlements: { active: {} }, managementURL: null };
  const pkg = { packageType: 'MONTHLY', product: { identifier: 'floria.premium.monthly', priceString: '₺99,99' } };
  const state = { fail: false, configureCalls: 0 };
  globalThis.window = new EventTarget();
  globalThis.__premiumMock = {
    cap: { isNativePlatform: () => true, getPlatform: () => 'ios' },
    sdk: {
      configure: async () => { state.configureCalls++; },
      addCustomerInfoUpdateListener: async () => 'listener',
      getOfferings: async () => ({ current: { availablePackages: [pkg] } }),
      getCustomerInfo: async () => ({ customerInfo: info }),
      purchasePackage: async () => { if (state.fail) throw { userCancelled: true }; return { customerInfo: info }; },
      restorePurchases: async () => ({ customerInfo: info }),
    },
  };
  let source = await readFile(new URL('../src/flora/premium.ts', import.meta.url), 'utf8');
  source = source.replace(/^import .*$/gm, '').replaceAll('import.meta.env.VITE_REVENUECAT_IOS_API_KEY', "'appl_test'")
    .replaceAll('import.meta.env.VITE_REVENUECAT_ANDROID_API_KEY', "'goog_test'");
  const js = ts.transpileModule('const { cap: Capacitor, sdk: Purchases } = globalThis.__premiumMock;\n' + source,
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const api = await import('data:text/javascript;base64,' + Buffer.from(js + '\n//' + Math.random()).toString('base64'));
  return { api, state, activate: (until = '2099-01-01T00:00:00Z') => {
    info = { entitlements: { active: { floria_premium: { isActive: true, expirationDate: until, productIdentifier: pkg.product.identifier } } }, managementURL: 'https://apps.apple.com/account/subscriptions' };
  } };
}
test('prices come from store and repeated initialization configures SDK once', async () => {
  const { api, state } = await fixture();
  const plans = await api.loadStorePlans(); await api.refreshPremium();
  assert.equal(plans[0].price, '₺99,99'); assert.equal(state.configureCalls, 1); assert.equal(api.isPremiumActive(), false);
});
test('cancelled purchase never unlocks premium', async () => {
  const { api, state } = await fixture(); await api.loadStorePlans(); state.fail = true;
  await assert.rejects(api.purchasePlan('month')); assert.equal(api.isPremiumActive(), false);
});
test('pending purchase does not unlock; restore uses verified entitlement and expiry', async () => {
  const { api, activate } = await fixture(); await api.loadStorePlans();
  assert.equal(await api.purchasePlan('month'), null);
  activate(); assert.ok(await api.restorePlan()); assert.equal(api.isPremiumActive(), true);
  activate('2020-01-01T00:00:00Z'); await api.refreshPremium(); assert.equal(api.isPremiumActive(), false);
});
