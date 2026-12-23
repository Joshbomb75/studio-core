'use strict';

const commands = ['west', 'center', 'east', 'rain', 'graft', 'compost'];

function initial() {
  return {
    turn: 0,
    beds: [1, 0, 2],
    water: 4,
    fruit: 0,
    status: 'live',
    mulch: 1,
    shield: [0, 0, 0],
    chain: 0,
  };
}

function copy(s) {
  return { ...s, beds: s.beds.slice(), shield: s.shield.slice() };
}

function rotateRight(values) {
  return [values[2], values[0], values[1]];
}

function rotateLeft(values) {
  return [values[1], values[2], values[0]];
}

function legal(s, c) {
  if (s.status !== 'live') return false;
  switch (c) {
    case 'west':
    case 'center':
    case 'east':
      return s.water >= 1;
    case 'rain':
      return true;
    case 'graft':
      return s.mulch >= 1;
    case 'compost':
      return s.water >= 2 && s.beds.some(growth => growth > 0);
    default:
      return false;
  }
}

function action(s, c, fault) {
  switch (c) {
    case 'rain':
      s.water = Math.min(fault === 'rainCapFour' ? 4 : 5, s.water + 2);
      break;
    case 'graft': {
      s.mulch--;
      const rotate = fault === 'graftLeft' ? rotateLeft : rotateRight;
      s.beds = rotate(s.beds);
      if (fault !== 'graftShieldStale') s.shield = rotate(s.shield);
      s.beds[1] = Math.min(3, s.beds[1] + 1);
      break;
    }
    case 'compost':
      s.water -= 2;
      for (let i = 0; i < 3; i++) {
        if (s.beds[i] > 0 || fault === 'compostEmptyShields') {
          s.shield[i] = fault === 'compostShieldOne' ? 1 : 2;
        }
      }
      break;
    default: {
      const bed = commands.indexOf(c);
      s.water--;
      s.beds[bed] = Math.min(3, s.beds[bed] + (fault === 'waterAddsOne' ? 1 : 2));
    }
  }
}

function readyBeds(beds) {
  return [0, 1, 2].filter(i => beds[i] === 3);
}

function harvestRound(s, ripe, fault) {
  function spread() {
    for (const i of ripe) {
      const right = (i + 1) % 3;
      s.beds[right] = Math.min(3, s.beds[right] + 1);
    }
  }
  if (fault === 'spreadBeforeReset') spread();
  for (const i of ripe) {
    s.beds[i] = 0;
    if (fault === 'harvestClearsShields') s.shield[i] = 0;
  }
  if (fault !== 'spreadBeforeReset') spread();
}

function shortenShields(s) {
  s.shield = s.shield.map(value => Math.max(0, value - 1));
}

function transition(state, command, fault) {
  const s = copy(state);
  if (!legal(s, command)) return s;

  action(s, command, fault);
  s.turn++;
  if (s.turn % 2 === 0) {
    s.beds = s.beds.map(growth => growth === 0 ? 0 : Math.min(3, growth + 1));
  }

  let ripe = readyBeds(s.beds);
  let count = ripe.length;
  harvestRound(s, ripe, fault);
  if (fault === 'harvestCascade') {
    ripe = readyBeds(s.beds);
    while (ripe.length) {
      count += ripe.length;
      harvestRound(s, ripe, fault);
      ripe = readyBeds(s.beds);
    }
  }
  if (count) {
    const bonus = fault === 'chainBonusPerBed' ? s.chain * count : s.chain;
    s.fruit += count * 2 + bonus;
    s.chain = Math.min(fault === 'chainCapFour' ? 4 : 3, s.chain + 1);
    if (fault === 'mulchBeforeGraftSpend' && command === 'graft') {
      s.mulch = Math.min(3, state.mulch + count) - 1;
    } else {
      s.mulch = Math.min(3, s.mulch + count);
    }
  } else if (fault !== 'chainPersists') {
    s.chain = 0;
  }

  if (fault === 'decayBeforeFrost') shortenShields(s);
  if (s.turn % 3 === 0) {
    s.beds = s.beds.map((growth, i) => {
      const protectedBed = s.shield[i] > 0 && fault !== 'frostIgnoresShields';
      return protectedBed ? growth : Math.max(0, growth - 1);
    });
  }
  if (fault !== 'decayBeforeFrost') shortenShields(s);

  if (fault === 'deadlineFirst' && s.turn === 9) s.status = 'lost';
  else if (s.fruit >= 19) s.status = 'won';
  else if (s.turn === 9) s.status = 'lost';
  return s;
}

