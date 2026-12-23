'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {initial, step} = require('./play/game.js');

const commands = ['left', 'middle', 'right', 'rest', 'hold', 'echo'];
const fresh = {turn:0, pads:[0,0,0], heat:0, score:0, streak:0, status:'live', echo:1, hold:2, bank:[]};

function play(...moves) {
  return moves.reduce((state, command) => {
    const previous = JSON.stringify(state);
    Object.freeze(state.pads);
    Object.freeze(state.bank);
    Object.freeze(state);
    const next = step(state, command);
    assert.equal(JSON.stringify(state), previous);
    assert.notEqual(next, state, 'expected legal move: ' + command);
    return next;
  }, initial());
}

test('exact fresh state, independent arrays and illegal no-ops', () => {
  assert.deepEqual(initial(), fresh);
  assert.notEqual(initial().pads, initial().pads);
  assert.notEqual(initial().bank, initial().bank);
  const start = initial();
  for (const move of ['hold', 'echo', 'unknown', '', null]) {
    assert.equal(step(start, move), start);
  }
  const loaded = play('left');
  assert.deepEqual(loaded, {...fresh, turn:1, heat:2, pads:[1,0,0]});
  assert.equal(step(loaded, 'left'), loaded);
  assert.deepEqual(play('rest'), {...fresh, turn:1});
});

test('normal ticking, ring cooling, streak and bank retention', () => {
  assert.deepEqual(play('left','middle'), {
    ...fresh, turn:2, pads:[0,2,0], heat:3, score:2, streak:1, bank:[0]
  });
  assert.deepEqual(play('left','middle','rest'), {
    ...fresh, turn:3, pads:[0,1,0], heat:1, score:2, bank:[0]
  });
  assert.deepEqual(play('left','middle','rest','rest'), {
    ...fresh, turn:4, heat:0, score:5, streak:1, bank:[1]
  });
  const ringing = play('left','middle','left','rest','echo','right','left');
  assert.equal(ringing.score,14);
  assert.equal(ringing.streak,2);
});

test('hold pauses every occupied pad, costs heat and charge and resets streak', () => {
  const frozen = play('left','middle','hold');
  assert.deepEqual(frozen, {
    ...fresh, turn:3, pads:[0,2,0], heat:4, score:2, hold:1, bank:[0]
  });
  const exhausted = play('left','hold','hold');
  assert.deepEqual(exhausted, {...fresh, turn:3, pads:[1,0,0], heat:4, hold:0});
  assert.equal(step(exhausted,'hold'), exhausted);
  assert.deepEqual(step(exhausted,'rest'), {
    ...fresh, turn:4, heat:1, score:2, streak:1, hold:0, bank:[0]
  });
});

test('echo reloads empty pads, consumes the bank and spends its charge', () => {
  assert.deepEqual(play('left','middle','echo'), {
    ...fresh, turn:3, pads:[1,1,0], heat:5, score:2, echo:0
  });
  const noCharge = play('left','middle','rest','echo');
  assert.deepEqual(noCharge, {
    ...fresh, turn:4, pads:[1,0,0], heat:2, score:5, streak:1, echo:0, bank:[1]
  });
  assert.equal(step(noCharge,'echo'), noCharge);
});

test('echo accepts busy bank members, ticks normally, and re-banks new rings', () => {
  assert.deepEqual(play('middle','rest','right','middle','echo'), {
    ...fresh, turn:5, pads:[0,1,1], heat:5, score:3, echo:0
  });
  assert.deepEqual(play('middle','left','rest','left','echo'), {
    ...fresh, turn:5, pads:[0,2,0], heat:3, score:8, streak:1, bank:[0]
  });
  assert.deepEqual(play('left','middle','left','echo'), {
    ...fresh, turn:4, heat:5, score:8, streak:1, echo:1, bank:[0,1]
  });
});

test('simultaneous rings score every pair, award at most one charge and cap at two', () => {
  assert.deepEqual(play('middle','left','rest'), {
    ...fresh, turn:3, score:6, streak:1, echo:2, bank:[0,1]
  });
  assert.deepEqual(play('middle','rest','right','middle','left','rest'), {
    ...fresh, turn:6, score:15, streak:1, echo:2, bank:[0,1,2]
  });
  const capped = play('middle','left','right','rest','left','middle');
  assert.deepEqual(capped, {
    ...fresh, turn:6, pads:[0,2,0], heat:4, score:13, streak:1, echo:2, bank:[0,2]
  });
});

test('complete settlement before outcomes, heat before score before deadline', () => {
  const lostHeat = play('left','middle','left','rest','echo','right','left','middle');
  assert.deepEqual(lostHeat, {
    ...fresh, turn:8, pads:[0,2,1], heat:6, score:18, streak:3, status:'lost', bank:[0]
  });
  const wonDeadline = play('left','middle','left','right','rest','left','rest','left','right','rest','left','middle');
  assert.deepEqual(wonDeadline, {
    ...fresh, turn:12, pads:[0,2,0], heat:4, score:24, streak:1, status:'won', echo:2, bank:[0,2]
  });
  const lostDeadline = play(...Array(12).fill('rest'));
  assert.deepEqual(lostDeadline, {...fresh, turn:12, status:'lost'});
  for (const terminal of [lostHeat, wonDeadline, lostDeadline]) {
    for (const command of [...commands,'unknown']) assert.equal(step(terminal, command), terminal);
  }
});

test('browser export and UI script wire every state field, command and restart offline', () => {
  const html = fs.readFileSync(path.join(__dirname,'play/index.html'),'utf8');
  const source = fs.readFileSync(path.join(__dirname,'play/game.js'),'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'HTML IDs must be unique');
  for (const key of Object.keys(fresh)) assert.ok(ids.includes(key));
  for (const command of [...commands,'restart']) assert.match(html, new RegExp('<button\\s+id="' + command + '"'));
  assert.match(html, /<script src="game\.js"><\/script>/);
  assert.match(html, /name="viewport"/);

  function element() {
    return {
      textContent: '', disabled: false, dataset: {}, classList: {toggle() {}},
      setAttribute() {},
      addEventListener(name, callback) { this[name] = callback; },
      nativeClick() { if (!this.disabled) this.click(); }
    };
  }

  const elements = Object.fromEntries(ids.map(id => [id, element()]));
  const pads = Array.from({length:3}, (_, index) => {
    const pad = element();
    const remaining = element();
    const bars = Array.from({length:index+2}, element);
    pad.querySelector = () => remaining;
    pad.querySelectorAll = () => bars;
    return pad;
  });
  const context = vm.createContext({
    document: {
      getElementById: id => elements[id],
      querySelectorAll: () => pads
    }
  });
  context.window = context;
  vm.runInContext(source, context);
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInContext(script, context);

  let expected = initial();
  function checkUI() {
    assert.deepEqual(JSON.parse(elements.game.dataset.state), expected);
    for (const key of Object.keys(expected)) assert.equal(elements[key].textContent, String(expected[key]));
    for (const command of commands) {
      assert.equal(elements[command].disabled, step(expected,command) === expected, command);
    }
    assert.equal(elements.restart.disabled, false);
  }

  checkUI();
  for (const command of ['hold','echo','left','left','hold','hold','hold','rest','echo','rest']) {
    expected = step(expected,command);
    elements[command].nativeClick();
    checkUI();
  }
  elements.restart.nativeClick();
  expected = initial();
  checkUI();
  for (let i=0; i<12; i++) {
    expected = step(expected,'rest');
    elements.rest.nativeClick();
    checkUI();
  }
  elements.restart.nativeClick();
  expected = initial();
  checkUI();
});

