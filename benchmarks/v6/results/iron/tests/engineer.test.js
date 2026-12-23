'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { key, legacyString, legacyArray, empty, slot, envelope, storage, open } = require('./harness');

function assertConflict(app) {
  assert.equal(app.warning(), true);
  assert.equal(app.elements['use-latest'].hidden, false);
  assert.match(app.shown('save-notice'), /conflict/i);
}

test('an inaccessible selection acknowledgement can merge disjoint route changes', () => {
  const store = storage();
  const one = open(store);
  store.failure = 'unconfirmed';
  one.change('visitor', 'b');
  assert.deepEqual(store.saved(), envelope(2, 'b', empty(), empty()));
  assert.equal(one.warning(), true);

  store.failure = '';
  store.readFailure = false;
  const two = open(store);
  two.change('visitor', 'a');
  two.play('E');
  one.play('.');

  assert.deepEqual(store.saved(), envelope(5, 'b', slot('spring', 'E'), slot('spring', '.')));
  assert.equal(one.warning(), false);
  one.change('visitor', 'a');
  assert.equal(one.shown('turn'), '1 / 14');
});

test('confirmation of an unacknowledged initialization preserves later edits on both slots', () => {
  const legacy = JSON.stringify({ version: 1, mode: 'neap', actions: 'E.' });
  const store = storage({ [legacyString]: legacy });
  store.failure = 'unconfirmed';
  const app = open(store);
  assert.deepEqual(store.saved(), envelope(1, 'a', slot('neap', 'E.'), empty()));
  assert.equal(app.warning(), true);
  app.click('undo');
  app.change('visitor', 'b');
  app.play('N');
  assert.equal(app.shown('status'), 'Lost');
  store.failure = '';
  store.readFailure = false;
  app.change('visitor', 'a');
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(app.elements.redo.disabled, false);
  assert.deepEqual(store.saved(), envelope(2, 'a', slot('neap', 'E.', 1), slot('spring', 'N')));
  assert.equal(app.warning(), false);
  assert.equal(store.data.get(legacyString), legacy);
});

test('receipt of a successful write after a thrown response establishes the new base', () => {
  const store = storage();
  const app = open(store);
  const setItem = store.setItem.bind(store);
  store.setItem = (name, value) => {
    setItem(name, value);
    throw new Error('storage acknowledged with an exception');
  };
  app.play('E');
  assert.deepEqual(store.saved(), envelope(2, 'a', slot('spring', 'E'), empty()));
  store.setItem = setItem;
  app.click('undo');
  assert.deepEqual(store.saved(), envelope(3, 'a', slot('spring', 'E', 0), empty()));
  assert.equal(app.warning(), false);
});

test('a refused write with unavailable acknowledgement can be retried from the last durable bytes', () => {
  const store = storage();
  const app = open(store);
  const setItem = store.setItem.bind(store);
  store.setItem = (name, value) => {
    store.failure = 'throw';
    store.readFailure = true;
    setItem(name, value);
  };
  app.play('E');
  app.change('visitor', 'b');
  app.play('N');
  assert.equal(app.warning(), true);
  assert.deepEqual(store.saved(), envelope(1, 'a', empty(), empty()));
  store.setItem = setItem;
  store.failure = '';
  store.readFailure = false;
  app.change('visitor', 'a');
  assert.deepEqual(store.saved(), envelope(2, 'a', slot('spring', 'E'), slot('spring', 'N')));
  assert.equal(app.warning(), false);
});

test('retrying an interrupted fallback import retains the legacy voyage and visitor B redo history', () => {
  const fallback = JSON.stringify({ version: 1, mode: 'neap', actions: ['E', '.'] });
  const store = storage({ [legacyString]: 'unusable', [legacyArray]: fallback, unrelated: 'keep' });
  const getItem = store.getItem.bind(store);
  store.getItem = name => {
    if (name === legacyArray) throw new Error('fallback temporarily unavailable');
    return getItem(name);
  };
  const app = open(store);
  app.change('visitor', 'b');
  app.play('E.');
  app.click('undo');
  assert.equal(app.warning(), true);
  assert.equal(store.writes.length, 0);

  store.getItem = getItem;
  app.change('visitor', 'a');
  assert.deepEqual(store.saved(), envelope(1, 'a', slot('neap', 'E.'), slot('spring', 'E.', 1)));
  assert.equal(app.warning(), false);
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.elements.mode.value, 'neap');
  assert.equal(store.data.get(legacyArray), fallback);
  assert.equal(store.data.get(legacyString), 'unusable');
  assert.equal(store.data.get('unrelated'), 'keep');
  assert.ok(store.writes.every(([name]) => name === key));
  app.change('visitor', 'b');
  app.click('redo');
  assert.equal(app.shown('turn'), '2 / 14');
});

test('an inaccessible legacy voyage cannot be masked by conflicting local play', () => {
  for (const restart of [false, true]) {
    const legacy = JSON.stringify({ version: 1, mode: 'neap', actions: 'E.' });
    const store = storage({ [legacyString]: legacy });
    store.readFailure = true;
    const app = open(store);
    app.play('E');
    if (restart) app.click('restart');
    store.readFailure = false;
    app.change('visitor', 'b');
    app.play('.');
    app.change('visitor', 'a');
    assertConflict(app);
    assert.equal(app.shown('turn'), restart ? '0 / 14' : '1 / 14');
    assert.equal(app.elements.mode.value, 'spring');
    assert.equal(store.data.has(key), false);
    assert.equal(store.writes.length, 0);
    app.click('use-latest');
    assertConflict(app);

    // A different screen can finish the migration. Explicit recovery then
    // adopts the latest durable result and normal play continues.
    const other = open(store);
    other.change('visitor', 'b');
    const raw = store.data.get(key);
    const writes = store.writes.length;
    app.click('use-latest');
    assert.equal(app.warning(), false);
    assert.equal(app.elements.visitor.value, 'b');
    assert.equal(app.shown('turn'), '0 / 14');
    assert.equal(store.writes.length, writes);
    assert.equal(store.data.get(key), raw);
    app.change('visitor', 'a');
    assert.equal(app.shown('turn'), '2 / 14');
    assert.equal(app.elements.mode.value, 'neap');
    assert.equal(store.data.get(legacyString), legacy);
  }
});

test('a newly readable current record supersedes interrupted legacy migration only with consent', () => {
  const legacy = JSON.stringify({ version: 1, mode: 'neap', actions: 'E.' });
  const store = storage({ [legacyString]: legacy });
  store.readFailure = true;
  const app = open(store);
  app.play('.');
  store.readFailure = false;
  const external = JSON.stringify(envelope(7, 'b', slot('neap', 'E'), slot('spring', 'N', 0)), null, 2);
  store.data.set(key, external);
  app.play('E');
  assertConflict(app);
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(store.data.get(key), external);
  assert.equal(store.writes.length, 0);
  app.click('use-latest');
  assert.equal(app.warning(), false);
  assert.equal(app.elements.visitor.value, 'b');
  assert.equal(app.elements.redo.disabled, false);
  assert.equal(store.data.get(key), external);
  assert.equal(store.writes.length, 0);
  app.click('redo');
  assert.equal(app.shown('status'), 'Lost');
  assert.deepEqual(store.saved(), envelope(8, 'b', slot('neap', 'E'), slot('spring', 'N')));
  assert.equal(store.data.get(legacyString), legacy);
});
