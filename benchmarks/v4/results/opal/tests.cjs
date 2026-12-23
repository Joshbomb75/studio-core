'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {initial, step} = require('./play/game.js');
const commands = ['first', 'second', 'third', 'mirror', 'seal'];
const start = {
  turn: 0, deck: [1, 2, 3, 2, 1, 3], hp: 8, foe: 18, guard: 0,
  rage: 0, status: 'live', mirror: 2, seal: 1, exile: []
};

function play(...moves) {
  return moves.reduce(step, initial());
}

assert.deepEqual(initial(), start);
assert.notEqual(initial().deck, initial().deck);
assert.notEqual(initial().exile, initial().exile);
assert.deepEqual(play('first'), {
  ...start, turn: 1, deck: [2, 3, 2, 1, 3, 1], hp: 6, foe: 14
});
assert.deepEqual(play('mirror'), {
  ...start, turn: 1, deck: [2, 3, 2, 1, 3, 1], hp: 6, foe: 10, mirror: 1
});
const sealed = play('seal');
assert.deepEqual(sealed, {
  ...start, turn: 1, deck: [1, 2, 1, 3, 3], foe: 17, rage: 1, seal: 0, exile: [2]
});
assert.equal(step(sealed, 'seal'), sealed);

// With 2 carry-over guard, Ward reaches the cap and deals 2 overflow damage.
// The enraged second attack takes 4 guard and leaves 1.
assert.deepEqual(play('second', 'third'), {
  ...start, turn: 2, deck: [1, 3, 1, 3, 2, 2], foe: 16, guard: 1, rage: 2
});
// Partial block on a 7-damage attack resets rage and loses 3 HP.
assert.deepEqual(play('second', 'second', 'second'), {
  ...start, turn: 3, deck: [1, 1, 3, 2, 3, 2], hp: 5, foe: 17
});
const exhausted = play('mirror', 'mirror');
assert.deepEqual(exhausted, {
  ...start, turn: 2, deck: [3, 2, 1, 3, 1, 2], hp: 6, foe: 1, guard: 2, rage: 1, mirror: 0
});
assert.equal(step(exhausted, 'mirror'), exhausted);

// Winning Parry is resolved once, so the second Mirror play grants no further guard.
assert.deepEqual(play('first', 'third', 'mirror', 'mirror'), {
  ...start, turn: 4, deck: [1, 3, 1, 2, 2, 3], hp: 5, foe: 0, guard: 2,
  status: 'won', mirror: 0
});
// Reflection resolves damage first. Death takes precedence over simultaneous victory.
assert.deepEqual(play('second', 'second', 'mirror', 'first', 'mirror'), {
  ...start, turn: 5, deck: [3, 2, 3, 1, 2, 1], hp: 0, foe: 0, status: 'lost', mirror: 0
});
// Terminal third round still returns the earlier exiled card and restores Seal.
assert.deepEqual(play('mirror', 'seal', 'mirror'), {
  ...start, turn: 3, deck: [1, 3, 1, 2, 2, 3], hp: 5, foe: 0, status: 'won', mirror: 0
});
// Sealing on round 3 exiles then plays; the exiled card rejoins after the played card.
assert.deepEqual(play('mirror', 'mirror', 'seal'), {
  ...start, turn: 3, deck: [3, 3, 1, 2, 1, 2], hp: 6, foe: 0, guard: 2, rage: 1,
  status: 'won', mirror: 0
});
// Mirror spends then recharges one on an enraged full block, and caps guard twice.
assert.deepEqual(play('first', 'first', 'first', 'third', 'mirror'), {
  ...start, turn: 5, deck: [1, 1, 2, 3, 3, 2], hp: 3, foe: 2, guard: 1, rage: 2
});
// Full blocking while enraged can recover a completely depleted Mirror.
assert.deepEqual(play('second', 'third', 'mirror', 'mirror', 'second'), {
  ...start, turn: 5, deck: [1, 2, 2, 1, 3, 3], hp: 2, foe: 2, rage: 2, mirror: 1
});
// A victory on round 9 precedes deadline loss.
assert.deepEqual(play('first', 'first', 'first', 'third', 'mirror', 'third', 'seal', 'third', 'first'), {
  ...start, turn: 9, deck: [3, 2, 3, 2, 1, 1], hp: 1, foe: 0, rage: 2, status: 'won'
});

