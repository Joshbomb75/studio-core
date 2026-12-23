(function () {
  'use strict';

  const { chart, tides, limit, start, step } = globalThis.Mudlight;
  const find = id => document.getElementById(id);
  const board = find('board');
  const mode = find('mode');
  const visitor = find('visitor');
  const undoButton = find('undo');
  const redoButton = find('redo');
  const saveNotice = find('save-notice');
  const useLatest = find('use-latest');
  const controls = [...document.querySelectorAll('[data-action]')];
  const keys = { ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E', ' ': '.' };
  const tiles = { '#': ['land', 'Land'], S: ['launch', 'Launch'], '.': ['water', 'Deep water'], '~': ['shoal', 'Shoal'], '!': ['narrows', 'Tidal narrows'], L: ['light', 'Fog lamp'], H: ['harbour', 'Harbour'] };
  const saveKey = 'mudlight.v2';
  const visitors = ['a', 'b'];
  const emptySlot = () => ({ mode: 'spring', route: '', cursor: 0 });
  let voyage = { active: 'a', slots: { a: emptySlot(), b: emptySlot() } };
  let state = start();
  let base = null;
  let pendingWrite = null;
  let conflict = false;

  const selected = () => voyage.slots[voyage.active];
  const validMode = value => typeof value === 'string' && Object.hasOwn(tides, value);
  const validVisitor = value => value === 'a' || value === 'b';
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const sameSlot = (a, b) => a.mode === b.mode && a.route === b.route && a.cursor === b.cursor;
  const sameVoyage = (a, b) => a.active === b.active && visitors.every(id => sameSlot(a.slots[id], b.slots[id]));
  const copyVoyage = value => ({ active: value.active, slots: { a: { ...value.slots.a }, b: { ...value.slots.b } } });

  function replay(selectedMode, route) {
    let result = start(selectedMode);
    for (const action of route) {
      const next = step(result, action);
      if (next === result) return null;
      result = next;
    }
    return result;
  }

  function parse(raw) {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function validRoute(selectedMode, route) {
    return validMode(selectedMode) && typeof route === 'string' && route.length <= limit && replay(selectedMode, route) !== null;
  }

  function readSlot(slot) {
    if (!isObject(slot) || !validRoute(slot.mode, slot.route) ||
        !Number.isInteger(slot.cursor) || slot.cursor < 0 || slot.cursor > slot.route.length) return null;
    return { mode: slot.mode, route: slot.route, cursor: slot.cursor };
  }

  function snapshot(raw) {
    if (raw === null) return { kind: 'absent', raw };
    const record = parse(raw);
    if (isObject(record) && typeof record.version === 'number' && record.version !== 2) {
      return { kind: 'unsupported', raw };
    }
    if (!isObject(record) || record.version !== 2 || !Number.isSafeInteger(record.rev) || record.rev < 1 ||
        !validVisitor(record.active) || !isObject(record.slots)) return { kind: 'invalid', raw };

    const a = readSlot(record.slots.a);
    const b = readSlot(record.slots.b);
    return {
      kind: 'record', raw,
      rev: record.rev,
      complete: a !== null && b !== null,
      valid: { a: a !== null, b: b !== null },
      sourceSlots: record.slots,
      voyage: { active: record.active, slots: { a: a || emptySlot(), b: b || emptySlot() } }
    };
  }

  function readCurrent() {
    return snapshot(globalThis.localStorage.getItem(saveKey));
  }

  function notice(unsaved) {
    saveNotice.hidden = !unsaved && !conflict;
    saveNotice.textContent = conflict
      ? 'Save conflict. Local edits are kept on this screen. Use latest save to discard them and load the saved voyages.'
      : 'Unsaved changes. Your place may be lost on reload.';
    useLatest.hidden = !conflict;
  }

  function readLegacy(storage, key, arrayFormat) {
    let record;
    try {
      record = parse(storage.getItem(key));
    } catch {
      return null;
    }
    if (!isObject(record) || record.version !== 1) return null;
    let route = record.actions;
    if (arrayFormat) {
      if (!Array.isArray(route) || route.length > limit ||
          !route.every(action => typeof action === 'string' && action.length === 1)) return null;
      route = route.join('');
    }
    if (!validRoute(record.mode, route)) return null;
    return { mode: record.mode, route, cursor: route.length };
  }

  function restore() {
    try {
      const storage = globalThis.localStorage;
      base = readCurrent();
      if (base.kind === 'absent') {
        voyage.slots.a = readLegacy(storage, 'mudlight-run.attempt.v1', false) ||
          readLegacy(storage, 'mudlight-run-voyage', true) || emptySlot();
        save(base);
        return;
      }
      if (base.kind === 'record') voyage = copyVoyage(base.voyage);
      conflict = base.kind === 'unsupported';
      notice(!base.complete);
    } catch {
      notice(true);
    }
  }

  function holdConflict() {
    conflict = true;
    notice(true);
    return null;
  }

  function sameDamagedSlot(previous, latest, id) {
    if (previous.raw === latest.raw) return true;
    try {
      return JSON.stringify(previous.sourceSlots[id]) === JSON.stringify(latest.sourceSlots[id]);
    } catch {
      // A deeply malformed slot may not be serializable. Protect it if uncertain.
      return false;
    }
  }

  // Read before touching the intended visitor. Inspect the entire dirty set before
  // adopting any clean remote slots, so a conflict cannot cause a partial save.
  function reconcile(target) {
    if (conflict) return null;
    let latest;
    try {
      latest = readCurrent();
    } catch {
      return null;
    }

    // A write with unavailable confirmation may already be durable. Exact bytes
    // are evidence of that outcome; any other record still requires reconciliation.
    if (pendingWrite !== null && latest.raw === pendingWrite) base = latest;
    pendingWrite = null;

    if (latest.kind === 'unsupported' || (!base && latest.kind !== 'absent')) return holdConflict();
    if (!base) base = latest;
    if (latest.kind !== 'record' || base.kind === 'invalid') {
      if (latest.raw !== base.raw) return holdConflict();
      return latest;
    }

    const cleanUpdates = [];
    for (const id of visitors) {
      const previous = base.kind === 'record' ? base.voyage.slots[id] : emptySlot();
      const wasValid = base.kind === 'absent' || base.valid[id];
      // Initial damage can be repaired as before, but new damage must be protected.
      if (!latest.valid[id]) {
        if (wasValid || !sameDamagedSlot(base, latest, id)) {
          return holdConflict();
        }
        continue;
      }
      const remote = latest.voyage.slots[id];
      if (wasValid && sameSlot(previous, remote)) continue;
      if (id === target || !sameSlot(previous, voyage.slots[id])) return holdConflict();
      cleanUpdates.push(id);
    }
    cleanUpdates.forEach(id => { voyage.slots[id] = { ...latest.voyage.slots[id] }; });
    base = latest;
    return latest;
  }

  function save(latest) {
    notice(true);
    if (latest.complete && sameVoyage(latest.voyage, voyage)) {
      notice(false);
      return;
    }
    const rev = (latest.rev ?? 0) + 1;
    if (!Number.isSafeInteger(rev)) return;
    const raw = JSON.stringify({ version: 2, rev, ...voyage });
    pendingWrite = raw;
    try {
      try {
        globalThis.localStorage.setItem(saveKey, raw);
      } catch {
        // Confirm the actual value even if the write reported an error.
      }
      const confirmed = readCurrent();
      pendingWrite = null;
      if (confirmed.raw === raw) {
        base = confirmed;
        notice(false);
      }
    } catch {
      // Keep the current in-memory voyage and retry on the next change.
    }
  }

  function recoverLatest() {
    if (!conflict) return;
    let latest;
    try {
      latest = readCurrent();
    } catch {
      return;
    }
    if (!latest.complete) return;
    voyage = copyVoyage(latest.voyage);
    base = latest;
    pendingWrite = null;
    conflict = false;
    render();
    notice(false);
  }

  function render() {
    const slot = selected();
    state = replay(slot.mode, slot.route.slice(0, slot.cursor));
    visitor.value = voyage.active;
    mode.value = state.mode;
    const cells = [];
    chart.forEach((row, y) => [...row].forEach((symbol, x) => {
      const [kind, name] = tiles[symbol];
      const cell = document.createElement('div');
      const occupied = x === state.x && y === state.y;
      const collected = symbol === 'L' && state.lamp;
      cell.className = `cell ${kind}${occupied ? ' boat' : ''}${collected ? ' collected' : ''}`;
      cell.title = `${name}${collected ? ' (collected)' : ''}${occupied ? ' — your boat' : ''}`;
      cell.setAttribute('aria-label', cell.title);
      cell.textContent = symbol === '.' ? '·' : symbol;
      cells.push(cell);
    }));
    board.replaceChildren(...cells);
    find('turn').textContent = `${state.turn} / ${limit}`;
    find('lamp').textContent = state.lamp ? 'Aboard' : 'Ashore';
    find('lamp').dataset.aboard = String(state.lamp);
    find('status').textContent = state.status === 'playing' ? 'Playing' : state.status === 'won' ? 'Won' : 'Lost';
    find('status').dataset.outcome = state.status;
    find('message').textContent = state.message;
    const cycle = tides[state.mode];
    find('tide').replaceChildren(...cycle.map((level, i) => {
      const phase = document.createElement('span');
      phase.className = `phase${i === state.turn % 4 ? ' current' : ''}`;
      if (i === state.turn % 4) phase.setAttribute('aria-current', 'step');
      phase.textContent = level;
      return phase;
    }));
    find('tide-note').textContent = `Water level ${state.level} now · ${cycle[(state.turn + 1) % 4]} next`;
    controls.forEach(button => { button.disabled = state.status !== 'playing'; });
    undoButton.disabled = slot.cursor === 0;
    redoButton.disabled = slot.cursor === slot.route.length;
  }

  function commit(target, mutate) {
    const latest = reconcile(target);
    mutate();
    render();
    if (latest) save(latest);
    else notice(true);
  }

  function act(action) {
    if (step(state, action) === state) return;
    commit(voyage.active, () => {
      const slot = selected();
      slot.route = slot.route.slice(0, slot.cursor) + action;
      slot.cursor++;
    });
  }

  function undo() {
    const slot = selected();
    if (slot.cursor === 0) return;
    commit(voyage.active, () => { selected().cursor--; });
  }

  function redo() {
    const slot = selected();
    if (slot.cursor === slot.route.length) return;
    commit(voyage.active, () => { selected().cursor++; });
  }

  function restart() {
    const slot = selected();
    if (slot.route.length === 0) return;
    commit(voyage.active, () => { voyage.slots[voyage.active] = { mode: slot.mode, route: '', cursor: 0 }; });
  }

  controls.forEach(button => button.addEventListener('click', () => act(button.dataset.action)));
  visitor.addEventListener('change', () => {
    const value = visitor.value;
    if (!validVisitor(value) || value === voyage.active) return;
    commit(null, () => { voyage.active = value; });
  });
  mode.addEventListener('change', () => {
    const value = mode.value;
    if (!validMode(value) || value === selected().mode) return;
    commit(voyage.active, () => { voyage.slots[voyage.active] = { mode: value, route: '', cursor: 0 }; });
  });
  find('restart').addEventListener('click', restart);
  undoButton.addEventListener('click', undo);
  redoButton.addEventListener('click', redo);
  useLatest.addEventListener('click', recoverLatest);
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.target.closest?.('select') || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest?.('button') && (event.key === ' ' || event.key === 'Enter')) {
      if (event.repeat) event.preventDefault();
      return;
    }
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    if (!event.repeat) act(keys[event.key]);
  });
  restore();
  render();
})();
