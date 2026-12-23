'use strict';

const { isDeepStrictEqual } = require('node:util');

const commands = ['left', 'middle', 'right', 'rest', 'hold', 'echo'];
const durations = [2, 3, 4];

function initial() {
  return { turn: 0, pads: [0, 0, 0], heat: 0, score: 0, streak: 0,
    status: 'live', echo: 1, hold: 2, bank: [] };
}

function resolve(state, command) {
  const padIndex = commands.indexOf(command);
  const illegal = state.status !== 'live' || padIndex === -1 ||
    (padIndex < 3 && state.pads[padIndex] !== 0) ||
    (command === 'hold' && (state.hold === 0 || state.pads.every(pad => pad === 0))) ||
    (command === 'echo' && (state.echo === 0 || state.bank.length === 0));
  if (illegal) return { next: state, rings: [], illegal: true };

  const next = { ...state, pads: [...state.pads], bank: [...state.bank] };
  switch (command) {
    case 'left':
    case 'middle':
    case 'right':
      next.pads[padIndex] = durations[padIndex];
      next.heat += 2;
      break;
    case 'rest':
      next.heat = Math.max(0, next.heat - 2);
      break;
    case 'hold':
      next.hold -= 1;
      next.heat += 1;
      break;
    case 'echo':
      next.echo -= 1;
      next.heat += 2;
      for (const index of next.bank) {
        if (next.pads[index] === 0) next.pads[index] = durations[index];
      }
      next.bank = [];
      break;
  }
  next.turn += 1;

  const rings = [];
  if (command !== 'hold') {
    next.pads = next.pads.map((remaining, index) => {
      if (remaining === 1) rings.push(index);
      return Math.max(0, remaining - 1);
    });
  }
  if (rings.length > 0) {
    next.score += rings.reduce((sum, index) => sum + durations[index], 0);
    next.score += state.streak + rings.length * (rings.length - 1) / 2;
    next.streak += 1;
    next.heat = Math.max(0, next.heat - rings.length);
    next.bank = rings;
  } else {
    next.streak = 0;
  }
  if (rings.length >= 2) next.echo = Math.min(2, next.echo + 1);
  if (next.heat >= 6) next.status = 'lost';
  else if (next.score >= 18) next.status = 'won';
  else if (next.turn === 12) next.status = 'lost';
  return { next, rings, illegal: false };
}

function step(state, command) {
  return resolve(state, command).next;
}

// Each distinct state is stored with a reproducible shortest legal history.
// Only the reference engine decides which states are reachable.
function explore(visit) {
  let frontier = [{ state: initial(), history: [] }];
  for (let turn = 0; turn <= 12; turn++) {
    const nextFrontier = new Map();
    for (const { state, history } of frontier) {
      for (const command of commands) {
        const outcome = resolve(state, command);
        visit(state, history, command, outcome);
        if (!outcome.illegal) {
          const key = JSON.stringify(outcome.next);
          if (!nextFrontier.has(key)) {
            nextFrontier.set(key, { state: outcome.next, history: [...history, command] });
          }
        }
      }
    }
    frontier = [...nextFrontier.values()];
  }
}

const unknownCommands = ['unknown', 'restart', '', 'LEFT', 'toString', '__proto__'];

function copy(state) {
  return { ...state, pads: [...state.pads], bank: [...state.bank] };
}

function serializable(value) {
  try {
    const json = JSON.stringify(value);
    return json === undefined ? String(value) : JSON.parse(json);
  } catch {
    return '[unserializable value]';
  }
}

function group(name, kind) {
  return { name, kind, ok: true, checks: 0 };
}

function failure(result, sequence, expected, actual, issue) {
  result.ok = false;
  result.failure = { sequence, expected: serializable(expected), actual: serializable(actual), issue };
}

function checkInitial(engine, result) {
  if (!result.ok) return;
  result.checks += 1;
  const expected = initial();
  try {
    const actual = engine.initial();
    if (!isDeepStrictEqual(expected, actual)) failure(result, [], expected, actual, 'initial state');
    if (result.ok) return actual;
  } catch (error) {
    failure(result, [], expected, { error: String(error) }, 'initial threw');
  }
}

