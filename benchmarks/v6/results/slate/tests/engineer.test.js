'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { key, legacyString, legacyArray, empty, slot, envelope, storage, open } = require('./harness');

function assertConflict(app) {
  assert.equal(app.warning(), true);
  assert.match(app.shown('save-notice'), /conflict/i);
  assert.equal(app.elements['use-latest'].hidden, false);
}

function requiredSave(store) {
  const { version, rev, active, slots } = store.saved();
  const requiredSlot = ({ mode, route, cursor }) => ({ mode, route, cursor });
  return { version, rev, active, slots: { a: requiredSlot(slots.a), b: requiredSlot(slots.b) } };
}

test('a refused primary migration read cannot be treated as a missing legacy voyage', () => {
  const primary = JSON.stringify({ version: 1, mode: 'neap', actions: 'E.' });
  const fallback = JSON.stringify({ version: 1, mode: 'spring', actions: ['E'] });
  const store = storage({ [legacyString]: primary, [legacyArray]: fallback, unrelated: 'keep' });
  const getItem = store.getItem;
  let refuse = true;
  store.getItem = function (name) {
    if (refuse && name === legacyString) throw new Error('primary read refused');
    return getItem.call(this, name);
  };

  const app = open(store);
  app.change('visitor', 'b');
  app.play('E.');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.warning(), true);
  assert.equal(store.data.has(key), false);

  refuse = false;
  app.click('undo');
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(app.elements.redo.disabled, false);
  if (store.data.has(key)) {
    assert.deepEqual(requiredSave(store), envelope(1, 'b', slot('neap', 'E.'), slot('spring', 'E.', 1)));
    assert.equal(app.warning(), false);
    app.change('visitor', 'a');
    assert.equal(app.elements.mode.value, 'neap');
    assert.equal(app.shown('turn'), '2 / 14');
  } else {
    assert.equal(app.warning(), true);
  }
  assert.equal(store.data.get(legacyString), primary);
  assert.equal(store.data.get(legacyArray), fallback);
  assert.equal(store.data.get('unrelated'), 'keep');
  assert.ok(store.writes.every(([name]) => name === key));
});

test('recovering a legacy voyage conflicts with local redo history, even at cursor zero', () => {
  const legacy = JSON.stringify({ version: 1, mode: 'neap', actions: 'E.' });
  const store = storage({ [legacyString]: legacy });
  store.readFailure = true;
  const app = open(store);
  app.play('E');
  app.click('undo');
  app.change('visitor', 'b');
  app.play('.');
  store.readFailure = false;
  app.change('visitor', 'a');

  assertConflict(app);
  assert.equal(app.elements.mode.value, 'spring');
  assert.equal(app.shown('turn'), '0 / 14');
  assert.equal(app.elements.redo.disabled, false);
  assert.equal(store.data.has(key), false);
  assert.equal(store.data.get(legacyString), legacy);
  assert.equal(store.writes.length, 0);

  app.click('use-latest'); // v2 is still missing; consent cannot load it.
  assertConflict(app);
  app.click('redo');
  assert.equal(app.shown('turn'), '1 / 14');
  app.change('visitor', 'b');
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(store.data.has(key), false);

  const external = JSON.stringify(envelope(7, 'a', slot('neap', 'E.'), empty('neap')), null, 2);
  store.data.set(key, external);
  app.click('use-latest');
  assert.equal(app.warning(), false);
  assert.equal(app.elements.visitor.value, 'a');
  assert.equal(app.elements.mode.value, 'neap');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(store.data.get(key), external);
  assert.equal(store.writes.length, 0);
  app.click('undo');
  assert.deepEqual(requiredSave(store), envelope(8, 'a', slot('neap', 'E.', 1), empty('neap')));
  assert.equal(store.data.get(legacyString), legacy);
});

test('a record first observed after an inaccessible startup cannot be silently repaired', () => {
  for (const raw of ['{', JSON.stringify({ version: 9 }),
    JSON.stringify(envelope(3, 'a', slot('spring', 'NE'), empty()))]) {
    const store = storage({ [key]: raw });
    store.readFailure = true;
    const app = open(store);
    app.play('E');
    app.change('visitor', 'b');
    app.play('.');
    store.readFailure = false;
    app.click('undo');
    assertConflict(app);
    assert.equal(app.shown('turn'), '0 / 14');
    assert.equal(app.elements.redo.disabled, false);
    app.change('visitor', 'a');
    assert.equal(app.shown('turn'), '1 / 14');
    assert.equal(store.data.get(key), raw);
    assert.equal(store.writes.length, 0);
  }
});

test('a failed migration can be retried without losing a terminal legacy voyage or touching legacy keys', () => {
  const legacy = JSON.stringify({ version: 1, mode: 'spring', actions: 'N' });
  for (const failure of ['throw', 'silent', 'unconfirmed']) {
    const store = storage({ [legacyString]: legacy, [legacyArray]: 'unused' });
    store.failure = failure;
    const app = open(store);
    assert.equal(app.shown('status'), 'Lost');
    assert.equal(app.warning(), true);
    app.click('undo');
    assert.equal(app.shown('status'), 'Playing');
    assert.equal(app.elements.redo.disabled, false);
    app.change('visitor', 'b');
    app.play('E');
    store.failure = '';
    store.readFailure = false;
    app.change('visitor', 'a');
    const expectedRev = failure === 'unconfirmed' ? 2 : 1;
    assert.deepEqual(requiredSave(store), envelope(expectedRev, 'a', slot('spring', 'N', 0), slot('spring', 'E')));
    assert.equal(app.warning(), false);
    app.click('redo');
    assert.equal(app.shown('status'), 'Lost');
    assert.deepEqual(requiredSave(store), envelope(expectedRev + 1, 'a', slot('spring', 'N'), slot('spring', 'E')));
    assert.equal(store.data.get(legacyString), legacy);
    assert.equal(store.data.get(legacyArray), 'unused');
    assert.ok(store.writes.every(([name]) => name === key));
  }
});

test('a known legacy base allows an independent visitor edit from a new v2 screen', () => {
  const legacy = JSON.stringify({ version: 1, mode: 'neap', actions: 'E' });
  const store = storage({ [legacyString]: legacy });
  store.failure = 'silent';
  const app = open(store);
  app.play('.');
  assert.equal(store.data.has(key), false);
  store.failure = '';
  // The other screen migrated the same legacy voyage and played only B.
  store.data.set(key, JSON.stringify(envelope(4, 'b', slot('neap', 'E'), slot('spring', 'E.'))));
  app.play('E');

  assert.deepEqual(requiredSave(store), envelope(5, 'a', slot('neap', 'E.E'), slot('spring', 'E.')));
  assert.equal(app.warning(), false);
  app.change('visitor', 'b');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(store.data.get(legacyString), legacy);
});

test('a newly migrated v2 screen with a changed target route holds the local migration edit', () => {
  const legacy = JSON.stringify({ version: 1, mode: 'neap', actions: 'E' });
  const store = storage({ [legacyString]: legacy });
  store.failure = 'silent';
  const app = open(store);
  app.play('.');
  store.failure = '';
  const remote = JSON.stringify(envelope(4, 'b', slot('neap', 'EE'), slot('spring', 'E.')), null, 2);
  store.data.set(key, remote);
  const writes = store.writes.length;
  app.click('undo');
  assertConflict(app);
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(app.elements.redo.disabled, false);
  app.click('redo');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(store.data.get(key), remote);
  assert.equal(store.writes.length, writes);
  assert.equal(store.data.get(legacyString), legacy);
});
