'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { key, legacyString, legacyArray, empty, slot, envelope, storage, open } = require('./harness');

function assertConflict(app) {
  assert.equal(app.warning(), true);
  assert.equal(app.elements['use-latest'].hidden, false);
  assert.match(app.shown('save-notice'), /conflict/i);
}

test('an unconfirmed durable action survives a remote disjoint voyage and later local edit', () => {
  const store = storage();
  const first = open(store);
  store.failure = 'unconfirmed';
  first.play('E');
  assert.equal(first.warning(), true);
  // A second in-memory move happens while the confirmation read is unavailable.
  first.play('.');
  assert.equal(first.shown('turn'), '2 / 14');
  assert.deepEqual(store.saved(), envelope(2, 'a', slot('spring', 'E'), empty()));

  store.failure = '';
  store.readFailure = false;
  const second = open(store);
  second.change('visitor', 'b');
  second.change('mode', 'neap');
  second.play('E.');
  second.click('undo');
  const latest = store.saved();
  const writes = store.writes.length;

  first.play('E');
  assert.equal(first.warning(), false);
  assert.equal(first.shown('turn'), '3 / 14');
  assert.equal(store.writes.length, writes + 1);
  assert.deepEqual(store.saved(), envelope(latest.rev + 1, 'a',
    slot('spring', 'E.E'), slot('neap', 'E.', 1)));

  const reopened = open(store);
  reopened.change('visitor', 'b');
  assert.equal(reopened.elements.redo.disabled, false);
  reopened.click('redo');
  assert.equal(reopened.shown('turn'), '2 / 14');
  assert.deepEqual(store.saved().slots.a, slot('spring', 'E.E'));
});

test('remote restart of an unconfirmed durable action must not resurrect the old voyage', () => {
  const store = storage();
  const first = open(store);
  store.failure = 'unconfirmed';
  first.play('E');
  store.failure = '';
  store.readFailure = false;
  const second = open(store);
  second.click('restart');
  second.change('visitor', 'b');
  second.play('N');
  const raw = store.data.get(key);
  const writes = store.writes.length;

  first.play('.');
  assertConflict(first);
  assert.equal(first.shown('turn'), '2 / 14');
  first.change('visitor', 'b');
  first.play('E');
  first.change('visitor', 'a');
  assert.equal(first.shown('turn'), '2 / 14');
  assert.equal(store.data.get(key), raw);
  assert.equal(store.writes.length, writes);

  first.click('use-latest');
  assert.equal(first.warning(), false);
  assert.equal(first.elements.visitor.value, 'b');
  assert.equal(first.shown('status'), 'Lost');
  assert.equal(store.data.get(key), raw);
  first.change('visitor', 'a');
  assert.equal(first.shown('turn'), '0 / 14');
  assert.equal(first.elements.redo.disabled, true);
  assert.deepEqual(store.saved().slots.b, slot('spring', 'N'));
});

test('a verified ignored or refused write retries even after several remote disjoint edits', () => {
  for (const failure of ['silent', 'throw']) {
    const store = storage();
    const first = open(store);
    const second = open(store);
    store.failure = failure;
    first.play('E');
    assert.equal(first.warning(), true);
    store.failure = '';
    second.change('visitor', 'b');
    second.change('mode', 'neap');
    second.play('E.');
    second.click('undo');
    const rev = store.saved().rev;

    first.change('visitor', 'b');
    assert.equal(first.warning(), false);
    assert.equal(first.elements.mode.value, 'neap');
    assert.equal(first.elements.redo.disabled, false);
    assert.deepEqual(store.saved(), envelope(rev + 1, 'b',
      slot('spring', 'E'), slot('neap', 'E.', 1)));
    first.click('redo');
    assert.deepEqual(open(store).shown('turn'), '2 / 14');
    assert.deepEqual(store.saved().slots.a, slot('spring', 'E'));
  }
});