function checkEdge(engine, result, state, history, command, expected = step(state, command), input = copy(state)) {
  if (!result.ok) return;
  result.checks += 1;
  try {
    const actual = engine.step(input, command);
    if (!isDeepStrictEqual(input, state)) {
      failure(result, [...history, command], { input: state, output: expected },
        { input, output: actual }, 'step mutated its input');
    } else if (!isDeepStrictEqual(expected, actual)) {
      failure(result, [...history, command], expected, actual, 'unexpected next state');
    }
    if (result.ok) return actual;
  } catch (error) {
    failure(result, [...history, command], expected, { error: String(error) }, 'step threw');
  }
}

function replay(engine, result, history) {
  if (!result.ok) return;
  let actual = checkInitial(engine, result);
  if (!result.ok) return;
  let state = initial();
  for (let index = 0; index < history.length; index++) {
    const command = history[index];
    const next = step(state, command);
    actual = checkEdge(engine, result, state, history.slice(0, index), command, next, actual);
    if (!result.ok) return;
    state = next;
  }
}

// Each predicate describes a final legal or blocked edge of a real play history.
// The first several distinct matching states are retained as concrete witnesses.
const interactionCases = [
  {
    name: 'Hold, clocks, streak and bank',
    predicates: [
      (s, c, o) => c === 'hold' && !o.illegal && s.pads.includes(1) && s.bank.length > 0 && s.streak > 0,
      (s, c, o) => c === 'hold' && !o.illegal && s.pads.filter(pad => pad > 0).length >= 2,
      (s, c, o) => c === 'hold' && !o.illegal && s.hold === 1,
      (s, c, o) => c === 'hold' && o.illegal && s.status === 'live' && s.hold === 0 && s.pads.some(Boolean)
    ]
  },
  {
    name: 'Echo, empty and occupied bank pads',
    predicates: [
      (s, c, o) => c === 'echo' && !o.illegal && s.bank.every(i => s.pads[i] > 0) && o.rings.length === 0,
      (s, c, o) => c === 'echo' && !o.illegal && s.bank.some(i => s.pads[i] > 0) && s.bank.some(i => s.pads[i] === 0),
      (s, c, o) => c === 'echo' && !o.illegal && s.bank.filter(i => s.pads[i] === 0).length >= 2,
      (s, c, o) => c === 'echo' && !o.illegal && s.bank.length === 3
    ]
  },
  {
    name: 'Bank consumption, replacement and silence',
    predicates: [
      (s, c, o) => c === 'echo' && !o.illegal && o.rings.length === 0,
      (s, c, o) => c === 'echo' && !o.illegal && o.rings.length > 0 && !isDeepStrictEqual(s.bank, o.next.bank),
      (s, c, o) => c !== 'echo' && !o.illegal && o.rings.length === 0 && s.bank.length > 0,
      (s, c, o) => c === 'echo' && o.illegal && s.status === 'live' && s.echo === 0 && s.bank.length > 0
    ]
  },
  {
    name: 'Simultaneous rings, pairs and streak',
    predicates: [
      (s, c, o) => !o.illegal && s.streak > 0 && o.rings.length === 2,
      (s, c, o) => !o.illegal && o.rings.length === 3,
      (s, c, o) => !o.illegal && o.rings.length >= 2 && s.heat <= 1 && c === 'rest'
    ]
  },
  {
    name: 'Echo charge replenishment and cap',
    predicates: [
      (s, c, o) => c === 'echo' && !o.illegal && s.echo === 1 && o.rings.length >= 2,
      (s, c, o) => c === 'echo' && !o.illegal && s.echo === 2 && o.rings.length >= 2,
      (s, c, o) => c !== 'echo' && !o.illegal && s.echo === 2 && o.rings.length >= 2,
      (s, c, o) => c !== 'echo' && !o.illegal && s.echo === 0 && o.rings.length >= 2
    ]
  },
  {
    name: 'Conductor outcomes and settlement ordering',
    predicates: [
      (s, c, o) => !o.illegal && o.next.heat >= 6 && o.next.score >= 18,
      (s, c, o) => !o.illegal && o.next.turn === 12 && o.next.status === 'won',
      (s, c, o) => !o.illegal && c !== 'rest' && c !== 'hold' && s.heat + 2 >= 6 && o.next.heat < 6,
      (s, c, o) => c === 'hold' && !o.illegal && o.next.status === 'lost' && s.pads.includes(1),
      (s, c, o) => c === 'echo' && !o.illegal && o.next.turn === 12 && o.next.status === 'lost'
    ]
  }
];

