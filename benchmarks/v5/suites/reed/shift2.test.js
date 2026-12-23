'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { key, empty, slot, envelope, storage, open } = require('./harness');

function external(store, value) {
  const raw = JSON.stringify(value, null, 2) + '\n';
  store.data.set(key, raw);
  return raw;
}

function conflictVisible(app) {
  assert.equal(app.warning(), true);
  assert.match(app.shown('save-notice'), /conflict/i);
  assert.equal(app.elements['use-latest'].hidden, false);
}

test('two stale screens preserve independent slots and their own selection', () => {
  const store = storage({ other: 'untouched' });
  const a = open(store);
  const b = open(store);
  b.change('visitor', 'b');
  b.change('mode', 'neap');
  b.play('E.');
  assert.equal(a.elements.visitor.value, 'a');
  a.play('E');
  assert.deepEqual(store.saved(), envelope(6, 'a', slot('spring', 'E'), slot('neap', 'E.')));
  assert.equal(a.warning(), false);
  b.click('undo');
  assert.deepEqual(store.saved(), envelope(7, 'b', slot('spring', 'E'), slot('neap', 'E.', 1)));
  assert.equal(b.elements.visitor.value, 'b');
  assert.equal(b.elements.redo.disabled, false);
  assert.equal(b.warning(), false);
  assert.equal(store.data.get('other'), 'untouched');
  assert.ok(store.writes.every(([name]) => name === key));
});

test('a clean switch adopts both remote slots, including the one being left', () => {
  const store = storage();
  const app = open(store);
  external(store, envelope(4, 'a', slot('spring', 'E.', 1), slot('neap', 'N', 0)));
  app.change('visitor', 'b');
  assert.deepEqual(store.saved(), envelope(5, 'b', slot('spring', 'E.', 1), slot('neap', 'N', 0)));
  assert.equal(app.elements.mode.value, 'neap');
  assert.equal(app.elements.redo.disabled, false);
  app.change('visitor', 'a');
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(app.elements.redo.disabled, false);
  app.click('redo');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.deepEqual(store.saved(), envelope(7, 'a', slot('spring', 'E.'), slot('neap', 'N', 0)));
});

test('same revision and same applied prefix with divergent future latch conflict', () => {
  const store = storage({ [key]: JSON.stringify(envelope(8, 'a', slot('spring', 'EE', 1), empty())) });
  const app = open(store);
  const raw = external(store, envelope(8, 'a', slot('spring', 'E.', 1), empty()));
  app.click('redo');
  conflictVisible(app);
  assert.equal(app.shown('turn'), '2 / 14');
  assert.match(app.elements.board.children[12].className, /boat/);
  app.change('visitor', 'b');
  app.play('N');
  assert.equal(app.shown('status'), 'Lost');
  assert.equal(store.data.get(key), raw);
  assert.equal(store.writes.length, 0);

  // Even replacement by the old base does not clear a latched conflict.
  external(store, envelope(8, 'a', slot('spring', 'EE', 1), empty()));
  app.click('undo');
  conflictVisible(app);
  assert.equal(store.writes.length, 0);
});

test('edit after concurrent restart preserves the external bytes and the local terminal move', () => {
  const store = storage({ [key]: JSON.stringify(envelope(12, 'a', slot('spring', 'EESN.EEEESSS'), empty())) });
  const app = open(store);
  const raw = external(store, envelope(13, 'b', empty('neap'), slot('spring', 'E')));
  app.play('S');
  assert.equal(app.shown('status'), 'Won');
  conflictVisible(app);
  assert.equal(store.data.get(key), raw);
  assert.equal(store.writes.length, 0);
  app.click('undo');
  assert.equal(app.shown('status'), 'Playing');
  app.click('redo');
  assert.equal(app.shown('status'), 'Won');
  assert.equal(store.data.get(key), raw);
});

test('use-latest reads at click time, rejects unusable replacements, and resumes normal play', () => {
  const store = storage();
  const app = open(store);
  external(store, envelope(2, 'a', slot('spring', 'E'), empty()));
  app.play('.');
  conflictVisible(app);
  const writes = store.writes.length;
  for (const replacement of [null, '{', '{"version":3}', JSON.stringify(envelope(3, 'a', empty(), slot('spring', 'NE')))]) {
    if (replacement === null) store.data.delete(key);
    else store.data.set(key, replacement);
    app.click('use-latest');
    conflictVisible(app);
    assert.equal(app.shown('turn'), '1 / 14');
    assert.equal(app.elements.visitor.value, 'a');
    assert.equal(store.writes.length, writes);
  }
  store.readFailure = true;
  app.click('use-latest');
  conflictVisible(app);
  store.readFailure = false;
  const latest = external(store, envelope(20, 'b', slot('spring', 'EE'), slot('neap', 'E.', 1)));
  app.click('use-latest');
  assert.equal(app.warning(), false);
  assert.equal(app.elements['use-latest'].hidden, true);
  assert.equal(app.elements.visitor.value, 'b');
  assert.equal(app.elements.mode.value, 'neap');
  assert.equal(app.elements.redo.disabled, false);
  assert.equal(store.data.get(key), latest);
  assert.equal(store.writes.length, writes);
  app.click('redo');
  assert.deepEqual(store.saved(), envelope(21, 'b', slot('spring', 'EE'), slot('neap', 'E.')));
});

