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
  const visitors = ['a', 'b'];
  let base = null;
  let pending = null;
  let conflict = false;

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

  function validateEnvelope(saved) {
    if (!isRecord(saved) || saved.version !== 2 || !Number.isSafeInteger(saved.rev) ||
        saved.rev < 1 || !validVisitor(saved.active) || !isRecord(saved.slots)) return null;
    return saved;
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

  function describe(raw) {
    const value = parse(raw);
    const unsupported = isRecord(value) && typeof value.version === 'number' && value.version !== 2;
    const saved = validateEnvelope(value);
    const a = saved && validateSlot(saved.slots.a);
    const b = saved && validateSlot(saved.slots.b);
    return { raw, unsupported, rev: saved?.rev ?? 0, active: saved?.active ?? 'a',
      slots: { a, b }, complete: Boolean(a && b) };
  }

  function sameSlot(a, b) {
    return a === b || Boolean(a && b && a.mode === b.mode && a.route === b.route && a.cursor === b.cursor);
  }

  function matchesBase() {
    return base?.complete && active === base.active &&
      visitors.every(id => sameSlot(slots[id], base.slots[id]));
  }

  function notice() {
    saveNotice.hidden = !conflict && !pending && Boolean(matchesBase());
    saveNotice.textContent = conflict
      ? 'Save conflict. Your local voyages are kept on this screen. Use latest save to discard local changes and load the saved voyages.'
      : 'Voyage changes are unsaved. They may be lost on reload.';
    saveNotice.dataset.conflict = String(conflict);
    useLatest.hidden = !conflict;
    useLatest.disabled = !conflict;
  }

  function adopt(record) {
    base = record;
    active = record.active;
    slots = { a: record.slots.a || emptySlot(), b: record.slots.b || emptySlot() };
    pending = null;
  }

  function restore() {
    try {
      const record = describe(globalThis.localStorage.getItem(saveKey));
      adopt(record);
      conflict = record.unsupported;
      if (record.raw === null) {
        slots.a = importLegacy('mudlight-run.attempt.v1', false) ||
          importLegacy('mudlight-run-voyage', true) || emptySlot();
        persist();
      }
    } catch {
      // The screen remains playable with an unknown or unavailable durable base.
    }
    notice();
  }

  // Called before applying a meaningful operation. Existing dirty slots and the
  // visitor targeted by the operation must all still match their durable bases.
  function reconcile(raw, touched) {
    const latest = describe(raw);
    if (pending?.raw === raw) base = latest;
    pending = null;
    if (!base && raw === null) base = latest;
    if (!base || latest.unsupported) return false;
    if (raw === base.raw) return true;
    if (!latest.complete || !base.rev || latest.rev < base.rev) return false;

    const protectedSlots = visitors.filter(id => id === touched || !sameSlot(slots[id], base.slots[id]));
    if (protectedSlots.some(id => !sameSlot(base.slots[id], latest.slots[id]))) return false;
    for (const id of visitors) {
      if (!protectedSlots.includes(id)) slots[id] = latest.slots[id];
    }
    base = latest;
    return true;
  }

  function persist() {
    if (matchesBase() || !Number.isSafeInteger(base.rev + 1)) return;
    const rev = base.rev + 1;
    const raw = JSON.stringify({ version: 2, rev, active, slots });
    pending = { raw };
    try {
      globalThis.localStorage.setItem(saveKey, raw);
      const observed = globalThis.localStorage.getItem(saveKey);
      if (observed === raw) base = describe(raw);
      else if (observed !== base.raw) conflict = true;
      pending = null;
    } catch {
      // A write can fail or succeed without confirmation. Reconcile its exact
      // bytes on the next meaningful operation before advancing the revision.
    }
  }

  function change(nextActive, nextSlot = null) {
    const touched = nextSlot ? active : null;
    let ready = false;
    if (!conflict) {
      try {
        ready = reconcile(globalThis.localStorage.getItem(saveKey), touched);
        if (!ready) conflict = true;
      } catch {
        // Failed reads never permit a write. Preserve this operation in memory.
      }
    }
    if (nextSlot) slots[touched] = nextSlot;
    active = nextActive;
    if (ready) persist();
    render();
    notice();
  }

  function recoverLatest() {
    if (!conflict) return;
    try {
      const latest = describe(globalThis.localStorage.getItem(saveKey));
      if (latest.complete) {
        adopt(latest);
        conflict = false;
        render();
      }
    } catch {
      // Retain both local voyages and the latched conflict until recovery succeeds.
    }
    notice();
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

  function act(action) {
    const slot = selectedSlot();
    const prefix = slot.route.slice(0, slot.cursor);
    const state = replay(slot.mode, prefix);
    if (step(state, action) === state) return;
    change(active, { ...slot, route: prefix + action, cursor: slot.cursor + 1 });
  }

  function undo() {
    const slot = selectedSlot();
    if (slot.cursor === 0) return;
    change(active, { ...slot, cursor: slot.cursor - 1 });
  }

  function redo() {
    const slot = selectedSlot();
    if (slot.cursor === slot.route.length) return;
    change(active, { ...slot, cursor: slot.cursor + 1 });
  }

  function restart() {
    const slot = selectedSlot();
    if (slot.route.length === 0) return;
    change(active, emptySlot(slot.mode));
  }

  controls.forEach(button => button.addEventListener('click', () => act(button.dataset.action)));
  mode.addEventListener('change', () => {
    if (!validMode(mode.value)) {
      mode.value = selectedSlot().mode;
      return;
    }
    if (mode.value === selectedSlot().mode) return;
    change(active, emptySlot(mode.value));
  });
  visitor.addEventListener('change', () => {
    if (!validVisitor(visitor.value)) {
      visitor.value = active;
      return;
    }
    if (visitor.value === active) return;
    change(visitor.value);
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
