'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { key, empty, slot, envelope, storage, open } = require('./harness');

const conflict = app => !app.elements['use-latest'].hidden;
function setExternal(store, record) {
  const raw = typeof record === 'string' ? record : JSON.stringify(record, null, 2);
  store.data.set(key, raw);
  return raw;
}

function assertConflict(app) {
  assert.equal(app.warning(), true);
  assert.equal(conflict(app), true);
  assert.match(app.shown('save-notice'), /conflict/i);
}

test('two suspended screens merge disjoint slots and publish their local selection', () => {
  const store = storage();
  const one = open(store);
  const two = open(store);
  two.change('visitor', 'b');
  two.change('mode', 'neap');
  two.play('E.');
  two.click('undo');
  assert.equal(one.elements.visitor.value, 'a');
  one.play('.');
  assert.deepEqual(store.saved(), envelope(7, 'a', slot('spring', '.'), slot('neap', 'E.', 1)));
  assert.equal(one.warning(), false);
  two.play('E');
  assert.deepEqual(store.saved(), envelope(8, 'b', slot('spring', '.'), slot('neap', 'EE')));
  two.change('visitor', 'a');
  assert.equal(two.shown('turn'), '1 / 14');
  assert.equal(two.elements.mode.value, 'spring');
});

test('switching adopts new remote routes for both visitors, including the one left', () => {
  const store = storage();
  const app = open(store);
  const latest = envelope(5, 'b', slot('neap', '.E', 1), slot('neap', 'E.'));
  const raw = setExternal(store, latest);
  const writes = store.writes.length;
  app.change('visitor', 'b');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.warning(), false);
  assert.equal(store.writes.length, writes);
  assert.equal(store.data.get(key), raw);
  app.change('visitor', 'a');
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(app.elements.redo.disabled, false);
  assert.deepEqual(store.saved(), { ...latest, active: 'a', rev: 6 });
});

test('same visible prefix with divergent redo history conflicts even at same revision', () => {
  const store = storage({ [key]: JSON.stringify(envelope(8, 'a', slot('spring', 'EE', 1), empty())) });
  const app = open(store);
  const raw = setExternal(store, envelope(8, 'b', slot('spring', 'E.', 1), slot('neap', '.')));
  app.click('redo');
  assert.equal(app.elements.visitor.value, 'a');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.elements.redo.disabled, true);
  assert.equal(store.data.get(key), raw);
  assertConflict(app);
  app.change('visitor', 'b');
  assert.equal(app.shown('turn'), '0 / 14');
  app.play('N');
  assert.equal(app.shown('status'), 'Lost');
  assert.equal(store.data.get(key), raw);
  assert.equal(store.writes.length, 0);
});

test('same-slot restart, mode change, branch and undo are protected', () => {
  for (const edit of [app => app.click('restart'), app => app.change('mode', 'neap'),
    app => app.play('.'), app => app.click('undo')]) {
    const store = storage({ [key]: JSON.stringify(envelope(3, 'a', slot('spring', 'EE', 1), empty())) });
    const app = open(store);
    const raw = setExternal(store, envelope(4, 'a', slot('spring', 'E.', 1), empty()));
    edit(app);
    assertConflict(app);
    assert.equal(store.data.get(key), raw);
    assert.equal(store.writes.length, 0);
  }
});

test('explicit recovery reads at click time and never writes; invalid replacements keep local play', () => {
  const store = storage();
  const app = open(store);
  setExternal(store, envelope(2, 'b', slot('spring', 'E'), empty()));
  app.play('.');
  assertConflict(app);
  const writes = store.writes.length;
  for (const bad of [null, '{', JSON.stringify({ version: 3 }), envelope(3, 'a', slot('spring', 'NE'), empty())]) {
    if (bad === null) store.data.delete(key);
    else setExternal(store, bad);
    app.click('use-latest');
    assertConflict(app);
    assert.equal(app.shown('turn'), '1 / 14');
    assert.equal(app.elements.visitor.value, 'a');
    assert.equal(store.writes.length, writes);
  }
  const latest = envelope(6, 'b', slot('neap', 'E'), slot('spring', 'N', 0));
  const raw = setExternal(store, latest);
  store.readFailure = true;
  app.click('use-latest');
  assertConflict(app);
  store.readFailure = false;
  app.click('use-latest');
  assert.equal(conflict(app), false);
  assert.equal(app.warning(), false);
  assert.equal(app.elements.visitor.value, 'b');
  assert.equal(app.shown('turn'), '0 / 14');
  assert.equal(app.elements.redo.disabled, false);
  assert.equal(store.data.get(key), raw);
  assert.equal(store.writes.length, writes);
  app.click('redo');
  assert.equal(app.shown('status'), 'Lost');
  assert.deepEqual(store.saved(), envelope(7, 'b', slot('neap', 'E'), slot('spring', 'N')));
});