function step(s, c) {
  return transition(s, c);
}

const faultDefinitions = [
  ['waterAddsOne', 'ordinary'],
  ['rainCapFour', 'ordinary'],
  ['graftLeft', 'ordinary'],
  ['compostShieldOne', 'ordinary'],
  ['graftShieldStale', 'interaction'],
  ['compostEmptyShields', 'interaction'],
  ['harvestClearsShields', 'interaction'],
  ['frostIgnoresShields', 'interaction'],
  ['decayBeforeFrost', 'interaction'],
  ['spreadBeforeReset', 'interaction'],
  ['chainBonusPerBed', 'interaction'],
  ['chainPersists', 'interaction'],
  ['chainCapFour', 'deep'],
  ['mulchBeforeGraftSpend', 'deep'],
  ['harvestCascade', 'deep'],
  ['deadlineFirst', 'deep'],
];

const faults = faultDefinitions.map(([name, kind]) => ({
  name,
  kind,
  apply(s, c, t) {
    Object.assign(t, transition(s, c, name));
    return t;
  },
}));

const win = ['west', 'west', 'east', 'rain', 'west'];
const loss = ['west', 'west', 'west', 'west', 'rain', 'rain', 'rain', 'rain', 'west'];
const special = ['graft', 'compost', 'graft'];

module.exports = { initial, step, commands, win, loss, special, faults };

// Exhaustive reachable-state validation of the frozen model and mutants.
if (require.main === module) {
  const assert = require('node:assert/strict');
  const crypto = require('node:crypto');
  const key = s => JSON.stringify(s);
  const seen = new Set([key(initial())]);
  const queue = [{ state: initial(), history: [] }];
  const first = new Map();
  const witnesses = new Map();
  const signatures = faults.map(() => crypto.createHash('sha256'));
  let transitions = 0;

  for (let i = 0; i < queue.length; i++) {
    const { state, history } = queue[i];
    if (!first.has(state.status)) first.set(state.status, history);
    for (const command of [...commands, 'invalid']) {
      const before = key(state);
      const next = step(state, command);
      const nextKey = key(next);
      assert.equal(key(state), before);
      if (!legal(state, command)) {
        assert.deepEqual(next, state);
        continue;
      }
      transitions++;
      assert.equal(next.turn, state.turn + 1);
      const extended = history.concat(command);
      for (let n = 0; n < faults.length; n++) {
        const fault = faults[n];
        const changed = copy(next);
        fault.apply(state, command, changed);
        assert.equal(key(state), before);
        assert.equal(key(next), nextKey);
        const changedKey = key(changed);
        if (changedKey !== nextKey) {
          signatures[n].update(JSON.stringify([before, command, changedKey]));
          if (!witnesses.has(fault.name)) witnesses.set(fault.name, extended);
        }
      }
      if (!seen.has(nextKey)) {
        seen.add(nextKey);
        queue.push({ state: next, history: extended });
      }
    }
  }

  for (const [status, history] of first) console.log(status, JSON.stringify(history));
  for (const fault of faults) {
    console.log(fault.kind, fault.name, JSON.stringify(witnesses.get(fault.name)));
  }
  assert.equal(witnesses.size, faults.length, 'Every fault must be reachable');
  assert.equal(new Set(signatures.map(hash => hash.digest('hex'))).size, faults.length);
  for (const [history, status] of [[win, 'won'], [loss, 'lost'], [special, 'live']]) {
    let state = initial();
    for (const command of history) {
      assert(legal(state, command), JSON.stringify(history));
      state = step(state, command);
    }
    assert.equal(state.status, status);
  }
  assert(special.includes('graft') && special.includes('compost'));
  console.log(seen.size, 'reachable states,', transitions, 'advancing transitions');
}
