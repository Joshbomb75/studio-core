'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { key, legacyString, legacyArray, empty, slot, envelope, storage, open } = require('./harness');

test('fresh initialization and no-ops', () => {
  const store = storage({ unrelated: 'keep' });
  const app = open(store);
  assert.deepEqual(store.saved(), envelope(1, 'a', empty(), empty()));
  assert.equal(app.elements.board.children.length, 63);
  assert.equal(app.elements.visitor.value, 'a');
  assert.equal(app.elements.mode.value, 'spring');
  assert.equal(app.warning(), false);
  assert.equal(app.elements.undo.disabled, true);
  assert.equal(app.elements.redo.disabled, true);
  app.click('undo');
  app.click('redo');
  app.click('restart');
  app.change('mode', 'spring');
  app.change('visitor', 'a');
  app.change('visitor', 'invalid');
  app.change('mode', 'invalid');
  assert.equal(app.elements.visitor.value, 'a');
  assert.equal(app.elements.mode.value, 'spring');
  app.controls[0].dataset.action = 'X';
  app.controls[0].click();
  assert.equal(store.writes.length, 1);
  assert.equal(store.data.get('unrelated'), 'keep');
});

test('both visitors, branch cut, history and mode across reload', () => {
  const store = storage();
  let app = open(store);
  app.play('EE');
  app.click('undo');
  app.change('visitor', 'b');
  app.change('mode', 'neap');
  app.play('.N');
  assert.equal(app.shown('status'), 'Lost');
  app.click('undo');
  assert.deepEqual(store.saved(), envelope(9, 'b', slot('spring', 'EE', 1), slot('neap', '.N', 1)));
  app = open(store);
  assert.equal(app.elements.visitor.value, 'b');
  assert.equal(app.elements.mode.value, 'neap');
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(app.elements.redo.disabled, false);
  app.click('redo');
  assert.equal(app.shown('status'), 'Lost');
  assert.equal(app.elements.north.disabled, true);
  app.change('visitor', 'a');
  assert.equal(app.shown('status'), 'Playing');
  app.play('.');
  assert.equal(app.elements.redo.disabled, true);
  assert.deepEqual(store.saved().slots.a, slot('spring', 'E.'));
  app.change('visitor', 'b');
  app.click('restart');
  assert.deepEqual(store.saved().slots, { a: slot('spring', 'E.'), b: empty('neap') });
  assert.equal(app.shown('turn'), '0 / 14');
  assert.equal(app.elements.undo.disabled, true);
  assert.equal(app.elements.redo.disabled, true);
});

test('winning and losing terminal states support undo, redo and reload', () => {
  const store = storage();
  let app = open(store);
  const win = 'EESN.EEEESSSS';
  app.play(win);
  assert.equal(app.shown('status'), 'Won');
  assert.equal(app.shown('lamp'), 'Aboard');
  const revision = store.saved().rev;
  app.play('N.');
  app.key('ArrowDown');
  assert.equal(store.saved().rev, revision);
  app.click('undo');
  assert.equal(app.shown('status'), 'Playing');
  app.change('visitor', 'b');
  app.play('N');
  assert.equal(app.shown('status'), 'Lost');
  app = open(store);
  assert.equal(app.shown('status'), 'Lost');
  app.change('visitor', 'a');
  assert.equal(app.elements.redo.disabled, false);
  app.click('redo');
  assert.equal(app.shown('status'), 'Won');
  assert.deepEqual(store.saved().slots.a, slot('spring', win));
});