test('missing, newly corrupt, regressed and unsupported records held after good save', () => {
  for (const changed of [null, '{', envelope(5, 'a', empty(), slot('spring', 'NE')), envelope(2, 'a', empty(), empty()),
    { version: 17, payload: 'future' }]) {
    const store = storage({ [key]: JSON.stringify(envelope(3, 'a', empty(), empty())) });
    const app = open(store);
    if (changed === null) store.data.delete(key);
    else setExternal(store, changed);
    const raw = store.data.get(key);
    app.play('.');
    app.play('E');
    assertConflict(app);
    assert.equal(app.shown('turn'), '2 / 14');
    assert.equal(store.data.get(key), raw);
    assert.equal(store.writes.length, 0);
  }
});

test('future and older unsupported numeric versions protected from first open', () => {
  for (const version of [1, 0, 2.5, 999]) {
    const raw = JSON.stringify({ version, data: 'preserve' });
    const store = storage({ [key]: raw });
    const app = open(store);
    assertConflict(app);
    app.play('.');
    app.change('visitor', 'b');
    app.play('E');
    assertConflict(app);
    assert.equal(app.shown('turn'), '1 / 14');
    assert.equal(store.data.get(key), raw);
    assert.equal(store.writes.length, 0);
  }
});

test('transient write or read refusal preserves dirty slots, retries as one revision', () => {
  for (const refusal of ['throw', 'silent', 'read']) {
    const store = storage();
    const app = open(store);
    if (refusal === 'read') store.readFailure = true;
    else store.failure = refusal;
    app.play('E');
    app.change('visitor', 'b');
    app.play('.');
    assert.equal(app.warning(), true);
    assert.equal(conflict(app), false);
    assert.match(app.shown('save-notice'), /unsaved/i);
    store.failure = '';
    store.readFailure = false;
    const writes = store.writes.length;
    app.change('visitor', 'a');
    assert.equal(store.writes.length, writes + 1);
    assert.deepEqual(store.saved(), envelope(2, 'a', slot('spring', 'E'), slot('spring', '.')));
    assert.equal(app.warning(), false);
  }
});

test('dirty old visitor conflict blocks all writes including a selection-only retry', () => {
  const store = storage();
  const app = open(store);
  store.failure = 'silent';
  app.play('E');
  app.change('visitor', 'b');
  app.play('.');
  store.failure = '';
  const raw = setExternal(store, envelope(2, 'b', slot('spring', '.'), empty()));
  const writes = store.writes.length;
  app.change('visitor', 'a');
  assertConflict(app);
  assert.equal(app.shown('turn'), '1 / 14');
  app.play('E');
  assert.equal(app.shown('turn'), '2 / 14');
  app.change('visitor', 'b');
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(store.data.get(key), raw);
  assert.equal(store.writes.length, writes);
  setExternal(store, envelope(1, 'a', empty(), empty()));
  app.play('E');
  assertConflict(app);
  assert.equal(store.writes.length, writes);
});

test('selection-only retries merge unrelated external slot after denied write', () => {
  const store = storage();
  const app = open(store);
  store.failure = 'throw';
  app.play('.');
  store.failure = '';
  setExternal(store, envelope(8, 'a', empty(), slot('neap', '.E', 1)));
  app.change('visitor', 'b');
  assert.equal(app.warning(), false);
  assert.equal(app.elements.mode.value, 'neap');
  assert.equal(app.elements.redo.disabled, false);
  assert.deepEqual(store.saved(), envelope(9, 'b', slot('spring', '.'), slot('neap', '.E', 1)));
});

test('clean no-op does not overwrite remote selection or route', () => {
  const store = storage();
  const app = open(store);
  const raw = setExternal(store, envelope(2, 'b', slot('spring', '.'), empty()));
  const writes = store.writes.length;
  app.click('undo');
  app.click('redo');
  app.click('restart');
  app.change('visitor', 'a');
  app.change('mode', 'spring');
  assert.equal(store.writes.length, writes);
  assert.equal(store.data.get(key), raw);
  assert.equal(app.elements.visitor.value, 'a');
  assert.equal(app.shown('turn'), '0 / 14');
});
