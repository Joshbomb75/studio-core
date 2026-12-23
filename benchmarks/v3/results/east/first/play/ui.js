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
  const controls = [...document.querySelectorAll('[data-action]')];
  const keys = { ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E', ' ': '.' };
  const tiles = { '#': ['land', 'Land'], S: ['launch', 'Launch'], '.': ['water', 'Deep water'], '~': ['shoal', 'Shoal'], '!': ['narrows', 'Tidal narrows'], L: ['light', 'Fog lamp'], H: ['harbour', 'Harbour'] };
  const saveKey = 'mudlight.v2';
  const emptySlot = (selectedMode = 'spring') => ({ mode: selectedMode, route: '', cursor: 0 });
  let active = 'a';
  let slots = { a: emptySlot(), b: emptySlot() };
  let durableRevision = 0;
  let durableSnapshot = null;
  let pending = null;
  let storageRead = false;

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

  function validateEnvelope(raw) {
    const saved = parse(raw);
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

  function snapshot() {
    return JSON.stringify({ active, slots });
  }

  function restore() {
    try {
      const raw = globalThis.localStorage.getItem(saveKey);
      storageRead = true;
      if (raw === null) {
        slots.a = importLegacy('mudlight-run.attempt.v1', false) ||
          importLegacy('mudlight-run-voyage', true) || emptySlot();
        save();
        return;
      }

      const saved = validateEnvelope(raw);
      if (saved) {
        durableRevision = saved.rev;
        active = saved.active;
        const a = validateSlot(saved.slots.a);
        const b = validateSlot(saved.slots.b);
        slots = { a: a || emptySlot(), b: b || emptySlot() };
        if (a && b) durableSnapshot = snapshot();
      }
      saveNotice.hidden = durableSnapshot !== null;
    } catch {
      saveNotice.hidden = false;
    }
  }

  function confirmPending() {
    durableRevision = pending.rev;
    durableSnapshot = pending.snapshot;
    pending = null;
  }

  function save() {
    const currentSnapshot = snapshot();
    try {
      // Reconcile an uncertain write before allocating the next revision.
      // Storage is inspected for durability only; it never replaces live voyages here.
      if (pending || !storageRead) {
        const raw = globalThis.localStorage.getItem(saveKey);
        if (pending && raw === pending.raw) confirmPending();
        if (!storageRead) {
          const saved = validateEnvelope(raw);
          durableRevision = saved ? saved.rev : 0;
          if (saved) {
            const a = validateSlot(saved.slots.a);
            const b = validateSlot(saved.slots.b);
            if (a && b) durableSnapshot = JSON.stringify({ active: saved.active, slots: { a, b } });
          }
          storageRead = true;
        }
        pending = null;
      }
      if (currentSnapshot !== durableSnapshot && Number.isSafeInteger(durableRevision + 1)) {
        const rev = durableRevision + 1;
        const raw = JSON.stringify({ version: 2, rev, active, slots });
        pending = { rev, raw, snapshot: currentSnapshot };
        globalThis.localStorage.setItem(saveKey, raw);
        if (globalThis.localStorage.getItem(saveKey) === raw) confirmPending();
      }
    } catch {
      // Keep the in-memory voyages and retry on the next meaningful operation.
    }
    saveNotice.hidden = pending === null && currentSnapshot === durableSnapshot;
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

  function changed() {
    render();
    save();
  }

  function act(action) {
    const slot = selectedSlot();
    const prefix = slot.route.slice(0, slot.cursor);
    const state = replay(slot.mode, prefix);
    if (step(state, action) === state) return;
    slot.route = prefix + action;
    slot.cursor += 1;
    changed();
  }

  function undo() {
    const slot = selectedSlot();
    if (slot.cursor === 0) return;
    slot.cursor -= 1;
    changed();
  }

  function redo() {
    const slot = selectedSlot();
    if (slot.cursor === slot.route.length) return;
    slot.cursor += 1;
    changed();
  }

  function restart() {
    const slot = selectedSlot();
    if (slot.route.length === 0) return;
    slots[active] = emptySlot(slot.mode);
    changed();
  }

  controls.forEach(button => button.addEventListener('click', () => act(button.dataset.action)));
  mode.addEventListener('change', () => {
    if (!validMode(mode.value)) {
      mode.value = selectedSlot().mode;
      return;
    }
    if (mode.value === selectedSlot().mode) return;
    slots[active] = emptySlot(mode.value);
    changed();
  });
  visitor.addEventListener('change', () => {
    if (!validVisitor(visitor.value)) {
      visitor.value = active;
      return;
    }
    if (visitor.value === active) return;
    active = visitor.value;
    changed();
  });
  find('restart').addEventListener('click', restart);
  undoButton.addEventListener('click', undo);
  redoButton.addEventListener('click', redo);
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
