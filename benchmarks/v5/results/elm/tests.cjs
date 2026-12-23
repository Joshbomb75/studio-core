'use strict';

const assert = require('node:assert/strict');
const { initial, step } = require('./play/game.js');

const commands = ['west', 'center', 'east', 'rain', 'graft', 'compost'];
const clear = [0, 0, 0];

function expected(turn, beds, water, fruit, mulch, shield, chain, status = 'live') {
  return { turn, beds, water, fruit, mulch, shield, chain, status };
}

function advance(state, command) {
  const snapshot = JSON.parse(JSON.stringify(state));
  const next = step(state, command);
  assert.deepStrictEqual(state, snapshot, `Input mutated by ${command}`);
  return next;
}

function history(...actions) {
  let state = initial();
  for (const command of actions) {
    assert.equal(state.status, 'live', `History ended before ${command}`);
    const next = advance(state, command);
    assert.equal(next.turn, state.turn + 1, `Unexpected rejection of ${command}`);
    state = next;
  }
  return state;
}

function check(actions, state) {
  const actual = history(...actions);
  assert.deepStrictEqual(actual, state, actions.join(' -> ') || 'initial state');
  return actual;
}

function reject(state, ...actions) {
  for (const command of actions) {
    const snapshot = JSON.parse(JSON.stringify(state));
    assert.deepStrictEqual(advance(state, command), snapshot, `Illegal action ${command} changed state`);
  }
}

// Initial JSON, ordinary watering, unknown commands and full-water rain.
const opening = expected(0, [1, 0, 2], 4, 0, 1, clear, 0);
check([], opening);
reject(initial(), 'restart', 'unknown', 'WEST', '');
check(['center'], expected(1, [1, 2, 2], 3, 0, 1, clear, 0));
check(['rain'], expected(1, [1, 0, 2], 5, 0, 1, clear, 0));
check(['rain', 'rain'], expected(2, [3, 0, 0], 5, 2, 2, clear, 1));

// Harvest on frost beats, spread cannot immediately harvest, and all resets
// precede any spread (including spread between simultaneously reaped beds).
check(['rain', 'rain', 'rain'], expected(3, [0, 0, 0], 5, 5, 3, clear, 2));
check(['west'], expected(1, [0, 1, 2], 3, 2, 2, clear, 1));
check(['west', 'west'], expected(2, [1, 3, 0], 2, 7, 3, clear, 2));
check(['center', 'west'], expected(2, [1, 1, 1], 2, 6, 3, clear, 1));
check(['west', 'west', 'west'], expected(3, [0, 0, 0], 1, 13, 3, clear, 3));

// The chain bonus is awarded once per beat and caps at three. A dry beat
// clears it. Reaching the previous goal (13) does not end the new game.
const fourWest = ['west', 'west', 'west', 'west'];
const dry = check(fourWest, expected(4, [0, 1, 0], 0, 18, 3, clear, 3));
reject(dry, 'west', 'center', 'east', 'compost');
check([...fourWest, 'rain'], expected(5, [0, 1, 0], 2, 18, 3, clear, 0));

// Graft spends mulch, includes formerly empty center, and settles normally.
const noMulch = check(['graft'], expected(1, [2, 2, 0], 4, 0, 0, clear, 0));
reject(noMulch, 'graft');
check(['graft', 'rain'], expected(2, [0, 1, 1], 5, 4, 2, clear, 1));
check(['west', 'graft'], expected(2, [0, 3, 2], 3, 5, 2, clear, 2));

// Compost protects only occupied beds, applies before settlement, does not
// erase protection after harvest, refreshes shields without stacking, and
// expires even when a bed is empty or frost does not occur.
check(['compost'], expected(1, [1, 0, 2], 2, 0, 1, [1, 0, 1], 0));
const shielded = check(['west', 'compost'], expected(2, [1, 2, 0], 1, 5, 3, [0, 1, 1], 2));
reject(shielded, 'compost');
check(['west', 'compost', 'rain'], expected(3, [0, 2, 0], 3, 5, 3, clear, 0));
check(['west', 'compost', 'graft'], expected(3, [0, 1, 2], 1, 5, 2, clear, 0));
check(['west', 'west', 'compost'], expected(3, [1, 0, 0], 0, 11, 3, [1, 1, 0], 3));
check(['rain', 'compost', 'compost'], expected(3, [0, 0, 0], 1, 5, 3, [1, 0, 0], 2));
const empty = check(['west', 'west', 'rain'], expected(3, [0, 0, 0], 4, 11, 3, clear, 3));
reject(empty, 'compost');

// A nine-beat deadline, exact new threshold, win priority on the last beat,
// and frozen terminal state for every command.
const earlyWin = check(['west', 'east', 'west', 'rain', 'east'], expected(5, [1, 0, 0], 2, 19, 3, clear, 3, 'won'));
const finalBeat = [...fourWest, 'rain', 'rain', 'rain', 'rain'];
check(finalBeat, expected(8, [0, 2, 0], 5, 18, 3, clear, 0));
const finalWin = check([...finalBeat, 'center'], expected(9, [0, 0, 0], 4, 20, 3, clear, 1, 'won'));
const loss = check([...finalBeat, 'west'], expected(9, [1, 1, 0], 4, 18, 3, clear, 0, 'lost'));
for (const state of [earlyWin, finalWin, loss]) reject(state, ...commands, 'restart', 'unknown');
check([], opening);

console.log('Frost Orchard rule checks passed.');
