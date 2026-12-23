'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');

const key = 'mudlight.v2';
const legacyString = 'mudlight-run.attempt.v1';
const legacyArray = 'mudlight-run-voyage';
const html = fs.readFileSync('play/index.html', 'utf8');
const game = fs.readFileSync('play/game.js', 'utf8');
const ui = fs.readFileSync('play/ui.js', 'utf8');
const empty = (mode = 'spring') => ({ mode, route: '', cursor: 0 });
const slot = (mode, route, cursor = route.length) => ({ mode, route, cursor });
const envelope = (rev, active, a, b) => ({ version: 2, rev, active, slots: { a, b } });

function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  const writes = [];
  return {
    data, writes,
    failure: '',
    readFailure: false,
    getItem(name) {
      if (this.readFailure) throw new Error('read unavailable');
      return data.get(name) ?? null;
    },
    setItem(name, value) {
      writes.push([name, value]);
      if (this.failure === 'throw') throw new Error('write unavailable');
      if (this.failure === 'silent') return;
      data.set(name, value);
      if (this.failure === 'unconfirmed') this.readFailure = true;
    },
    saved() { return JSON.parse(data.get(key)); },
  };
}

// Minimal DOM event harness uses the actual HTML IDs and data-action attributes.
// Native focus, browser click synthesis and CSS layout require supervisor QA.
function element(tag = 'div') {
  const events = {};
  return {
    tag, dataset: {}, children: [], disabled: false, hidden: false,
    addEventListener(name, fn) { events[name] = fn; },
    fire(name, event = {}) { events[name]?.(event); },
    click() { if (!this.disabled) this.fire('click'); },
    replaceChildren(...children) { this.children = children; },
    setAttribute(name, value) { this[name] = value; },
    closest(selector) { return selector === this.tag ? this : null; },
  };
}

function open(store) {
  const elements = {};
  const controls = [];
  for (const match of html.matchAll(/<(\w+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)) {
    const [, tag, attrs, id] = match;
    const node = elements[id] = element(tag);
    node.hidden = /\bhidden\b/.test(attrs);
    const action = attrs.match(/data-action="([^"]+)"/);
    if (action) {
      node.dataset.action = action[1];
      controls.push(node);
    }
  }
  const document = element();
  document.getElementById = id => elements[id];
  document.querySelectorAll = () => controls;
  document.createElement = tag => element(tag);
  const context = vm.createContext({ document, localStorage: store });
  vm.runInContext(game, context);
  vm.runInContext(ui, context);
  return {
    elements, controls,
    click(id) { elements[id].click(); },
    change(id, value) {
      elements[id].value = value;
      elements[id].fire('change');
    },
    key(key, target = 'board', extra = {}) {
      const event = { key, target: elements[target], preventDefault() { this.defaultPrevented = true; }, ...extra };
      document.fire('keydown', event);
      return event.defaultPrevented || false;
    },
    play(route) {
      const ids = { N: 'north', S: 'south', E: 'east', W: 'west', '.': 'wait' };
      for (const action of route) this.click(ids[action]);
    },
    shown(id) { return elements[id].textContent; },
    warning() { return !elements['save-notice'].hidden; },
  };
}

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
  assert.deepEqual(store.saved(), envelope(6, 'a', slot('spring', 'E'), empty()));
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.warning(), true);
  assert.equal(app.elements['save-notice'].dataset.conflict, 'true');
  assert.equal(store.writes.length, 0);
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


// Shift 2: shared-screen operations without storage events.
function external(store, record) {
  const raw = JSON.stringify(record, null, 2) + '\n';
  store.data.set(key, raw);
  return raw;
}

function conflictShown(app) {
  assert.equal(app.warning(), true);
  assert.equal(app.elements['save-notice'].dataset.conflict, 'true');
  assert.match(app.shown('save-notice'), /conflict/i);
  assert.equal(app.elements['use-latest'].hidden, false);
  assert.equal(app.elements['use-latest'].disabled, false);
}

function cleanShown(app) {
  assert.equal(app.warning(), false);
  assert.equal(app.elements['use-latest'].hidden, true);
  assert.equal(app.elements['use-latest'].disabled, true);
}

test('two screens merge disjoint routes while retaining the local selection', () => {
  const store = storage();
  const left = open(store);
  const right = open(store);
  right.change('visitor', 'b');
  right.change('mode', 'neap');
  right.play('E.');
  right.click('undo');
  const rev = store.saved().rev;
  left.play('E');
  assert.deepEqual(store.saved(), envelope(rev + 1, 'a', slot('spring', 'E'), slot('neap', 'E.', 1)));
  assert.equal(left.elements.visitor.value, 'a');
  cleanShown(left);
  right.play('.');
  assert.deepEqual(store.saved(), envelope(rev + 2, 'b', slot('spring', 'E'), slot('neap', 'E.')));
  assert.equal(right.elements.visitor.value, 'b');
  cleanShown(right);
});

