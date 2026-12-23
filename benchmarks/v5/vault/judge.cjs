'use strict';

const commands = ['one', 'two', 'three', 'four', 'flip', 'swap'];
const supply = [1, 1, 2, 1, 2, 2];
const clone = value => JSON.parse(JSON.stringify(value));
const initial = () => ({turn: 0, row: [0, 0, 0, 0], score: 0, status: 'live', side: 0, flips: 2, pocket: 0, combo: 0});

function legal(s, c) {
  if (s.status !== 'live') return false;
  const index = commands.indexOf(c);
  if (index >= 0 && index < 4) return s.row[index] === 0;
  if (c === 'flip') return s.flips > 0;
  if (c === 'swap') return s.pocket === 0 || s.row.includes(0);
  return false;
}

function settle(row, side, chained = false) {
  const oriented = side === 0 ? row.slice() : row.slice().reverse();
  const packed = oriented.filter(Boolean);
  const result = [];
  let points = 0;
  let merges = 0;
  for (let i = 0; i < packed.length; i++) {
    const tile = packed[i];
    if (tile === packed[i + 1]) {
      result.push(tile * 2);
      points += tile * 2;
      merges++;
      i++;
    } else result.push(tile);
  }
  if (chained) {
    for (let i = 0; i + 1 < result.length; i++) {
      if (result[i] === result[i + 1]) {
        const combined = result[i] * 2;
        result.splice(i, 2, combined);
        points += combined;
        merges++;
        i = Math.max(-1, i - 2);
      }
    }
  }
  while (result.length < 4) result.push(0);
  return {row: side === 0 ? result : result.reverse(), points, merges};
}

function finish(t) {
  t.status = 'live';
  if (t.score >= 25) t.status = 'won';
  else if (t.turn >= 10 || !commands.some(c => legal(t, c))) t.status = 'lost';
  return t;
}

function act(s, c, options = {}) {
  const t = clone(s);
  const tile = options.tile === undefined ? supply[s.turn % supply.length] : options.tile;
  const index = commands.indexOf(c);
  if (c === 'flip') {
    t.flips--;
    t.side = 1 - t.side;
  } else if (c === 'swap') {
    const old = options.useCurrentPocket ? tile : t.pocket;
    t.pocket = tile;
    if (old) {
      const slot = t.side === 0 ? t.row.indexOf(0) : t.row.lastIndexOf(0);
      if (slot >= 0) t.row[slot] = old;
    }
  } else t.row[index] = tile;
  return t;
}

function complete(s, t, outcome) {
  t.row = outcome.row;
  if (outcome.merges) {
    t.score += outcome.points + s.combo;
    t.combo = Math.min(3, s.combo + 1);
  } else t.combo = 0;
  if (outcome.merges === 2) t.flips = Math.min(2, t.flips + 1);
  t.turn++;
  return finish(t);
}

function step(s, c) {
  if (!legal(s, c)) return clone(s);
  const t = act(s, c);
  return complete(s, t, settle(t.row, t.side));
}

// A different traversal would choose equally valid physical empty slots.
// These fixed histories use only commands from the rules.
const win = ['one', 'two', 'two', 'flip', 'one', 'one', 'one', 'one', 'one'];
const loss = ['one', 'flip', 'one', 'one', 'one', 'flip', 'swap'];
const special = ['one', 'swap', 'two', 'flip', 'swap', 'one'];