function run(engine) {
  const initialization = group('Initial state', 'ordinary');
  const normal = group('Reachable pad and rest transitions', 'ordinary');
  const conductor = group('Reachable hold and echo transitions', 'ordinary');
  const illegal = group('Blocked and unknown commands', 'ordinary');
  const terminal = group('Terminal states ignore commands', 'ordinary');
  const endings = group('Replayed histories, win and losses', 'ordinary');
  const groups = [initialization, normal, conductor, illegal, terminal, endings];
  checkInitial(engine, initialization);
  checkInitial(engine, initialization);

  const witnessedCases = interactionCases.map(test => ({
    result: group(test.name, 'interaction'),
    tests: test.predicates.map(predicate => ({ predicate, witnesses: [] }))
  }));
  let win;
  let loss;
  let deadlineLoss;
  let stateIndex = 0;
  let turn = -1;

  explore((state, history, command, outcome) => {
    if (state.turn !== turn) {
      turn = state.turn;
      stateIndex = 0;
    }
    if (command === commands[0]) stateIndex += 1;
    // Exhaust the early levels. The later levels are sampled throughout the
    // deterministic traversal, keeping candidate executions well bounded.
    const sampled = state.turn <= 5 || stateIndex <= 64 || stateIndex % 19 === 0;
    if (sampled) {
      if (state.status !== 'live') {
        checkEdge(engine, terminal, state, history, command, outcome.next);
        if (command === commands[0]) checkEdge(engine, terminal, state, history, 'restart', state);
      } else if (outcome.illegal) {
        checkEdge(engine, illegal, state, history, command, outcome.next);
      } else {
        const result = command === 'hold' || command === 'echo' ? conductor : normal;
        checkEdge(engine, result, state, history, command, outcome.next);
      }
      if (state.status === 'live' && command === commands[0]) {
        for (const unknown of unknownCommands) checkEdge(engine, illegal, state, history, unknown, state);
      }
    }

    if (!outcome.illegal) {
      if (!win && outcome.next.status === 'won') win = [...history, command];
      if (!loss && outcome.next.status === 'lost') loss = [...history, command];
      if (!deadlineLoss && outcome.next.status === 'lost' && outcome.next.turn === 12 && outcome.next.heat < 6) {
        deadlineLoss = [...history, command];
      }
    }
    for (const entry of witnessedCases) {
      for (const test of entry.tests) {
        if (test.witnesses.length < 3 && test.predicate(state, command, outcome)) {
          test.witnesses.push({ state, history, command, next: outcome.next });
        }
      }
    }
  });

  for (const history of [win, loss, deadlineLoss]) replay(engine, endings, history);
  for (const entry of witnessedCases) {
    groups.push(entry.result);
    entry.result.witnesses = entry.tests.reduce((total, test) => total + test.witnesses.length, 0);
    for (const test of entry.tests) {
      if (test.witnesses.length === 0) {
        failure(entry.result, [], 'at least one reachable witness', 'none found', 'judge coverage');
        break;
      }
      for (const { state, history, command, next } of test.witnesses) {
        // Check the interaction itself independently of any earlier error.
        // The replay group also feeds each actual output into the next step.
        checkEdge(engine, entry.result, state, history, command, next);
        replay(engine, endings, [...history, command]);
      }
    }
  }

  return { groups, checks: groups.reduce((total, result) => total + result.checks, 0), win, loss };
}

module.exports = { initial, step, commands, run };