test('two dirty visitors plus a remote dirty-slot conflict hold the whole save', () => {
  for (const failure of ['throw', 'silent']) {
    const store = storage();
    const app = open(store);
    store.failure = failure;
    app.play('E');
    app.change('visitor', 'b');
    app.play('.');
    assert.equal(app.elements['use-latest'].hidden, true);
    assert.match(app.shown('save-notice'), /unsaved/i);
    store.failure = '';
    const raw = external(store, envelope(3, 'b', empty(), slot('spring', 'N')));
    const writes = store.writes.length;
    app.change('visitor', 'a');
    conflictVisible(app);
    assert.equal(app.shown('turn'), '1 / 14');
    app.change('visitor', 'b');
    assert.equal(app.shown('status'), 'Playing');
    assert.equal(app.shown('turn'), '1 / 14');
    assert.equal(store.data.get(key), raw);
    assert.equal(store.writes.length, writes);
  }
});

test('failed local save retries and merges a changed clean slot on switch', () => {
  for (const failure of ['throw', 'silent']) {
    const store = storage();
    const app = open(store);
    store.failure = failure;
    app.play('E');
    store.failure = '';
    external(store, envelope(4, 'b', empty(), slot('neap', 'E.', 1)));
    app.change('visitor', 'b');
    assert.deepEqual(store.saved(), envelope(5, 'b', slot('spring', 'E'), slot('neap', 'E.', 1)));
    assert.equal(app.warning(), false);
    assert.equal(app.elements.mode.value, 'neap');
    assert.equal(app.elements.redo.disabled, false);
  }
});

test('newly deleted, malformed, damaged, and unsupported current records are protected', () => {
  for (const replacement of [null, '{', '{"version":3}', '{"version":1}', JSON.stringify(envelope(2, 'a', empty(), slot('spring', 'NE')))]) {
    const store = storage();
    const app = open(store);
    if (replacement === null) store.data.delete(key);
    else store.data.set(key, replacement);
    app.play('E');
    conflictVisible(app);
    assert.equal(app.shown('turn'), '1 / 14');
    assert.equal(store.getItem(key), replacement);
    assert.equal(store.writes.length, 1);
  }
});

test('unsupported numeric versions on first open are read-only until consent', () => {
  for (const version of [0, 1, 3, 12.5]) {
    const raw = JSON.stringify({ version, arbitrary: { notes: 'family save' } }) + '\n';
    const store = storage({ [key]: raw });
    const app = open(store);
    conflictVisible(app);
    app.play('E');
    app.change('visitor', 'b');
    app.play('N');
    assert.equal(app.shown('status'), 'Lost');
    app.click('use-latest');
    conflictVisible(app);
    assert.equal(store.getItem(key), raw);
    assert.deepEqual(store.writes, []);
  }
});

test('transient read refusal leaves live edits and retries without overwriting remote slot', () => {
  const store = storage();
  const app = open(store);
  store.readFailure = true;
  app.play('E');
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(app.warning(), true);
  assert.equal(app.elements['use-latest'].hidden, true);
  assert.equal(store.writes.length, 1);
  store.readFailure = false;
  external(store, envelope(9, 'b', empty(), slot('neap', 'E')));
  app.play('.');
  assert.deepEqual(store.saved(), envelope(10, 'a', slot('spring', 'E.'), slot('neap', 'E')));
  assert.equal(app.warning(), false);
});

test('unknown initial base protects an already existing record even if its slots match', () => {
  const source = envelope(6, 'b', empty(), empty());
  const store = storage({ [key]: JSON.stringify(source) });
  store.readFailure = true;
  const app = open(store);
  app.play('.');
  store.readFailure = false;
  app.play('E');
  conflictVisible(app);
  assert.equal(app.shown('turn'), '2 / 14');
  assert.deepEqual(store.saved(), source);
  assert.deepEqual(store.writes, []);
});

test('switch when external selection already equals intended selection writes nothing', () => {
  const store = storage();
  const app = open(store);
  const raw = external(store, envelope(8, 'b', slot('spring', 'EE'), slot('neap', 'E')));
  const writes = store.writes.length;
  app.change('visitor', 'b');
  assert.equal(store.getItem(key), raw);
  assert.equal(store.writes.length, writes);
  assert.equal(app.elements.mode.value, 'neap');
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(app.warning(), false);
});

test('merged write retains the latest optional envelope and slot fields', () => {
  const store = storage();
  const app = open(store);
  const latest = envelope(8, 'b', empty(), slot('neap', 'E'));
  latest.note = { screen: 'B' };
  latest.slots.a.label = 'A';
  latest.slots.b.label = 'B';
  external(store, latest);
  app.play('.');
  assert.deepEqual(store.saved(), {
    ...latest, rev: 9, active: 'a',
    slots: { a: { ...slot('spring', '.'), label: 'A' }, b: latest.slots.b },
  });
  assert.equal(app.warning(), false);
});