test('normal selection refreshes both clean slots and does not write an already-current selection', () => {
  const store = storage();
  const app = open(store);
  const raw = external(store, envelope(20, 'b', slot('spring', 'E.', 1), slot('neap', 'N')));
  const writes = store.writes.length;
  app.change('visitor', 'b');
  assert.equal(app.shown('status'), 'Lost');
  assert.equal(store.data.get(key), raw);
  assert.equal(store.writes.length, writes);
  cleanShown(app);
  app.change('visitor', 'a');
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(app.elements.redo.disabled, false);
  assert.deepEqual(store.saved(), envelope(21, 'a', slot('spring', 'E.', 1), slot('neap', 'N')));
});

test('same revision or matching cursor cannot hide divergent redo history', () => {
  const store = storage({ [key]: JSON.stringify(envelope(8, 'a', slot('spring', 'EE', 1), empty())) });
  const app = open(store);
  const remote = external(store, envelope(8, 'b', slot('spring', 'E.', 1), slot('neap', 'E')));
  app.click('redo');
  conflictShown(app);
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.elements.visitor.value, 'a');
  assert.equal(store.data.get(key), remote);
  app.click('undo');
  app.change('visitor', 'b');
  app.play('.');
  assert.equal(app.shown('turn'), '1 / 14');
  conflictShown(app);
  assert.equal(store.writes.length, 0);
  assert.equal(store.data.get(key), remote);
});

test('all dirty slots reconcile atomically after ignored writes or quota failures', () => {
  for (const failure of ['throw', 'silent']) {
    const store = storage();
    const app = open(store);
    store.failure = failure;
    app.play('E');
    app.change('visitor', 'b');
    app.play('.');
    store.failure = '';
    const raw = external(store, envelope(4, 'a', slot('spring', 'N'), empty()));
    const writes = store.writes.length;
    app.play('E');
    assert.equal(app.shown('turn'), '2 / 14');
    conflictShown(app);
    assert.equal(store.data.get(key), raw);
    assert.equal(store.writes.length, writes);
    app.change('visitor', 'a');
    assert.equal(app.shown('turn'), '1 / 14');
    assert.equal(app.shown('status'), 'Playing');
    conflictShown(app);
  }
});

test('transient read failure preserves local edits and merges other remote slot on retry', () => {
  const store = storage();
  const app = open(store);
  store.readFailure = true;
  const writes = store.writes.length;
  app.play('E');
  assert.equal(store.writes.length, writes);
  assert.equal(app.shown('turn'), '1 / 14');
  assert.equal(app.warning(), true);
  assert.equal(app.elements['use-latest'].hidden, true);
  store.readFailure = false;
  external(store, envelope(17, 'b', empty(), slot('neap', '.N', 1)));
  app.change('visitor', 'b');
  assert.equal(app.elements.redo.disabled, false);
  assert.deepEqual(store.saved(), envelope(18, 'b', slot('spring', 'E'), slot('neap', '.N', 1)));
  cleanShown(app);
});

test('unsaved changes on both slots merge when an external update changed only selection', () => {
  const store = storage();
  const app = open(store);
  store.failure = 'silent';
  app.play('E');
  app.change('visitor', 'b');
  app.play('.');
  store.failure = '';
  external(store, envelope(12, 'b', empty(), empty()));
  app.change('visitor', 'a');
  assert.deepEqual(store.saved(), envelope(13, 'a', slot('spring', 'E'), slot('spring', '.')));
  cleanShown(app);
});

test('lost, corrupt, regressed or unsupported durable data locks saving after a known good base', () => {
  for (const replacement of [null, '{', '{"version":99}', JSON.stringify(envelope(1, 'a', empty(), empty())),
    JSON.stringify(envelope(9, 'a', slot('spring', 'NE', 0), empty())), JSON.stringify(envelope(9, 'a', empty(), []))]) {
    const initial = JSON.stringify(envelope(8, 'a', empty(), empty()));
    const store = storage({ [key]: initial });
    const app = open(store);
    if (replacement === null) store.data.delete(key);
    else store.data.set(key, replacement);
    app.play('.');
    conflictShown(app);
    assert.equal(store.data.get(key) ?? null, replacement);
    assert.equal(store.writes.length, 0);
    assert.equal(app.shown('turn'), '1 / 14');
    store.data.set(key, initial);
    app.play('E');
    conflictShown(app);
    assert.equal(store.data.get(key), initial);
    assert.equal(store.writes.length, 0);
  }
});

