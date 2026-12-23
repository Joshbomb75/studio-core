'use strict';

const { isDeepStrictEqual } = require('node:util');

const commands = ['first', 'second', 'third', 'mirror', 'seal'];
const ordinaryCards = ['first', 'second', 'third'];

function initial() {
  return {
    turn: 0, deck: [1, 2, 3, 2, 1, 3], hp: 8, foe: 18,
    guard: 0, rage: 0, status: 'live', mirror: 2, seal: 1, exile: []
  };
}

function transition(state, command) {
  if (state.status !== 'live' || !commands.includes(command) ||
      (command === 'mirror' && !state.mirror) ||
      (command === 'seal' && !state.seal)) {
    return { state, played: [] };
  }

  const next = { ...state, deck: [...state.deck], exile: [...state.exile] };
  const event = { state: next, played: [], attack: 0, absorbed: 0, reflection: 0 };

  let index = ordinaryCards.indexOf(command);
  let repetitions = 1;
  if (command === 'mirror') {
    index = 0;
    repetitions = 2;
    next.mirror--;
  }
  if (command === 'seal') {
    index = 1;
    next.seal--;
    const [removed] = next.deck.splice(index, 1);
    next.exile.push(removed);
    event.exiled = removed;
  }

  const [card] = next.deck.splice(index, 1);
  next.deck.push(card);
  for (let repetition = 0; repetition < repetitions && next.foe > 0; repetition++) {
    const damage = card === 1 ? 4 : card === 3 ? 1 : 0;
    const guard = card === 2 ? 4 : card === 3 ? 2 : 0;
    const overflow = Math.max(0, next.guard + guard - 5);
    next.guard = Math.min(5, next.guard + guard);
    next.foe = Math.max(0, next.foe - damage - 2 * overflow);
    event.played.push({ card, damage, guard, overflow });
  }

  next.turn++;
  if (next.foe > 0) {
    event.rageBefore = next.rage;
    event.guardBefore = next.guard;
    event.attack = [2, 3, 5][(next.turn - 1) % 3] + next.rage;
    event.absorbed = Math.min(next.guard, event.attack);
    next.guard -= event.absorbed;
    next.hp = Math.max(0, next.hp - (event.attack - event.absorbed));
    if (event.absorbed === event.attack) {
      if (next.rage >= 1) next.mirror = Math.min(2, next.mirror + 1);
      next.rage = Math.min(3, next.rage + 1);
    } else {
      next.rage = 0;
    }
    if (command === 'mirror') {
      event.reflection = event.absorbed;
      next.foe = Math.max(0, next.foe - event.reflection);
    }
  }

  if (next.turn % 3 === 0) {
    event.returned = [...next.exile];
    next.deck.push(...next.exile);
    next.exile = [];
    next.seal = 1;
  }

  next.status = next.hp === 0 ? 'lost' : next.foe === 0 ? 'won' : next.turn === 9 ? 'lost' : 'live';
  return event;
}

function step(state, command) {
  return transition(state, command).state;
}

const clone = value => JSON.parse(JSON.stringify(value));
const stateKey = state => JSON.stringify(state);

