'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const game = require('./play/game.js');
const commands = ['first', 'second', 'third', 'mirror', 'seal'];
const start = {
  turn: 0, deck: [1, 2, 3, 2, 1, 3], hp: 8, foe: 18,
  guard: 0, rage: 0, status: 'live', mirror: 2, seal: 1, exile: []
};
let passed = 0;
function check(name, test) {
  test();
  passed++;
  console.log('PASS ' + name);
}
function freeze(state) {
  Object.freeze(state.deck);
  Object.freeze(state.exile);
  return Object.freeze(state);
}
function run(...actions) {
  let state = game.initial();
  for (const action of actions) state = game.step(freeze(state), action);
  return state;
}

check('exact initial state, fresh arrays and unknown command', () => {
  assert.deepEqual(game.initial(), start);
  const state = freeze(game.initial());
  const fresh = game.initial();
  assert.notEqual(fresh.deck, state.deck);
  assert.notEqual(fresh.exile, state.exile);
  assert.deepEqual(game.step(state, 'restart'), start);
  assert.deepEqual(game.step(state, null), start);
});
check('ordinary damage, guard carry, rage and rotation', () => {
  assert.deepEqual(run('first'), {...start, turn: 1, deck: [2,3,2,1,3,1], hp: 6, foe: 14});
  assert.deepEqual(run('second'), {...start, turn: 1, deck: [1,3,2,1,3,2], guard: 2, rage: 1});
  assert.deepEqual(run('third'), {...start, turn: 1, deck: [1,2,2,1,3,3], foe: 17, rage: 1});
});
check('guard capped before attack and overflow deals immediate damage', () => {
  assert.deepEqual(run('second', 'third'), {
    ...start, turn: 2, deck: [1,3,1,3,2,2], foe: 16, guard: 1, rage: 2
  });
});
check('mirror spends one charge and rotates once, reflects absorbed guard', () => {
  assert.deepEqual(run('mirror'), {...start, turn: 1, deck: [2,3,2,1,3,1], hp: 6, foe: 10, mirror: 1});
  const state = run('mirror', 'mirror');
  assert.deepEqual(state, {...start, turn: 2, deck: [3,2,1,3,1,2], hp: 6, foe: 1, guard: 2, rage: 1, mirror: 0});
  assert.deepEqual(game.step(freeze(state), 'mirror'), state);
});
check('mirror stops after first lethal card and skips the attack', () => {
  assert.deepEqual(run('first', 'third', 'mirror', 'mirror'), {
    ...start, turn: 4, deck: [1,3,1,2,2,3], hp: 5, foe: 0, guard: 2, mirror: 0, status: 'won'
  });
});
check('seal exiles the old middle, rotates the replacement, returns in order', () => {
  const state = run('seal');
  assert.deepEqual(state, {...start, turn: 1, deck: [1,2,1,3,3], foe: 17, rage: 1, seal: 0, exile: [2]});
  assert.deepEqual(game.step(freeze(state), 'seal'), state);
  assert.deepEqual(run('seal', 'first', 'first'), {
    ...start, turn: 3, deck: [1,3,3,1,2,2], hp: 3, foe: 13
  });
  assert.deepEqual(run('first', 'first', 'seal'), {
    ...start, turn: 3, deck: [3,3,1,2,1,2], hp: 1, foe: 10
  });
});
check('full block against an enraged foe replenishes mirror even on a mirror round', () => {
  assert.deepEqual(run('first', 'second', 'mirror', 'first'), {
    ...start, turn: 4, deck: [1,3,1,3,2,2], hp: 5, foe: 2, guard: 1, rage: 2
  });
  assert.deepEqual(run('first', 'first', 'first', 'third', 'mirror'), {
    ...start, turn: 5, deck: [1,1,2,3,3,2], hp: 3, foe: 2, guard: 1, rage: 2
  });
  assert.equal(run('second', 'third').mirror, 2);
});
check('reflection win still takes incoming damage and returns exile on round three', () => {
  assert.deepEqual(run('mirror', 'seal', 'mirror'), {
    ...start, turn: 3, deck: [1,3,1,2,2,3], hp: 5, foe: 0, mirror: 0, status: 'won'
  });
});
const mutualPath = ['first','first','seal','mirror','seal','mirror'];
const mutualResult = {
  ...start, turn: 6, deck: [1,2,3,2,3,1], hp: 0, foe: 0, mirror: 1, status: 'lost'
};
check('reflection double death is lost, with terminal exile return and seal restore', () => {
  assert.deepEqual(run(...mutualPath.slice(0, -1)), {
    ...start, turn: 5, deck: [3,1,2,3,2], hp: 1, foe: 4, guard: 1, rage: 2, seal: 0, exile: [1]
  });
  assert.deepEqual(run(...mutualPath), mutualResult);
  for (const command of [...commands, 'restart', 'unknown']) {
    assert.deepEqual(game.step(freeze(mutualResult), command), mutualResult);
  }
});
check('a ninth-round kill wins and restores exile before returning', () => {
  const state = run('first','first','first','third','mirror','third','seal','third','first');
  assert.deepEqual(state, {
    ...start, turn: 9, deck: [3,2,3,2,1,1], hp: 1, foe: 0, rage: 2, status: 'won'
  });
  for (const command of commands) assert.deepEqual(game.step(freeze(state), command), state);
});
check('reachable-state invariants and command legality throughout the finite duel', () => {
  const seen = new Set();
  let visited = 0;
  const queue = [game.initial()];
  while (queue.length) {
    const state = freeze(queue.pop());
    const key = JSON.stringify(state);
    if (seen.has(key)) continue;
    seen.add(key);
    visited++;
    for (const field of ['turn','hp','foe','guard','rage','mirror','seal']) {
      assert(Number.isInteger(state[field]) && state[field] >= 0, key);
    }
    assert(state.guard <= 5 && state.rage <= 3 && state.mirror <= 2 && state.seal <= 1 && state.turn <= 9, key);
    assert.equal(state.status, state.hp === 0 ? 'lost' : state.foe === 0 ? 'won' : state.turn === 9 ? 'lost' : 'live', key);
    assert.deepEqual([...state.deck, ...state.exile].sort(), [1,1,2,2,3,3], key);
    if (state.turn % 3 === 0) {
      assert.deepEqual(state.exile, [], key);
      assert.equal(state.seal, 1, key);
    }
    for (const command of commands) {
      const next = game.step(state, command);
      const legal = state.status === 'live' && (command !== 'mirror' || state.mirror > 0) && (command !== 'seal' || state.seal > 0);
      if (legal) {
        assert.equal(next.turn, state.turn + 1, key);
        queue.push(next);
      } else {
        assert.deepEqual(next, state, key);
      }
    }
  }
  console.log(`  ${visited} distinct reachable states (including terminal states)`);
});
check('browser export and actual UI script: field text, disabled actions and restart', () => {
  // Lightweight DOM model, for script wiring only. No rendered-browser evidence.
  const html = fs.readFileSync(path.join(__dirname,'play','index.html'), 'utf8');
  const source = fs.readFileSync(path.join(__dirname,'play','game.js'), 'utf8');
  const nodes = new Map();
  for (const match of html.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"[^>]*>/g)) {
    const [, tag, id] = match;
    assert(!nodes.has(id), `Duplicate id: ${id}`);
    const children = new Map();
    const listeners = new Map();
    nodes.set(id, {
      tag, textContent: '', dataset: {}, disabled: false,
      querySelector(selector) {
        if (!children.has(selector)) children.set(selector, {textContent: ''});
        return children.get(selector);
      },
      setAttribute() {},
      addEventListener(event, listener) { listeners.set(event, listener); },
      click() { if (!this.disabled) listeners.get('click')(); }
    });
  }
  const get = id => {
    assert(nodes.has(id), `Missing id: ${id}`);
    return nodes.get(id);
  };
  for (const command of [...commands,'restart']) assert.equal(get(command).tag, 'button');
  const browser = {window: {}};
  vm.runInNewContext(source, browser);
  browser.game = browser.window.game;
  browser.document = {getElementById: get};
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], browser);
  let expected = game.initial();
  const verify = () => {
    assert.deepEqual(JSON.parse(get('game').dataset.state), expected);
    for (const [key, value] of Object.entries(expected)) assert.equal(get(key).textContent, String(value));
    for (const command of commands) assert.equal(get(command).disabled, game.step(expected, command) === expected);
    assert.equal(get('restart').disabled, false);
  };
  verify();
  for (const command of mutualPath) {
    expected = game.step(expected, command);
    get(command).click();
    verify();
  }
  assert.deepEqual(expected, mutualResult);
  for (const command of commands) get(command).click();
  verify();
  get('restart').click();
  expected = game.initial();
  verify();
  get('mirror').click();
  expected = game.step(expected, 'mirror');
  get('mirror').click();
  expected = game.step(expected, 'mirror');
  verify();
  get('mirror').click();
  verify();
});
console.log(`${passed} checks passed`);
