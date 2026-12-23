'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { key, empty, slot, envelope, storage, open } = require('./harness');

function assertConflict(app) {
  assert.equal(app.warning(), true);
  assert.match(app.shown('save-notice'), /conflict/i);
  assert.equal(app.elements['use-latest'].hidden, false);
}

test('a refused write cannot acknowledge an identical later write by another screen', () => {
  const store = storage();
  const local = open(store);
  const remote = open(store);

  store.failure = 'throw';
  local.play('E');
  assert.equal(local.shown('turn'), '1 / 14');
  assert.equal(local.warning(), true);
  assert.deepEqual(store.saved(), envelope(1, 'a', empty(), empty()));
  store.failure = '';

  // A second screen makes the very same edit while the first is unsaved.
  remote.play('E');
  const external = store.data.get(key);
  const writes = store.writes.length;
  local.play('.');
  assertConflict(local);
  assert.equal(local.shown('turn'), '2 / 14');
  assert.equal(store.data.get(key), external);
  assert.equal(store.writes.length, writes);

  local.change('visitor', 'b');
  local.play('N');
  assert.equal(local.shown('status'), 'Lost');
  assertConflict(local);
  assert.equal(store.data.get(key), external);
  assert.equal(store.writes.length, writes);

  local.click('use-latest');
  assert.equal(local.warning(), false);
  assert.equal(local.elements.visitor.value, 'a');
  assert.equal(local.shown('turn'), '1 / 14');
  assert.equal(local.elements['use-latest'].hidden, true);
  assert.equal(store.writes.length, writes);
  local.play('.');
  assert.deepEqual(open(store).elements.visitor.value, 'a');
  assert.deepEqual(store.saved(), envelope(3, 'a', slot('spring', 'E.'), empty()));
});

test('a remote repair of a clean sibling can merge into a local healthy-slot edit', () => {
  const store = storage({ [key]: JSON.stringify(envelope(9, 'b', slot('spring', 'NE'), slot('neap', 'E.', 1))) });
  const local = open(store);
  const remote = open(store);
  assert.equal(local.warning(), true);
  assert.equal(local.shown('turn'), '1 / 14');

  remote.change('visitor', 'a');
  remote.change('mode', 'neap');
  remote.play('N');
  const writes = store.writes.length;
  assert.equal(remote.shown('status'), 'Lost');

  local.click('redo');
  assert.equal(local.warning(), false);
  assert.equal(local.elements.visitor.value, 'b');
  assert.equal(local.shown('turn'), '2 / 14');
  assert.equal(store.writes.length, writes + 1);
  assert.deepEqual(store.saved(), envelope(13, 'b', slot('neap', 'N'), slot('neap', 'E.')));

  local.change('visitor', 'a');
  assert.equal(local.shown('status'), 'Lost');
  assert.equal(local.elements.mode.value, 'neap');
  const reopened = open(store);
  assert.equal(reopened.shown('status'), 'Lost');
  reopened.change('visitor', 'b');
  assert.equal(reopened.shown('turn'), '2 / 14');
  assert.equal(reopened.warning(), false);
});

test('a user edit to an initially repaired slot still protects it from a remote repair', () => {
  const store = storage({ [key]: JSON.stringify(envelope(9, 'a', slot('spring', 'NE'), empty())) });
  const local = open(store);
  const remote = open(store);
  store.failure = 'silent';
  local.play('E');
  store.failure = '';
  remote.change('mode', 'neap');
  const external = store.data.get(key);
  const writes = store.writes.length;
  local.change('visitor', 'b');
  assertConflict(local);
  assert.equal(store.data.get(key), external);
  assert.equal(store.writes.length, writes);
  local.change('visitor', 'a');
  assert.equal(local.elements.mode.value, 'spring');
  assert.equal(local.shown('turn'), '1 / 14');
  assertConflict(local);
  assert.equal(store.data.get(key), external);
});
