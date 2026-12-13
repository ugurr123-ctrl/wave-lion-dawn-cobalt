import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as access from '../src/flora/ageAccess.ts';

test('requires a fresh explicit opt-in and stores only the declaration', () => {
  const store = new Map([['flora-ad-audience-v1', 'adult'], ['flora-profile', 'existing']]);
  globalThis.window = new EventTarget();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k,v) => store.set(k,v) };
  let changes = 0;
  const unsubscribe = access.subscribeAdultAccess(() => { changes++; });
  assert.equal(access.hasAdultAccess(), false);
  assert.equal(access.confirmAdultAccess(false), false);
  assert.equal(changes, 0);
  assert.equal(access.hasAdultAccess(), false);
  assert.equal(access.confirmAdultAccess(true), true);
  assert.equal(access.hasAdultAccess(), true);
  assert.equal(store.get(access.ADULT_ACCESS_KEY), 'confirmed');
  assert.equal(store.get('flora-profile'), 'existing');
  assert.equal(changes, 1);
  store.delete(access.ADULT_ACCESS_KEY);
  access.notifyAdultAccessChange();
  assert.equal(access.hasAdultAccess(), false);
  assert.equal(changes, 2);
  unsubscribe();
  access.notifyAdultAccessChange();
  assert.equal(changes, 2);
});

test('fails closed if device storage throws or refuses to persist the declaration', () => {
  globalThis.window = new EventTarget();
  globalThis.localStorage = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
  assert.equal(access.hasAdultAccess(), false);
  assert.equal(access.confirmAdultAccess(true), false);
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  assert.equal(access.confirmAdultAccess(true), false);
  assert.equal(access.hasAdultAccess(), false);
});
