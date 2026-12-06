import assert from 'node:assert/strict';
import test from 'node:test';

import { initialsOf, monogramSvg } from './monogram.ts';

test('initials drop "& family" and take two words', () => {
  assert.equal(initialsOf('Zhou Qunfei & family'), 'ZQ');
  assert.equal(initialsOf('R. Budi Hartono'), 'RB');
  assert.equal(initialsOf('Madonna'), 'M');
});

test('the same name always draws the same avatar, different names differ', () => {
  assert.equal(monogramSvg('Jeff Yass'), monogramSvg('Jeff Yass'));
  assert.notEqual(monogramSvg('Jeff Yass'), monogramSvg('John Mars'));
});

test('names are escaped in the markup', () => {
  assert.ok(!monogramSvg('<b> "x"').includes('<b>'));
});