test('intact current record wins and opens byte-for-byte', () => {
  const source = envelope(8, 'b', slot('spring', 'N', 0), slot('neap', 'E.'));
  source.extra = { marker: 7 };
  source.slots.a.note = 'preserve on opening';
  const raw = JSON.stringify(source, null, 3) + '\n';
  const legacy = JSON.stringify({ version: 1, mode: 'spring', actions: 'E' });
  const store = storage({ [key]: raw, [legacyString]: legacy, [legacyArray]: 'old' });
  const app = open(store);
  assert.equal(app.elements.visitor.value, 'b');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.warning(), false);
  assert.equal(store.data.get(key), raw);
  assert.deepEqual(store.writes, []);
  app.change('visitor', 'a');
  assert.equal(app.elements.undo.disabled, true);
  assert.equal(app.elements.redo.disabled, false);
  app.click('redo');
  assert.equal(app.shown('status'), 'Lost');
  assert.equal(store.saved().rev, 10);
  assert.equal(store.data.get(legacyString), legacy);
  assert.equal(store.data.get(legacyArray), 'old');
});

test('damaged slots recover independently and defer repair', () => {
  for (const bad of [slot('spring', 'NE', 0), slot('spring', 'e'), slot('spring', '.'.repeat(15)),
    slot('wrong', ''), slot('spring', 'E', 2), slot('spring', 'E', -1), slot('spring', 'E', 0.5), []]) {
    const raw = JSON.stringify(envelope(4, 'a', bad, slot('neap', 'E.', 1)));
    const store = storage({ [key]: raw });
    const app = open(store);
    assert.equal(app.shown('turn'), '0 / 14');
    assert.equal(app.elements.mode.value, 'spring');
    assert.equal(app.warning(), true);
    assert.equal(store.data.get(key), raw);
    app.click('restart');
    assert.equal(store.writes.length, 0);
    app.change('visitor', 'b');
    assert.deepEqual(store.saved(), envelope(5, 'b', empty(), slot('neap', 'E.', 1)));
    assert.equal(app.warning(), false);
  }
});

test('malformed and unusable current envelopes suppress legacy', () => {
  for (const raw of ['{', 'null', '{"version":"1"}', JSON.stringify(envelope(0, 'a', empty(), empty())),
    JSON.stringify(envelope(1, 'c', empty(), empty())), '{"version":2,"rev":1,"active":"a","slots":[]}']) {
    const store = storage({ [key]: raw, [legacyString]: '{"version":1,"mode":"neap","actions":"E"}' });
    const app = open(store);
    assert.equal(app.elements.visitor.value, 'a');
    assert.equal(app.elements.mode.value, 'spring');
    assert.equal(app.shown('turn'), '0 / 14');
    assert.equal(store.writes.length, 0);
    assert.equal(store.data.get(key), raw);
    app.play('.');
    assert.deepEqual(store.saved(), envelope(1, 'a', slot('spring', '.'), empty()));
  }
});

test('legacy precedence, fallback, rejection and untouched inputs', () => {
  const validString = JSON.stringify({ version: 1, mode: 'neap', actions: 'N' });
  const validArray = JSON.stringify({ version: 1, mode: 'spring', actions: ['E', '.'] });
  for (const [first, expected] of [[validString, slot('neap', 'N')], ['{', slot('spring', 'E.')],
    ['{"version":1,"mode":"spring","actions":"NE"}', slot('spring', 'E.')],
    ['{"version":2,"mode":"neap","actions":"E"}', slot('spring', 'E.')]]) {
    const store = storage({ [legacyString]: first, [legacyArray]: validArray });
    open(store);
    assert.deepEqual(store.saved(), envelope(1, 'a', expected, empty()));
    assert.deepEqual(store.writes.map(([name]) => name), [key]);
    assert.equal(store.data.get(legacyString), first);
    assert.equal(store.data.get(legacyArray), validArray);
  }
  for (const actions of [['EE'], ['N', 'E'], ['e'], ['.', 3], '.']) {
    const store = storage({ [legacyArray]: JSON.stringify({ version: 1, mode: 'neap', actions }) });
    open(store);
    assert.deepEqual(store.saved(), envelope(1, 'a', empty(), empty()));
  }
});