const faults = [
  {
    name: 'supply-cycle-tail', kind: 'ordinary',
    apply(s, c, t) {
      if (c === 'flip' || s.turn % supply.length !== 5) return;
      const a = act(s, c, {tile: 1});
      Object.assign(t, complete(s, a, settle(a.row, a.side)));
    },
  },
  {
    name: 'score-input-tile', kind: 'ordinary',
    apply(s, c, t) {
      const a = act(s, c);
      const {points} = settle(a.row, a.side);
      t.score -= points / 2;
      finish(t);
    },
  },
  {
    name: 'chain-merge-in-scan', kind: 'ordinary',
    apply(s, c, t) {
      const a = act(s, c);
      Object.assign(t, complete(s, a, settle(a.row, a.side, true)));
    },
  },
  {
    name: 'turn-limit-nine', kind: 'ordinary',
    apply(s, c, t) {
      if (t.turn === 9 && t.status === 'live') t.status = 'lost';
    },
  },
  {
    name: 'reverse-scan-left-priority', kind: 'interaction',
    apply(s, c, t) {
      const a = act(s, c);
      if (a.side === 0) return;
      const outcome = settle(a.row, 0);
      const row = outcome.row.filter(Boolean);
      while (row.length < 4) row.unshift(0);
      Object.assign(t, complete(s, a, {...outcome, row}));
    },
  },
  {
    name: 'flip-skips-settlement', kind: 'interaction',
    apply(s, c, t) {
      if (c !== 'flip') return;
      const a = act(s, c);
      Object.assign(t, complete(s, a, {row: a.row, points: 0, merges: 0}));
    },
  },
  {
    name: 'empty-pocket-also-drops', kind: 'interaction',
    apply(s, c, t) {
      if (c !== 'swap' || s.pocket !== 0 || !s.row.includes(0)) return;
      const a = act(s, c, {useCurrentPocket: true});
      Object.assign(t, complete(s, a, settle(a.row, a.side)));
    },
  },
  {
    name: 'exchange-drops-incoming', kind: 'interaction',
    apply(s, c, t) {
      if (c !== 'swap' || s.pocket === 0) return;
      const a = act(s, c, {useCurrentPocket: true});
      Object.assign(t, complete(s, a, settle(a.row, a.side)));
    },
  },
  {
    name: 'hold-combo-on-special-miss', kind: 'interaction',
    apply(s, c, t) {
      if ((c === 'flip' || c === 'swap') && t.combo === 0) t.combo = s.combo;
    },
  },
  {
    name: 'full-row-always-loses', kind: 'interaction',
    apply(s, c, t) {
      if (t.status === 'live' && !t.row.includes(0)) t.status = 'lost';
    },
  },
  {
    name: 'special-action-free-turn', kind: 'interaction',
    apply(s, c, t) {
      if (c !== 'swap' && c !== 'flip') return;
      t.turn--;
      finish(t);
    },
  },
  {
    name: 'final-turn-loss-precedes-win', kind: 'interaction',
    apply(s, c, t) {
      if (t.turn === 10 && t.status === 'won') t.status = 'lost';
    },
  },
  {
    name: 'combo-cap-omitted', kind: 'deep',
    apply(s, c, t) {
      if (s.combo === 3 && t.combo === 3) t.combo = s.combo + 1;
    },
  },
  {
    name: 'combo-bonus-per-pair', kind: 'deep',
    apply(s, c, t) {
      const a = act(s, c);
      if (settle(a.row, a.side).merges !== 2) return;
      t.score += s.combo;
      finish(t);
    },
  },
  {
    name: 'double-merge-no-flip-restored', kind: 'deep',
    apply(s, c, t) {
      const a = act(s, c);
      if (settle(a.row, a.side).merges !== 2) return;
      t.flips = a.flips;
      finish(t);
    },
  },
  {
    name: 'restored-flip-count-uncapped', kind: 'deep',
    apply(s, c, t) {
      const a = act(s, c);
      if (settle(a.row, a.side).merges !== 2) return;
      t.flips = a.flips + 1;
      finish(t);
    },
  },
];

module.exports = {initial, step, commands, win, loss, special, faults};

function enumerate() {
  const seen = new Map([[JSON.stringify(initial()), []]]);
  const queue = [initial()];
  const edges = [];
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i];
    for (const c of commands) {
      if (!legal(s, c)) continue;
      const t = step(s, c);
      const history = [...seen.get(JSON.stringify(s)), c];
      edges.push({s, c, t, history});
      const key = JSON.stringify(t);
      if (seen.has(key)) continue;
      seen.set(key, history);
      queue.push(t);
    }
  }
  return {queue, edges};
}

function replay(history, assert) {
  let s = initial();
  for (const c of history) {
    assert.ok(legal(s, c), `illegal ${c} at ${JSON.stringify(s)}`);
    const previous = clone(s);
    const t = step(s, c);
    assert.deepEqual(s, previous);
    assert.equal(t.turn, s.turn + 1);
    s = t;
  }
  return s;
}

function selfTest() {
  const assert = require('node:assert/strict');
  assert.equal(replay(win, assert).status, 'won');
  assert.equal(replay(loss, assert).status, 'lost');
  assert.ok(special.includes('flip') && special.includes('swap'));
  replay(special, assert);
  assert.equal(faults.length, 16);
  assert.equal(new Set(faults.map(f => f.name)).size, 16);
  for (const [kind, count] of [['ordinary', 4], ['interaction', 8], ['deep', 4]]) {
    assert.equal(faults.filter(f => f.kind === kind).length, count);
  }

  const {queue, edges} = enumerate();
  for (const s of queue) {
    for (const c of [...commands, 'unknown']) {
      const copy = clone(s);
      const t = step(s, c);
      assert.deepEqual(s, copy);
      if (!legal(s, c)) assert.deepEqual(t, copy);
    }
  }
  const signatures = new Set();
  for (const f of faults) {
    const changed = [];
    for (const [index, edge] of edges.entries()) {
      const {s, c, t} = edge;
      const before = clone(s);
      const expected = clone(t);
      const mutant = clone(t);
      f.apply(s, c, mutant);
      assert.deepEqual(s, before);
      assert.deepEqual(t, expected);
      if (JSON.stringify(mutant) !== JSON.stringify(t)) {
        changed.push([index, mutant]);
      }
    }
    assert.ok(changed.length, `no witness for ${f.name}`);
    const signature = JSON.stringify(changed);
    assert.ok(!signatures.has(signature), `duplicate fault ${f.name}`);
    signatures.add(signature);
    const first = edges[changed[0][0]];
    assert.deepEqual(replay(first.history, assert), first.t);
    console.log(`${f.kind} ${f.name}: ${changed.length} edges; ${first.history.join(' ')}`);
  }
  console.log(`PASS ${queue.length} reachable states, ${edges.length} advancing edges, ${signatures.size} distinct faults`);
}

if (require.main === module) selfTest();