// Witnesses are derived solely from the reference rules, by walking legal histories.
// A witness records the path to a real transition and its exact resulting state.
const interactionCases = [
  {
    name: 'Mirror nonlethal double play and single cycling',
    match: (before, cmd, event) => cmd === 'mirror' && event.played.length === 2 && event.attack > 0
  },
  {
    name: 'Mirror first play kills, second play suppressed',
    match: (before, cmd, event) => cmd === 'mirror' && event.played.length === 1 && event.state.foe === 0 && event.played[0].guard > 0 && event.state.guard < 5
  },
  {
    name: 'Mirror second play kills before an attack',
    match: (before, cmd, event) => cmd === 'mirror' && event.played.length === 2 && event.attack === 0
  },
  {
    name: 'Mirror partial absorption reflects after hp damage',
    match: (before, cmd, event) => cmd === 'mirror' && event.absorbed > 0 && event.absorbed < event.attack && event.state.hp > 0
  },
  {
    name: 'Mirror reflection kills both combatants',
    match: (before, cmd, event) => cmd === 'mirror' && event.reflection > 0 && event.state.foe === 0 && event.state.hp === 0
  },
  {
    name: 'Mirror reflection wins after the attack',
    match: (before, cmd, event) => cmd === 'mirror' && event.reflection > 0 && event.state.status === 'won'
  },
  {
    name: 'Mirror restoration after spending on an enraged attack',
    match: (before, cmd, event) => cmd === 'mirror' && event.rageBefore >= 1 && event.absorbed === event.attack && event.state.mirror === before.mirror
  },
  {
    name: 'Mirror restoration from an empty charge count',
    match: (before, cmd, event) => cmd !== 'mirror' && before.mirror === 0 && event.state.mirror === 1
  },
  {
    name: 'Already full mirror charge stays capped on restoration',
    match: (before, cmd, event) => cmd !== 'mirror' && before.mirror === 2 && event.rageBefore >= 1 && event.absorbed === event.attack
  },
  {
    name: 'Mirror applies guard overflow on both individual plays',
    match: (before, cmd, event) => cmd === 'mirror' && event.played.length === 2 && event.played.every(card => card.overflow > 0)
  },
  {
    name: 'Hybrid overflow kills before the retaliation',
    match: (before, cmd, event) => event.played.some(card => card.card === 3 && card.overflow > 0) && event.attack === 0 && event.state.foe === 0
  },
  {
    name: 'Seal exiles a distinct card and plays the new middle',
    match: (before, cmd, event) => cmd === 'seal' && event.played[0].card !== event.exiled && event.state.exile.length === 1
  },
  {
    name: 'Seal on a third round immediately returns the removed card',
    match: (before, cmd, event) => cmd === 'seal' && event.state.turn % 3 === 0 && event.returned.length > 0
  },
  {
    name: 'Exiled card returns on a terminal third round',
    match: (before, cmd, event) => before.exile.length > 0 && event.returned?.length > 0 && event.state.status !== 'live'
  },
  {
    name: 'Seal plays a card that overflows guard',
    match: (before, cmd, event) => cmd === 'seal' && event.played.some(card => card.overflow > 0)
  },
  {
    name: 'Seal on a terminal third round still returns the removed card',
    match: (before, cmd, event) => cmd === 'seal' && event.returned?.length > 0 && event.state.status !== 'live'
  },
  {
    name: 'Partial enraged attack resets rage and spends remaining guard',
    match: (before, cmd, event) => event.rageBefore >= 1 && event.absorbed > 0 && event.absorbed < event.attack
  },
  {
    name: 'Mirror restoration and reflection combine on a winning turn',
    match: (before, cmd, event) => cmd === 'mirror' && event.rageBefore >= 1 && event.absorbed === event.attack && event.state.foe === 0 && event.state.mirror === before.mirror
  },
  {
    name: 'Foe death on round nine takes precedence over the deadline',
    match: (before, cmd, event) => event.state.turn === 9 && event.state.status === 'won'
  },
  {
    name: 'Simultaneous death on round nine favors player death',
    match: (before, cmd, event) => event.state.turn === 9 && event.state.hp === 0 && event.state.foe === 0
  }
];

function explore() {
  const layers = [[{ state: initial(), sequence: [] }]];
  const witnesses = new Map();
  const terminals = new Map();
  let win;
  let loss;

  for (let turn = 0; turn < 9; turn++) {
    const following = new Map();
    for (const { state, sequence } of layers[turn]) {
      for (const command of commands) {
        const event = transition(state, command);
        if (!event.played.length) continue;
        const path = [...sequence, command];
        const after = event.state;
        for (const test of interactionCases) {
          if (!witnesses.has(test.name) && test.match(state, command, event)) {
            witnesses.set(test.name, path);
          }
        }
        const key = stateKey(after);
        if (after.status !== 'live') {
          if (after.status === 'won' && !win) win = path;
          if (after.status === 'lost' && !loss) loss = path;
          if (!terminals.has(key)) terminals.set(key, { state: after, sequence: path });
          continue;
        }
        if (!following.has(key)) following.set(key, { state: after, sequence: path });
      }
    }
    layers.push([...following.values()]);
  }
  return { layers, witnesses, terminals: [...terminals.values()], win, loss };
}

function printable(value) {
  try {
    const text = JSON.stringify(value, (key, entry) => {
      if (typeof entry === 'undefined' || typeof entry === 'function' || typeof entry === 'symbol') return String(entry);
      if (typeof entry === 'bigint') return `${entry}n`;
      if (typeof entry === 'number' && !Number.isFinite(entry)) return String(entry);
      return entry;
    });
    return JSON.parse(text);
  } catch {
    return { representation: require('node:util').inspect(value, { depth: 3, getters: false }) };
  }
}

