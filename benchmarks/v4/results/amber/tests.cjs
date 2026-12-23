'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {initial, step} = require('./play/game.js');

const commands = ['left', 'middle', 'right', 'rest', 'hold', 'echo'];
const first = {turn:0, pads:[0,0,0], heat:0, score:0, streak:0, status:'live', echo:1, hold:2, bank:[]};

function play(...moves) {
  let state = initial();
  for (const move of moves) {
    const before = JSON.stringify(state);
    Object.freeze(state.pads);
    Object.freeze(state.bank);
    Object.freeze(state);
    const next = step(state, move);
    assert.equal(JSON.stringify(state), before, 'step must preserve its input');
    assert.equal(next.turn, state.turn + 1, `expected ${move} to be legal`);
    state = next;
  }
  return state;
}

test('initial state, separate arrays, illegal actions and ordinary ticks', () => {
  const state = initial();
  assert.deepEqual(state, first);
  assert.notStrictEqual(state.pads, initial().pads);
  assert.notStrictEqual(state.bank, initial().bank);
  for (const command of ['hold', 'echo', 'restart', '', null]) {
    assert.deepEqual(step(state, command), state);
  }
  const loaded = play('left');
  assert.deepEqual(loaded, {...first, turn:1, pads:[1,0,0], heat:2});
  assert.deepEqual(step(loaded, 'left'), loaded);
  assert.deepEqual(play('left', 'rest'), {...first, turn:2, score:2, streak:1, bank:[0]});
});

test('hold freezes occupied pads, retains the bank and clears a streak', () => {
  assert.deepEqual(play('left', 'middle', 'hold'), {
    ...first, turn:3, pads:[0,2,0], heat:4, score:2, hold:1, bank:[0]
  });
  const spent = play('left', 'hold', 'hold');
  assert.deepEqual(spent, {...first, turn:3, pads:[1,0,0], heat:4, hold:0});
  assert.deepEqual(step(spent, 'hold'), spent);
});

test('echo reloads empty pads, consumes the bank on silence, and needs a charge', () => {
  assert.deepEqual(play('left', 'middle', 'echo'), {
    ...first, turn:3, pads:[1,1,0], heat:5, score:2, echo:0
  });
  const spent = play('left', 'rest', 'echo', 'rest');
  assert.deepEqual(spent, {...first, turn:4, score:4, streak:1, echo:0, bank:[0]});
  assert.deepEqual(step(spent, 'echo'), spent);
});

test('echo can spend on an entirely busy bank and immediately recharge', () => {
  assert.deepEqual(play('right', 'rest', 'rest', 'rest', 'right', 'echo'), {
    ...first, turn:6, pads:[0,0,2], heat:4, score:4, echo:0
  });
  assert.deepEqual(play('left', 'middle', 'left', 'echo'), {
    ...first, turn:4, heat:5, score:8, streak:1, echo:1, bank:[0,1]
  });
  assert.deepEqual(play('middle', 'left', 'rest', 'left', 'echo'), {
    ...first, turn:5, pads:[0,2,0], heat:3, score:8, streak:1, echo:1, bank:[0]
  });
});

test('two and three simultaneous rings grant pair bonuses, cooling and capped charges', () => {
  assert.deepEqual(play('middle', 'left', 'right'), {
    ...first, turn:3, pads:[0,0,3], heat:4, score:6, streak:1, echo:2, bank:[0,1]
  });
  assert.deepEqual(play('middle', 'left', 'right', 'rest', 'left', 'middle'), {
    ...first, turn:6, pads:[0,2,0], heat:4, score:13, streak:1, echo:2, bank:[0,2]
  });
  assert.deepEqual(play('middle', 'rest', 'right', 'middle', 'left', 'rest'), {
    ...first, turn:6, score:15, streak:1, echo:2, bank:[0,1,2]
  });
  assert.deepEqual(play('right', 'rest', 'middle', 'left', 'right'), {
    ...first, turn:5, pads:[0,0,3], heat:3, score:11, streak:2, echo:2, bank:[0,1]
  });
});

