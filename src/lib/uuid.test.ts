/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { uuid } from './uuid.ts';

test('makes distinct version 4 UUIDs', () => {
  const a = uuid();
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(a, uuid());
});