test('unsupported numeric versions are protected from first open and every mutation', () => {
  for (const version of [1, 3, 10, 2.1]) {
    const raw = JSON.stringify({ version, rev: 22, active: 'b', slots: { a: empty(), b: empty() } });
    const store = storage({ [key]: raw });
    const app = open(store);
    conflictShown(app);
    app.play('E');
    app.change('visitor', 'b');
    app.change('mode', 'neap');
    app.play('.');
    app.click('use-latest');
    conflictShown(app);
    assert.equal(app.elements.mode.value, 'neap');
    assert.equal(app.shown('turn'), '1 / 14');
    assert.equal(store.data.get(key), raw);
    assert.equal(store.writes.length, 0);
  }
});

test('explicit recovery re-reads only at click, refuses invalid replacement and writes nothing', () => {
  const store = storage();
  const app = open(store);
  external(store, envelope(2, 'b', slot('spring', 'N'), empty()));
  app.play('E');
  conflictShown(app);
  const writes = store.writes.length;
  for (const invalid of [null, '{', '{"version":8}', JSON.stringify(envelope(9, 'b', slot('spring', 'NE'), empty()))]) {
    if (invalid === null) store.data.delete(key);
    else store.data.set(key, invalid);
    app.click('use-latest');
    assert.equal(app.elements.visitor.value, 'a');
    assert.equal(app.shown('turn'), '1 / 14');
    assert.equal(app.shown('status'), 'Playing');
    conflictShown(app);
    assert.equal(store.data.get(key) ?? null, invalid);
  }
  store.readFailure = true;
  app.click('use-latest');
  conflictShown(app);
  store.readFailure = false;
  const raw = external(store, envelope(25, 'b', slot('spring', 'N'), slot('neap', 'E.', 1)));
  app.click('use-latest');
  cleanShown(app);
  assert.equal(app.elements.visitor.value, 'b');
  assert.equal(app.elements.mode.value, 'neap');
  assert.equal(app.elements.redo.disabled, false);
  assert.equal(store.writes.length, writes);
  assert.equal(store.data.get(key), raw);
  app.click('redo');
  assert.deepEqual(store.saved(), envelope(26, 'b', slot('spring', 'N'), slot('neap', 'E.')));
  app.change('visitor', 'a');
  assert.equal(app.shown('status'), 'Lost');
});

test('clean no-op and terminal control do not overwrite or adopt remote data', () => {
  const store = storage({ [key]: JSON.stringify(envelope(3, 'a', slot('spring', 'N'), empty())) });
  const app = open(store);
  const raw = external(store, envelope(18, 'b', slot('spring', 'E'), empty()));
  app.play('E');
  app.key('ArrowRight');
  app.change('mode', 'spring');
  app.change('visitor', 'a');
  assert.equal(app.shown('status'), 'Lost');
  assert.equal(store.writes.length, 0);
  assert.equal(store.data.get(key), raw);
  app.click('undo');
  conflictShown(app);
  assert.equal(app.shown('status'), 'Playing');
  assert.equal(store.data.get(key), raw);
});


test('confirmation after a successful but unreadable write retains intervening local moves', () => {
  const store = storage();
  const app = open(store);
  store.failure = 'unconfirmed';
  app.play('E');
  assert.deepEqual(store.saved(), envelope(2, 'a', slot('spring', 'E'), empty()));
  app.play('.');
  assert.equal(app.shown('turn'), '2 / 14');
  assert.equal(app.warning(), true);
  store.failure = '';
  store.readFailure = false;
  app.change('visitor', 'b');
  assert.deepEqual(store.saved(), envelope(3, 'b', slot('spring', 'E.'), empty()));
  cleanShown(app);
});

test('an uncertain write followed by divergent external history is never assumed durable', () => {
  const store = storage();
  const app = open(store);
  store.failure = 'unconfirmed';
  app.play('E');
  store.failure = '';
  store.readFailure = false;
  const raw = external(store, envelope(3, 'b', slot('spring', 'E.', 1), empty()));
  const writes = store.writes.length;
  app.play('.');
  assert.equal(app.shown('turn'), '2 / 14');
  conflictShown(app);
  assert.equal(store.data.get(key), raw);
  assert.equal(store.writes.length, writes);
});