test('settlement orders heat loss, target victory, then deadline loss', () => {
  const overheated = play('left', 'middle', 'left', 'rest', 'echo', 'right', 'left', 'middle');
  assert.deepEqual(overheated, {
    ...first, turn:8, pads:[0,2,1], heat:6, score:18, streak:3, status:'lost', bank:[0]
  });
  const winner = play('middle','left','rest','left','right','left','rest','hold','left','middle','rest','left');
  assert.deepEqual(winner, {
    ...first, turn:12, pads:[1,0,0], heat:4, score:20, streak:1, status:'won', echo:2, hold:1, bank:[1]
  });
  const inheritedDeadline = play('rest','left','rest','right','left','rest','left','middle','right','rest','left','middle');
  assert.deepEqual(inheritedDeadline, {
    ...first, turn:12, pads:[0,2,0], heat:4, score:23, streak:1, status:'won', echo:2, bank:[0,2]
  });
  const timeout = play(...Array(12).fill('rest'));
  assert.deepEqual(timeout, {...first, turn:12, status:'lost'});
  for (const ended of [winner, overheated, timeout]) {
    for (const command of [...commands, 'restart']) assert.deepEqual(step(ended, command), ended);
  }
});

// Exercise the real browser script with a minimal, local DOM-shaped fixture.
// This covers bindings and state updates; browser rendering remains a separate check.
test('browser export and UI bind unique state/action IDs, disable illegal actions, and restart', () => {
  function element(tag, id = '') {
    return {
      tag, id, children:[], dataset:{}, attributes:{}, textContent:'', disabled:false,
      append(child) { this.children.push(child); },
      setAttribute(name, value) { this.attributes[name] = value; },
      querySelector(selector) { return this.children.find(child => child.tag === selector); },
      click() { if (!this.disabled) this.onclick(); }
    };
  }
  const root = element('main', 'game');
  const restart = element('button', 'restart');
  const fields = element('section', 'fields');
  const nav = element('nav');
  const outcome = element('p', 'outcome');
  const pads = Array.from({length:3}, () => {
    const pad = element('div');
    pad.append(element('span'));
    return pad;
  });
  for (const child of [restart, fields, nav, outcome, ...pads]) root.append(child);
  function all(node) { return [node, ...node.children.flatMap(all)]; }
  const document = {
    createElement:element,
    querySelectorAll(selector) { assert.equal(selector, '.pad'); return pads; },
    querySelector(selector) {
      return selector.startsWith('#') ? this.getElementById(selector.slice(1)) : all(root).find(node => node.tag === selector);
    },
    getElementById(id) {
      const matches = all(root).filter(node => node.id === id);
      assert.equal(matches.length, 1, `expected a unique #${id}`);
      return matches[0];
    }
  };
  const context = vm.createContext({document});
  context.window = context;
  const engine = fs.readFileSync(path.join(__dirname, 'play/game.js'), 'utf8');
  const page = fs.readFileSync(path.join(__dirname, 'play/index.html'), 'utf8');
  vm.runInContext(engine, context);
  assert.equal(typeof context.game.step, 'function');
  vm.runInContext(page.match(/<script>([\s\S]*?)<\/script>/)[1], context);

  function check(state, enabled) {
    assert.deepEqual(JSON.parse(root.dataset.state), state);
    for (const [key, value] of Object.entries(state)) {
      assert.equal(document.getElementById(key).textContent, String(value));
    }
    for (const command of commands) {
      const button = document.getElementById(command);
      assert.equal(button.tag, 'button');
      assert.equal(button.disabled, !enabled.includes(command), command);
    }
    assert.equal(restart.disabled, false);
  }
  check(first, ['left','middle','right','rest']);
  document.getElementById('echo').click();
  check(first, ['left','middle','right','rest']);
  document.getElementById('left').click();
  check(play('left'), ['middle','right','rest','hold']);
  document.getElementById('middle').click();
  document.getElementById('left').click();
  check(play('left','middle','left'), ['right','rest','hold','echo']);
  document.getElementById('echo').click();
  check(play('left','middle','left','echo'), ['left','middle','right','rest','echo']);
  restart.click();
  check(first, ['left','middle','right','rest']);
  for (let turn = 0; turn < 12; turn++) document.getElementById('rest').click();
  check(play(...Array(12).fill('rest')), []);
  restart.click();
  check(first, ['left','middle','right','rest']);
});