test('conflict holds both terminal histories through further play, recovery and reopen', () => {
  const win = 'EESN.EEEESSSS';
  const source = envelope(12, 'a', slot('spring', win, win.length - 1), slot('neap', '.N', 1));
  const store = storage({ [key]: JSON.stringify(source) });
  const first = open(store);
  const second = open(store);

  second.click('restart');
  const raw = store.data.get(key);
  const writes = store.writes.length;
  first.click('redo');
  assert.equal(first.shown('status'), 'Won');
  assertConflict(first);
  first.change('visitor', 'b');
  first.click('redo');
  assert.equal(first.shown('status'), 'Lost');
  first.change('visitor', 'a');
  assert.equal(first.shown('status'), 'Won');
  first.click('undo');
  assert.equal(first.elements.redo.disabled, false);
  assert.equal(store.data.get(key), raw);
  assert.equal(store.writes.length, writes);

  first.click('use-latest');
  assert.equal(first.warning(), false);
  first.change('visitor', 'b');
  first.click('redo');
  const reopened = open(store);
  assert.equal(reopened.shown('status'), 'Lost');
  reopened.change('visitor', 'a');
  assert.equal(reopened.shown('turn'), '0 / 14');
  assert.deepEqual(store.saved().slots, { a: empty(), b: slot('neap', '.N') });
});

test('migration with unconfirmed initialization merges a later remote visitor and preserves legacy', () => {
  const stringSave = JSON.stringify({ version: 1, mode: 'neap', actions: 'E' });
  const arraySave = JSON.stringify({ version: 1, mode: 'spring', actions: ['.'] });
  const store = storage({ [legacyString]: stringSave, [legacyArray]: arraySave, unrelated: 'preserve' });
  store.failure = 'unconfirmed';
  const first = open(store);
  assert.equal(first.shown('turn'), '1 / 14');
  assert.equal(first.elements.mode.value, 'neap');
  first.play('.');
  assert.equal(first.warning(), true);

  store.failure = '';
  store.readFailure = false;
  const second = open(store);
  second.change('visitor', 'b');
  second.play('N');
  second.click('undo');
  const rev = store.saved().rev;

  first.change('visitor', 'b');
  assert.equal(first.warning(), false);
  assert.equal(first.shown('turn'), '0 / 14');
  assert.equal(first.elements.redo.disabled, false);
  assert.deepEqual(store.saved(), envelope(rev + 1, 'b',
    slot('neap', 'E.'), slot('spring', 'N', 0)));
  const reopened = open(store);
  reopened.click('redo');
  assert.equal(reopened.shown('status'), 'Lost');
  assert.equal(store.data.get(legacyString), stringSave);
  assert.equal(store.data.get(legacyArray), arraySave);
  assert.equal(store.data.get('unrelated'), 'preserve');
  assert.ok(store.writes.every(([name]) => name === key));
});

test('repair of one slot and an unconfirmed undo preserve both remote and local histories', () => {
  const original = envelope(9, 'b', slot('spring', 'NE', 0), slot('spring', 'EE'));
  const raw = JSON.stringify(original);
  const store = storage({ [key]: raw });
  const first = open(store);
  assert.equal(first.warning(), true);
  assert.equal(store.data.get(key), raw);
  store.failure = 'unconfirmed';
  first.click('undo');
  assert.deepEqual(store.saved(), envelope(10, 'b', empty(), slot('spring', 'EE', 1)));

  store.failure = '';
  store.readFailure = false;
  const second = open(store);
  second.change('visitor', 'a');
  second.change('mode', 'neap');
  second.play('.');
  const rev = store.saved().rev;

  first.play('.');
  assert.equal(first.warning(), false);
  assert.equal(first.elements.redo.disabled, true);
  assert.deepEqual(store.saved(), envelope(rev + 1, 'b',
    slot('neap', '.'), slot('spring', 'E.')));
  first.change('visitor', 'a');
  assert.equal(first.elements.mode.value, 'neap');
  assert.equal(first.shown('turn'), '1 / 14');
  assert.equal(open(store).shown('turn'), '1 / 14');
});
