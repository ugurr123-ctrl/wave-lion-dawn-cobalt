import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oneDelayedRecovery } from '../src/flora/adRecovery.ts';

test('coalesces failure callbacks and permits only one delayed recovery', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let runs = 0;
  const recovery = oneDelayedRecovery(() => { runs++; }, 60_000);
  recovery.schedule();
  recovery.schedule();
  t.mock.timers.tick(59_999);
  assert.equal(runs, 0);
  t.mock.timers.tick(1);
  assert.equal(runs, 1);
  recovery.schedule();
  t.mock.timers.tick(60_000);
  assert.equal(runs, 1);
});

test('success or teardown cancels pending recovery', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const recovery = oneDelayedRecovery(() => assert.fail('cancelled retry ran'), 4_000);
  recovery.schedule();
  recovery.cancel();
  t.mock.timers.tick(4_000);
});
