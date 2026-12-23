'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { key, legacyString, legacyArray, empty, slot, envelope, storage, open } = require('./harness');

function restartAfterUnconfirmedSave() {
  const store = storage();
  const first = open(store);
  store.failure = 'unconfirmed';
  first.play('E');
  assert.deepEqual(store.saved(), envelope(2, 'a', slot('spring', 'E'), empty()));
  assert.equal(first.warning(), true);
  // The write reached storage, but this screen is still unable to read it.
  first.click('restart');
  assert.equal(first.shown('turn'), '0 / 14');
  assert.equal(first.warning(), true);
  store.readFailure = false;
  store.failure = '';
  return { store, first, second: open(store) };
}

test('a later unconfirmed-write restart survives a disjoint remote edit', () => {
  const { store, first, second } = restartAfterUnconfirmedSave();
  second.change('visitor', 'b');
  second.play('.');
  assert.deepEqual(store.saved(), envelope(4, 'b', slot('spring', 'E'), slot('spring', '.')));
  const external = store.data.get(key);
  const writes = store.writes.length;

  first.change('visitor', 'b');
  first.change('visitor', 'a');
  assert.equal(first.shown('turn'), '0 / 14', 'Do not revive the locally restarted voyage');
  assert.equal(first.elements.undo.disabled, true);
  assert.equal(first.elements.redo.disabled, true);

  // A conservative implementation may hold the uncertain base for consent.
  // Either way, it must retain the local restart and the remote B voyage.
  if (first.warning()) {
    assert.equal(first.elements['use-latest'].hidden, false);
    assert.match(first.shown('save-notice'), /conflict/i);
    assert.equal(store.data.get(key), external);
    assert.equal(store.writes.length, writes);
  } else {
    assert.deepEqual(store.saved().slots, { a: empty(), b: slot('spring', '.') });
    assert.equal(store.saved().active, 'a');
    assert.equal(store.saved().rev, 6);
  }
});

test('a later unconfirmed-write restart conflicts with a same-slot remote edit', () => {
  const { store, first, second } = restartAfterUnconfirmedSave();
  second.play('.');
  assert.deepEqual(store.saved(), envelope(3, 'a', slot('spring', 'E.'), empty()));
  const external = store.data.get(key);
  const writes = store.writes.length;

  first.change('visitor', 'b');
  assert.equal(first.warning(), true, 'Pending restart conflicts with the external route');
  assert.equal(first.elements['use-latest'].hidden, false);
  assert.match(first.shown('save-notice'), /conflict/i);
  assert.equal(store.data.get(key), external);
  assert.equal(store.writes.length, writes);
  first.change('visitor', 'a');
  assert.equal(first.shown('turn'), '0 / 14');
  assert.equal(first.elements.undo.disabled, true);
  assert.equal(first.elements.redo.disabled, true);
  assert.equal(store.data.get(key), external);
  assert.equal(store.writes.length, writes);
});

test('the exact unconfirmed durable record permits the later restart to be saved', () => {
  const { store, first } = restartAfterUnconfirmedSave();
  first.change('visitor', 'b');
  assert.equal(first.warning(), false);
  assert.deepEqual(store.saved(), envelope(3, 'b', empty(), empty()));
});

test('a known ignored write, then restart, can still merge a disjoint external edit', () => {
  const store = storage();
  const first = open(store);
  store.failure = 'silent';
  first.play('E');
  assert.deepEqual(store.saved(), envelope(1, 'a', empty(), empty()));
  store.readFailure = true;
  first.click('restart');
  assert.equal(first.shown('turn'), '0 / 14');
  store.failure = '';
  store.readFailure = false;
  const second = open(store);
  second.change('visitor', 'b');
  second.play('.');
  const external = store.data.get(key);
  const writes = store.writes.length;

  first.change('visitor', 'b');
  assert.equal(first.warning(), false);
  assert.equal(first.shown('turn'), '1 / 14');
  assert.equal(store.data.get(key), external);
  assert.equal(store.writes.length, writes);
  first.change('visitor', 'a');
  assert.equal(first.shown('turn'), '0 / 14');
  assert.deepEqual(store.saved(), envelope(4, 'a', empty(), slot('spring', '.')));
});

for (const failOn of [key, legacyString]) {
  test(`legacy visitor A survives loss of read access at ${failOn}`, () => {
    const legacy = JSON.stringify({ version: 1, mode: 'neap', actions: 'E.' });
    const fallback = JSON.stringify({ version: 1, mode: 'spring', actions: ['N'] });
    const store = storage({ [legacyString]: legacy, [legacyArray]: fallback, unrelated: 'keep' });
    const getItem = store.getItem.bind(store);
    store.getItem = name => {
      if (name === failOn) store.readFailure = true;
      return getItem(name);
    };
    const app = open(store);
    assert.equal(app.warning(), true);
    assert.equal(store.data.has(key), false);
    assert.equal(store.writes.length, 0);

    store.getItem = getItem;
    store.readFailure = false;
    app.change('visitor', 'b');
    app.play('.');
    assert.equal(app.warning(), false);
    assert.deepEqual(store.saved().slots, { a: slot('neap', 'E.'), b: slot('spring', '.') },
      `Retry migration after the failed ${failOn} read; B never edited A`);
    assert.equal(store.saved().active, 'b');
    assert.equal(store.data.get(legacyString), legacy);
    assert.equal(store.data.get(legacyArray), fallback);
    assert.equal(store.data.get('unrelated'), 'keep');
    assert.ok(store.writes.every(([name]) => name === key));
    app.change('visitor', 'a');
    assert.equal(app.elements.mode.value, 'neap');
    assert.equal(app.shown('turn'), '2 / 14');
  });
}
