#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');

// Independent transcription of the original Mudlight Run rules.
const CHART = [
  '#########',
  '#S..~..L#',
  '###.###.#',
  '###.!!..#',
  '#######.#',
  '#######H#',
  '#########',
];
const TIDES = { spring: [0, 1, 3, 1], neap: [1, 1, 2, 1] };
const MOVES = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0], '.': [0, 0] };
const ACTIONS = Object.keys(MOVES);
const INVALID = ['?', '', 'NE'];
const LIMIT = 14;

function initial(mode) {
  return { x: 1, y: 1, mode, lamp: false, turn: 0, status: 'playing' };
}

function oracle(state, action) {
  if (state.status !== 'playing' || !Object.hasOwn(MOVES, action)) return state;
  const [dx, dy] = MOVES[action];
  const next = { ...state, x: state.x + dx, y: state.y + dy, turn: state.turn + 1 };
  const tile = CHART[next.y][next.x];
  const level = TIDES[next.mode][next.turn % 4];
  if (tile === '#' || (tile === '~' && level !== 3) || (tile === '!' && level !== 1 && level !== 2)) {
    next.status = 'lost';
    return next;
  }
  if (tile === 'L') next.lamp = true;
  if (tile === 'H' && next.lamp) next.status = 'won';
  else if (next.turn === LIMIT) next.status = 'lost';
  return next;
}

// Only the position of a losing boat is allowed to vary between implementations.
function compare(actual, expected) {
  assert.ok(actual && typeof actual === 'object', 'step/start must return a state object');
  for (const name of Object.keys(expected)) {
    if (expected.status === 'lost' && (name === 'x' || name === 'y')) continue;
    assert.equal(actual[name], expected[name], `state.${name}`);
  }
}

function key(state) {
  return [state.x, state.y, state.turn, state.lamp].join(',');
}

let context = {};
let checks = 0;

function evaluate(api, mode) {
  const expected = initial(mode);
  context = { mode, route: '', operation: 'start' };
  const actual = api.start(mode);
  compare(actual, expected);
  checks += 1;

  const queue = [{ expected, actual, route: '' }];
  const seen = new Set([key(expected)]);
  let transitions = 0;
  let won = 0;
  let lost = 0;
  let finalTurnWin;

  function step(actual, action, route, expected, noChange = false) {
    context = { mode, route, action, operation: noChange ? 'ignored action' : 'step' };
    const before = structuredClone(actual);
    const after = api.step(actual, action);
    assert.deepEqual(actual, before, 'step mutated its input');
    compare(after, expected);
    if (noChange) assert.deepEqual(after, before, 'ignored action changed the state');
    checks += 1;
    return after;
  }

  for (const entry of queue) {
    for (const action of INVALID) step(entry.actual, action, entry.route, entry.expected, true);
    for (const action of ACTIONS) {
      const next = oracle(entry.expected, action);
      const route = entry.route + action;
      const after = step(entry.actual, action, route, next);
      transitions += 1;
      if (next.status === 'playing') {
        const identity = key(next);
        if (!seen.has(identity)) {
          seen.add(identity);
          queue.push({ expected: next, actual: after, route });
        }
      } else {
        if (next.status === 'won') {
          won += 1;
          if (next.turn === LIMIT && !finalTurnWin) finalTurnWin = route;
        } else lost += 1;
        for (const ignored of [...ACTIONS, ...INVALID]) step(after, ignored, route, next, true);
      }
    }
  }
  context = { mode, operation: 'coverage' };
  assert.ok(finalTurnWin, 'oracle failed to exercise a win exactly on the deadline');
  return { reachable: seen.size, transitions, won, lost, finalTurnWin };
}

function main() {
  assert.equal(process.argv.length, 3, 'usage: node rules.cjs path/to/play');
  const gamePath = path.resolve(process.argv[2], 'game.js');
  context = { operation: 'load game.js' };
  require(gamePath);
  const api = globalThis.Mudlight;
  assert.ok(api && typeof api.start === 'function' && typeof api.step === 'function', 'missing Mudlight API');
  context = { operation: 'chart' };
  assert.deepEqual(api.chart, CHART, 'chart differs from the original');
  context = { mode: 'spring', route: '', operation: 'default start' };
  compare(api.start(), initial('spring'));
  checks += 1;
  const modes = {};
  for (const mode of Object.keys(TIDES)) modes[mode] = evaluate(api, mode);
  context = { operation: 'chart after play' };
  assert.deepEqual(api.chart, CHART, 'chart was mutated');
  console.log(JSON.stringify({ ok: true, checks, modes }));
}

try {
  main();
} catch (error) {
  console.log(JSON.stringify({ ok: false, checks, counterexample: context, error: String(error?.message ?? error).slice(0, 1000) }));
  process.exitCode = 1;
}
