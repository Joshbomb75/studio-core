'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { key, legacyString, legacyArray, empty, slot, envelope, storage, open } = require('./harness');

function assertMigrationSafe(store, app, expectedA, expectedB) {
  const durable = store.data.get(key);
  if (durable === undefined) {
    // A refusal is safe when the old voyage cannot be reconciled yet.
    assert.equal(app.warning(), true);
  } else {
    const saved = store.saved();
    assert.deepEqual(saved.slots.a, expectedA, 'creating v2 must not hide the saved legacy voyage');
    assert.deepEqual(saved.slots.b, expectedB, 'the newly played visitor must survive migration');
  }
}

test('recovery from unavailable initial reads must not hide a legacy visitor A', () => {
  const legacy = JSON.stringify({ version: 1, mode: 'neap', actions: 'E.' });
  const store = storage({ [legacyString]: legacy });
  store.readFailure = true;
  const app = open(store);
  app.change('visitor', 'b');
  app.play('E');
  assert.equal(app.shown('turn'), '1 / 14');
  store.readFailure = false;
  app.play('.');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.elements.visitor.value, 'b');
  assertMigrationSafe(store, app, slot('neap', 'E.'), slot('spring', 'E.'));
  assert.equal(store.data.get(legacyString), legacy);
});

test('a refused legacy read after a confirmed missing v2 must not suppress the legacy fallback on retry', () => {
  const invalid = '{';
  const legacy = JSON.stringify({ version: 1, mode: 'neap', actions: ['E', '.'] });
  const store = storage({ [legacyString]: invalid, [legacyArray]: legacy });
  const getItem = store.getItem;
  let refuse = true;
  store.getItem = function (name) {
    if (refuse && name === legacyArray) throw new Error('legacy read unavailable');
    return getItem.call(this, name);
  };
  const app = open(store);
  assert.equal(store.data.get(key), undefined);
  assert.equal(app.warning(), true);
  refuse = false;
  app.change('visitor', 'b');
  app.play('E');
  assert.equal(app.shown('turn'), '1 / 14');
  assertMigrationSafe(store, app, slot('neap', 'E.'), slot('spring', 'E'));
  assert.equal(store.data.get(legacyString), invalid);
  assert.equal(store.data.get(legacyArray), legacy);
});

test('a remote cursor-only edit of the target slot still protects the complete local history', () => {
  const store = storage({ [key]: JSON.stringify(envelope(5, 'a', slot('spring', 'EE.', 1), empty())) });
  const first = open(store);
  const second = open(store);
  second.click('redo');
  const raw = store.data.get(key);
  const writes = store.writes.length;
  first.click('undo');
  assert.equal(first.shown('turn'), '0 / 14');
  assert.equal(first.elements.redo.disabled, false);
  assert.equal(first.warning(), true);
  assert.match(first.shown('save-notice'), /conflict/i);
  assert.equal(first.elements['use-latest'].hidden, false);
  assert.equal(store.data.get(key), raw);
  assert.equal(store.writes.length, writes);
  first.click('use-latest');
  assert.equal(first.shown('turn'), '2 / 14');
  assert.equal(first.warning(), false);
  assert.equal(store.writes.length, writes);
});

test('an unconfirmed successful write followed by unavailable read preserves both slots and retries atomically', () => {
  const store = storage();
  const app = open(store);
  store.failure = 'unconfirmed';
  app.play('E');
  assert.deepEqual(store.saved(), envelope(2, 'a', slot('spring', 'E'), empty()));
  app.change('visitor', 'b');
  app.play('.');
  assert.equal(app.warning(), true);
  assert.equal(app.shown('turn'), '1 / 14');
  store.failure = '';
  store.readFailure = false;
  app.change('visitor', 'a');
  assert.deepEqual(store.saved(), envelope(3, 'a', slot('spring', 'E'), slot('spring', '.')));
  assert.equal(app.warning(), false);
});