function run(engine) {
  const exploration = explore();
  const groups = [];
  let checks = 0;

  function fail(reason, sequence, expected, actual) {
    return { reason, sequence: [...sequence], expected: printable(expected), actual: printable(actual) };
  }

  function checkInitial() {
    checks++;
    const expected = initial();
    try {
      const actual = engine.initial();
      return isDeepStrictEqual(actual, expected)
        ? { actual }
        : { failure: fail('initial state mismatch', [], expected, actual) };
    } catch (error) {
      return { failure: fail('initial threw', [], expected, String(error)) };
    }
  }

  function checkStep(input, command, expected, sequence) {
    checks++;
    const snapshot = clone(input);
    try {
      const actual = engine.step(input, command);
      if (!isDeepStrictEqual(input, snapshot)) {
        return { failure: fail('step mutated its input', sequence, snapshot, input) };
      }
      if (!isDeepStrictEqual(actual, expected)) {
        return { failure: fail('next state mismatch', sequence, expected, actual) };
      }
      return { actual };
    } catch (error) {
      return { failure: fail('step threw', sequence, expected, String(error)) };
    }
  }

  function group(name, kind, verify, witness) {
    const firstCheck = checks;
    const failure = verify();
    groups.push({ name, kind, ok: !failure, checks: checks - firstCheck, ...(witness ? { witness } : {}), ...failure });
  }

  function replay(sequence) {
    const result = checkInitial();
    if (result.failure) return result.failure;
    let actual = result.actual;
    let expected = initial();
    for (let index = 0; index < sequence.length; index++) {
      const command = sequence[index];
      expected = step(expected, command);
      const action = checkStep(actual, command, expected, sequence.slice(0, index + 1));
      if (action.failure) return action.failure;
      actual = action.actual;
    }
    return undefined;
  }

  group('Exact initial state and repeated restart', 'ordinary', () => {
    const first = checkInitial();
    if (first.failure) return first.failure;
    const action = checkStep(first.actual, 'mirror', step(initial(), 'mirror'), ['mirror']);
    if (action.failure) return action.failure;
    return checkInitial().failure;
  });

  group('All distinct reachable live states and every action', 'ordinary', () => {
    for (const layer of exploration.layers) {
      for (const { state, sequence } of layer) {
        for (const command of commands) {
          const expected = step(state, command);
          const action = checkStep(clone(state), command, expected, [...sequence, command]);
          if (action.failure) return action.failure;
        }
      }
    }
    return undefined;
  });

  group('Unknown commands are inert on reachable live states', 'ordinary', () => {
    const unknown = ['unknown', '', 'restart', 'First', 'constructor', '__proto__', 'toString'];
    for (const layer of exploration.layers) {
      for (const { state, sequence } of layer) {
        for (const command of unknown) {
          const action = checkStep(clone(state), command, state, [...sequence, command]);
          if (action.failure) return action.failure;
        }
      }
    }
    return undefined;
  });

  group('All terminal states ignore every action and unknown commands', 'ordinary', () => {
    for (const { state, sequence } of exploration.terminals) {
      for (const command of [...commands, 'unknown', 'restart']) {
        const action = checkStep(clone(state), command, state, [...sequence, command]);
        if (action.failure) return action.failure;
      }
    }
    return undefined;
  });

  group('Pure repeated steps with frozen reachable states', 'ordinary', () => {
    for (const layer of exploration.layers) {
      const stride = Math.max(1, Math.floor(layer.length / 20));
      for (let index = 0; index < layer.length; index += stride) {
        const { state, sequence } = layer[index];
        const frozen = clone(state);
        Object.freeze(frozen.deck);
        Object.freeze(frozen.exile);
        Object.freeze(frozen);
        for (const command of commands) {
          const expected = step(state, command);
          for (let repetition = 0; repetition < 2; repetition++) {
            const action = checkStep(frozen, command, expected, [...sequence, command]);
            if (action.failure) return action.failure;
          }
        }
      }
    }
    return undefined;
  });

  group('Complete winning history', 'ordinary', () => replay(exploration.win), exploration.win);
  group('Complete losing history', 'ordinary', () => replay(exploration.loss), exploration.loss);

  for (const test of interactionCases) {
    const witness = exploration.witnesses.get(test.name);
    if (!witness) throw new Error(`Missing reachable interaction witness: ${test.name}`);
    group(test.name, 'interaction', () => replay(witness), witness);
  }

  return { groups, checks, win: exploration.win, loss: exploration.loss };
}

module.exports = { initial, step, commands, run };
