import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chatLength } from './on-device.web.ts';

test('chatLength keeps two whole sentences', () => {
  assert.equal(chatLength(' I build rockets. And cars! Also tunnels. Plus'), 'I build rockets. And cars!');
  assert.equal(chatLength('Mostly rockets right now. Cut off mid'), 'Mostly rockets right now.');
  assert.equal(chatLength('no full stop here'), 'no full stop here');
});
