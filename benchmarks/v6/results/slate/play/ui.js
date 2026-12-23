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
  const emptySlot = (selectedMode = 'spring') => ({ mode: selectedMode, route: '', cursor: 0 });
  let active = 'a';
  let slots = { a: emptySlot(), b: emptySlot() };
  // Base is the last reconciled durable record, even when its bytes are
  // malformed. A null base means the storage read has never succeeded.
  let base = null;
  // Until v2 is stored, the legacy voyage remains the durable basis for A.
  // Null means legacy precedence has not yet been resolved successfully.
  let migrationSlot = null;
  let pending = null;
  let conflict = false;
  let readAvailable = false;

  function replay(selectedMode, route) {
    let result = start(selectedMode);
    for (const action of route) {
      const next = step(result, action);
      if (next === result) return null;
      result = next;
    }
    return result;
  }

  function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function validMode(value) {
    return typeof value === 'string' && Object.hasOwn(tides, value);
  }

  function validVisitor(value) {
    return value === 'a' || value === 'b';
  }

  function parse(raw) {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function validateSlot(slot) {
    if (!isRecord(slot) || !validMode(slot.mode) || typeof slot.route !== 'string' ||
        slot.route.length > limit || /[^NSEW.]/.test(slot.route) ||
        !Number.isInteger(slot.cursor) || slot.cursor < 0 || slot.cursor > slot.route.length ||
        !replay(slot.mode, slot.route)) return null;
    return { mode: slot.mode, route: slot.route, cursor: slot.cursor };
  }

  function inspect(raw) {
    const saved = parse(raw);
    const unsupported = isRecord(saved) && typeof saved.version === 'number' && saved.version !== 2;
    const envelope = isRecord(saved) && saved.version === 2 && Number.isSafeInteger(saved.rev) &&
      saved.rev >= 1 && validVisitor(saved.active) && isRecord(saved.slots) ? saved : null;
    const validated = envelope ? { a: validateSlot(envelope.slots.a), b: validateSlot(envelope.slots.b) } : null;
    return { raw, unsupported, envelope, slots: validated, intact: !!(validated?.a && validated?.b) };
  }

  function importLegacy(key, arrayActions) {
    const saved = parse(globalThis.localStorage.getItem(key));
    if (!isRecord(saved) || saved.version !== 1) return null;
    let route = saved.actions;
    if (arrayActions) {
      if (!Array.isArray(route) || route.length > limit ||
          !route.every(action => typeof action === 'string' && action.length === 1)) return null;
      route = route.join('');
    }
    if (typeof route !== 'string') return null;
    return validateSlot({ mode: saved.mode, route, cursor: route.length });
  }

  function readLegacy() {
    return importLegacy('mudlight-run.attempt.v1', false) ||
      importLegacy('mudlight-run-voyage', true) || emptySlot();
  }

  function sameSlot(a, b) {
    return !!(a && b && a.mode === b.mode && a.route === b.route && a.cursor === b.cursor);
  }

  function matchesBase() {
    return !!base?.intact && active === base.envelope.active &&
      sameSlot(slots.a, base.slots.a) && sameSlot(slots.b, base.slots.b);
  }

  function showNotice() {
    useLatest.hidden = !conflict;
    saveNotice.hidden = !conflict && readAvailable && pending === null && matchesBase();
    saveNotice.textContent = conflict
      ? 'Save conflict. Your changes are kept on this screen. Use the latest save to discard them and reconnect.'
      : 'Voyage changes are unsaved. They may be lost on reload.';
  }

  function readRecord() {
    const record = inspect(globalThis.localStorage.getItem(saveKey));
    readAvailable = true;
    return record;
  }

  function restore() {
    try {
      base = readRecord();
      if (base.unsupported) conflict = true;
      if (base.raw === null) {
        migrationSlot = readLegacy();
        slots.a = migrationSlot;
        writeRecord();
      } else if (base.envelope) {
        active = base.envelope.active;
        slots = { a: base.slots.a || emptySlot(), b: base.slots.b || emptySlot() };
      }
    } catch {
      readAvailable = false;
    }
    showNotice();
  }

  function holdConflict() {
    conflict = true;
    return false;
  }

  function reconcileMigration(remote, target) {
    let legacy;
    try {
      legacy = readLegacy();
    } catch {
      readAvailable = false;
      return false;
    }

    const previous = migrationSlot || emptySlot();
    if (!sameSlot(previous, legacy)) {
      // An unresolved or changed legacy voyage can be loaded only if A has
      // no edits and the present action does not depend on A's old state.
      if (target === 'a' || !sameSlot(slots.a, previous)) return holdConflict();
      slots.a = legacy;
    }
    migrationSlot = legacy;
    base = remote;
    return true;
  }

  // Compare all locally dirty slots, plus the slot about to receive an edit,
  // before refreshing anything. The selection on this screen is independent.
  function reconcile(target) {
    if (conflict) return false;
    let remote;
    try {
      remote = readRecord();
    } catch {
      readAvailable = false;
      return false;
    }

    if (pending && remote.raw === pending) base = remote;
    pending = null;
    if (remote.unsupported) return holdConflict();
    if (remote.raw === null && (!base || base.raw === null)) return reconcileMigration(remote, target);
    if (base && remote.raw === base.raw) return true;
    // Another screen may complete migration while this screen's initial
    // save is failing. Only resolved legacy data provides a slot baseline.
    let previousSlots = base?.slots;
    if (base?.raw === null && migrationSlot) {
      previousSlots = { a: migrationSlot, b: emptySlot() };
    }
    if (!previousSlots || !remote.intact || remote.envelope.rev < (base.envelope?.rev || 0)) {
      return holdConflict();
    }

    const protectedSlots = ['a', 'b'].filter(id => id === target || !sameSlot(slots[id], previousSlots[id]));
    if (protectedSlots.some(id => !sameSlot(previousSlots[id], remote.slots[id]))) {
      return holdConflict();
    }
    for (const id of ['a', 'b']) {
      if (!protectedSlots.includes(id)) slots[id] = remote.slots[id];
    }
    base = remote;
    return true;
  }

  function writeRecord() {
    const rev = (base?.envelope?.rev || 0) + 1;
    if (matchesBase() || !Number.isSafeInteger(rev)) return;
    // Preserve optional fields in the latest valid envelope and intact slots.
    // Invalid slots receive only the freshly repaired gameplay data.
    const saved = base?.envelope;
    const storedSlots = { ...saved?.slots };
    for (const id of ['a', 'b']) {
      const originalSlot = base?.slots?.[id] ? saved.slots[id] : {};
      storedSlots[id] = { ...originalSlot, ...slots[id] };
    }
    const raw = JSON.stringify({ ...saved, version: 2, rev, active, slots: storedSlots });
    pending = raw;
    try {
      globalThis.localStorage.setItem(saveKey, raw);
      const confirmed = readRecord();
      if (confirmed.raw === raw) base = confirmed;
      pending = null;
    } catch {
      // An unconfirmed write may have succeeded; reconcile its exact bytes
      // on the next operation before allocating another revision.
    }
  }

  function recoverLatest() {
    if (!conflict) return;
    try {
      const latest = readRecord();
      if (latest.intact) {
        base = latest;
        active = latest.envelope.active;
        slots = { ...latest.slots };
        pending = null;
        conflict = false;
        render();
      }
    } catch {
      readAvailable = false;
    }
    showNotice();
  }

  function selectedSlot() {
    return slots[active];
  }

  function render() {
    const slot = selectedSlot();
    const state = replay(slot.mode, slot.route.slice(0, slot.cursor));
    visitor.value = active;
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

  function changed(nextSlot, nextVisitor = active) {
    const target = nextSlot ? active : null;
    const writable = reconcile(target);
    if (target) slots[target] = nextSlot;
    active = nextVisitor;
    if (writable) writeRecord();
    render();
    showNotice();
  }

  function act(action) {
    const slot = selectedSlot();
    const prefix = slot.route.slice(0, slot.cursor);
    const state = replay(slot.mode, prefix);
    if (step(state, action) === state) return;
    changed({ ...slot, route: prefix + action, cursor: slot.cursor + 1 });
  }

  function undo() {
    const slot = selectedSlot();
    if (slot.cursor === 0) return;
    changed({ ...slot, cursor: slot.cursor - 1 });
  }

  function redo() {
    const slot = selectedSlot();
    if (slot.cursor === slot.route.length) return;
    changed({ ...slot, cursor: slot.cursor + 1 });
  }

  function restart() {
    const slot = selectedSlot();
    if (slot.route.length === 0) return;
    changed(emptySlot(slot.mode));
  }

  controls.forEach(button => button.addEventListener('click', () => act(button.dataset.action)));
  mode.addEventListener('change', () => {
    if (!validMode(mode.value)) {
      mode.value = selectedSlot().mode;
      return;
    }
    if (mode.value === selectedSlot().mode) return;
    changed(emptySlot(mode.value));
  });
  visitor.addEventListener('change', () => {
    if (!validVisitor(visitor.value)) {
      visitor.value = active;
      return;
    }
    if (visitor.value === active) return;
    changed(null, visitor.value);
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