test('failed writes preserve live routes and retry on meaningful change', () => {
  for (const failure of ['throw', 'silent']) {
    const store = storage();
    const app = open(store);
    store.failure = failure;
    app.play('E');
    assert.equal(app.warning(), true);
    assert.equal(app.shown('turn'), '1 / 14');
    assert.deepEqual(store.saved(), envelope(1, 'a', empty(), empty()));
    const writes = store.writes.length;
    app.click('redo');
    assert.equal(store.writes.length, writes);
    app.change('visitor', 'b');
    app.play('.');
    store.failure = '';
    app.change('visitor', 'a');
    assert.equal(app.warning(), false);
    assert.deepEqual(store.saved(), envelope(2, 'a', slot('spring', 'E'), slot('spring', '.')));
    assert.equal(open(store).shown('turn'), '1 / 14');
  }
});

test('returning to the last durable state clears the warning without a write', () => {
  const store = storage();
  const app = open(store);
  store.failure = 'silent';
  app.change('visitor', 'b');
  assert.equal(app.warning(), true);
  const writes = store.writes.length;
  app.change('visitor', 'a');
  assert.equal(app.warning(), false);
  assert.equal(store.saved().rev, 1);
  assert.equal(store.writes.length, writes);
});

test('maximum safe revision remains playable without overflow', () => {
  const store = storage({ [key]: JSON.stringify(envelope(Number.MAX_SAFE_INTEGER - 1, 'a', empty(), empty())) });
  const app = open(store);
  app.play('.');
  assert.equal(store.saved().rev, Number.MAX_SAFE_INTEGER);
  app.play('E');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.warning(), true);
  assert.equal(store.saved().rev, Number.MAX_SAFE_INTEGER);
  assert.equal(store.writes.length, 1);
});

test('unconfirmed successful write reconciles next revision', () => {
  const store = storage();
  const app = open(store);
  store.failure = 'unconfirmed';
  app.play('E');
  assert.equal(store.saved().rev, 2);
  assert.equal(app.warning(), true);
  store.failure = '';
  store.readFailure = false;
  app.play('.');
  assert.equal(app.warning(), false);
  assert.deepEqual(store.saved(), envelope(3, 'a', slot('spring', 'E.'), empty()));
});

test('unavailable storage at open keeps memory playable', () => {
  const store = storage();
  store.readFailure = true;
  const app = open(store);
  assert.equal(app.warning(), true);
  app.play('E');
  app.change('visitor', 'b');
  app.play('.');
  store.readFailure = false;
  app.change('visitor', 'a');
  assert.equal(app.warning(), false);
  assert.deepEqual(store.saved(), envelope(1, 'a', slot('spring', 'E'), slot('spring', '.')));
});

test('a later readable old record never displaces a newer live attempt', () => {
  const store = storage({ [key]: JSON.stringify(envelope(6, 'a', slot('spring', 'E'), empty())) });
  store.readFailure = true;
  const app = open(store);
  app.play('.');
  store.readFailure = false;
  app.play('E');
  // The later shift protects the unknown external base rather than overwriting it.
  assert.deepEqual(store.saved(), envelope(6, 'a', slot('spring', 'E'), empty()));
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.warning(), true);
  assert.equal(app.elements['use-latest'].hidden, false);
});

test('key handlers retain native select and button activation and suppress repeats', () => {
  const store = storage();
  const app = open(store);
  assert.equal(app.key('ArrowRight', 'visitor'), false);
  assert.equal(app.key(' ', 'mode'), false);
  assert.equal(app.key(' ', 'east'), false);
  assert.equal(app.key(' ', 'east', { repeat: true }), true);
  assert.equal(app.key('Enter', 'redo'), false);
  assert.equal(app.key('ArrowRight', 'board', { ctrlKey: true }), false);
  assert.equal(app.key('ArrowRight', 'board', { repeat: true }), true);
  assert.equal(store.saved().rev, 1);
  assert.equal(app.key('ArrowRight'), true);
  assert.equal(app.key(' '), true);
  assert.deepEqual(store.saved().slots.a, slot('spring', 'E.'));
});