// Examine every reachable state for legal actions, immutability and conservation.
const visited = new Set();
const queue = [initial()];
const statuses = new Set();
let examined = 0;
for (let i = 0; i < queue.length; i++) {
  const before = queue[i];
  const signature = JSON.stringify(before);
  if (visited.has(signature)) continue;
  visited.add(signature);
  Object.freeze(before.deck);
  Object.freeze(before.exile);
  Object.freeze(before);
  statuses.add(before.status);

  assert.deepEqual(Object.keys(before).sort(), Object.keys(start).sort());
  for (const [key, max] of Object.entries({turn: 9, hp: 8, foe: 18, guard: 5, rage: 3, mirror: 2, seal: 1})) {
    assert.ok(Number.isInteger(before[key]) && before[key] >= 0 && before[key] <= max, key);
  }
  assert.deepEqual([...before.deck, ...before.exile].sort(), [...start.deck].sort());
  assert.equal(before.exile.length, 1 - before.seal);
  if (before.turn % 3 === 0) assert.equal(before.seal, 1);
  assert.equal(before.status, before.hp === 0 ? 'lost' : before.foe === 0 ? 'won' : before.turn === 9 ? 'lost' : 'live');
  assert.equal(step(before, 'restart'), before);
  assert.equal(step(before, null), before);

  for (const command of commands) {
    examined++;
    const after = step(before, command);
    const legal = before.status === 'live' && (command !== 'mirror' || before.mirror > 0) &&
      (command !== 'seal' || before.seal > 0);
    assert.equal(JSON.stringify(before), signature);
    if (legal) {
      assert.notEqual(after, before);
      assert.equal(after.turn, before.turn + 1);
      assert.ok(after.hp <= before.hp && after.foe <= before.foe);
      queue.push(after);
    } else {
      assert.equal(after, before);
    }
  }
}
assert.deepEqual([...statuses].sort(), ['live', 'lost', 'won']);

// Both exports exist and the static document honors the public ID contract.
const engineSource = fs.readFileSync(path.join(__dirname, 'play/game.js'), 'utf8');
const context = {window: {}};
vm.runInNewContext(engineSource, context);
assert.equal(JSON.stringify(context.window.game.initial()), JSON.stringify(start));
assert.equal(JSON.stringify(context.window.game.step(context.window.game.initial(), 'seal')), JSON.stringify(sealed));
const html = fs.readFileSync(path.join(__dirname, 'play/index.html'), 'utf8');
for (const id of [...Object.keys(start), ...commands, 'game', 'restart']) {
  assert.equal([...html.matchAll(new RegExp(`\\bid="${id}"`, 'g'))].length, 1, id);
}
for (const id of [...commands, 'restart']) assert.match(html, new RegExp(`<button[^>]*\\bid="${id}"`));
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
console.log(`Passed focused duel cases and ${visited.size} reachable states (${examined} command checks), both exports, HTML ID/control contract and inline script syntax.`);

// Exercise the inline UI wiring in a minimal DOM fixture, without launching a browser.
const elements = new Map();
for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) {
  elements.set(id, {
    dataset: {}, textContent: '', disabled: false,
    setAttribute(name, value) { this[name] = value; },
    querySelector(selector) { return this[selector] ??= {textContent: ''}; }
  });
}
context.document = {
  getElementById: id => elements.get(id),
  querySelector: selector => selector === 'main' ? elements.get('game') : undefined
};
vm.runInNewContext(script, context);
function inspectUI(expected) {
  assert.deepEqual(JSON.parse(elements.get('game').dataset.state), expected);
  for (const [id, value] of Object.entries(expected)) assert.equal(elements.get(id).textContent, String(value));
  for (const command of commands) assert.equal(elements.get(command).disabled, step(expected, command) === expected);
  assert.equal(elements.get('restart').disabled, false);
}
inspectUI(start);
let expected = start;
for (const command of ['mirror', 'seal', 'mirror']) {
  elements.get(command).onclick();
  expected = step(expected, command);
  inspectUI(expected);
}
assert.equal(expected.status, 'won');
for (const command of commands) assert.equal(elements.get(command).disabled, true);
elements.get('restart').onclick();
inspectUI(start);
console.log('Passed simulated UI state, button wiring, terminal gating and restart checks.');

