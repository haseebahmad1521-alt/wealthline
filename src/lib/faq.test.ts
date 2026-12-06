/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bestAnswer, profileFaq } from './faq.ts';

const base = { age: null, residence: null, citizenship: null, main_source: null, net_worth_usd: null, as_of: null, rank: null };

test('profileFaq only answers what is recorded', () => {
  assert.deepEqual(profileFaq(base), []);
  const faq = profileFaq({ ...base, age: 54, net_worth_usd: 412_300_000_000, as_of: '2026-10-01T00:00:00Z' });
  assert.equal(faq.length, 2);
  assert.equal(faq[0].answer, "I'm 54.");
  assert.match(faq[1].answer, /\$412\.3B as of October 1, 2026/);
});

test('bestAnswer needs a close match', () => {
  const faq = profileFaq({ ...base, age: 54, residence: 'Austin' });
  const vectors = [[[1, 0, 0]], [[0, 1, 0]]];
  assert.equal(bestAnswer([0.9, 0.1, 0], faq, vectors), "I'm 54.");
  assert.equal(bestAnswer([0.5, 0.5, 0.7], faq, vectors), null);
});
