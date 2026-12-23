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
  let base;
  let pending = null;
  let conflict = false;
  let uncertain = false;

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

  function inspect(raw) {
    const parsed = parse(raw);
    const saved = validateEnvelope(parsed);
    if (isRecord(parsed) && typeof parsed.version === 'number' && parsed.version !== 2) {
      return { raw, kind: 'unsupported' };
    }
    if (!saved) {
      return { raw, kind: raw === null ? 'missing' : 'invalid', rev: 0, active: 'a',
        slots: { a: emptySlot(), b: emptySlot() } };
    }
    const a = validateSlot(saved.slots.a);
    const b = validateSlot(saved.slots.b);
    return { raw, kind: a && b ? 'valid' : 'repair', rev: saved.rev, active: saved.active,
      slots: { a: a || emptySlot(), b: b || emptySlot() }, saved };
  }

  function sameSlot(a, b) {
    return a.mode === b.mode && a.route === b.route && a.cursor === b.cursor;
  }

  function dirty(id) {
    return !sameSlot(slots[id], base.slots[id]);
  }

  function adopt(observation) {
    base = observation;
    active = base.active;
    slots = { ...base.slots };
  }

  function showNotice() {
    const unsaved = uncertain || pending !== null || !base || base.kind !== 'valid' ||
      active !== base.active || visitors.some(dirty);
    saveNotice.hidden = !conflict && !unsaved;
    saveNotice.textContent = conflict
      ? 'Save conflict: this screen has unsaved changes. Use latest save to discard them and load the shared voyages.'
      : 'Voyage changes are unsaved. They may be lost on reload.';
    useLatest.hidden = !conflict;
  }

  function restore() {
    try {
      const observed = inspect(globalThis.localStorage.getItem(saveKey));
      if (observed.kind === 'unsupported') {
        conflict = true;
      } else {
        adopt(observed);
        if (observed.kind === 'missing') {
          slots.a = importLegacy('mudlight-run.attempt.v1', false) ||
            importLegacy('mudlight-run-voyage', true) || emptySlot();
          save();
        }
      }
    } catch {
      uncertain = true;
    }
    showNotice();
  }

  // The live read is made before applying a meaningful edit. Slots use immutable
  // values so the base remains the exact voyage last observed in storage.
  function reconcile(touched) {
    if (conflict) return false;
    let raw;
    try {
      raw = globalThis.localStorage.getItem(saveKey);
    } catch {
      uncertain = true;
      return false;
    }
    uncertain = false;
    if (!base) {
      // A previously inaccessible save cannot be assumed to match memory.
      if (raw !== null) {
        conflict = true;
        return false;
      }
      base = inspect(null);
    }
    if (raw === base.raw) {
      pending = null;
      return true;
    }
    const incoming = inspect(raw);
    if (pending !== null) {
      if (raw === pending.raw) {
        base = pending;
      } else if (incoming.kind === 'valid' && incoming.rev >= pending.rev) {
        // A second screen may have advanced a write that we could not confirm.
        // Its unchanged attempted voyages establish the new comparison base.
        const attempted = visitors.filter(id => !sameSlot(pending.slots[id], base.slots[id]));
        if (attempted.every(id => sameSlot(pending.slots[id], incoming.slots[id]))) {
          base = pending;
        } else if (incoming.rev > pending.rev) {
          // We cannot distinguish an ignored write from a subsequent edit or
          // restart of an attempted voyage. Preserve both versions.
          conflict = true;
          return false;
        }
      }
      pending = null;
    }
    if (incoming.kind !== 'valid' || incoming.rev < base.rev || visitors.some(id =>
      (id === touched || dirty(id)) && !sameSlot(incoming.slots[id], base.slots[id]))) {
      conflict = true;
      return false;
    }
    // Selection is local to this screen. Rebase clean slots, including the
    // visitor being left, but retain every dirty voyage as a single unit.
    for (const id of visitors) {
      if (id !== touched && !dirty(id)) slots[id] = incoming.slots[id];
    }
    base = incoming;
    return true;
  }

  function save() {
    if (base.kind === 'valid' && active === base.active && !visitors.some(dirty)) return;
    if (!Number.isSafeInteger(base.rev + 1)) return;
    const storedSlots = { ...base.saved?.slots };
    for (const id of visitors) {
      const previous = isRecord(storedSlots[id]) ? storedSlots[id] : {};
      storedSlots[id] = { ...previous, ...slots[id] };
    }
    const raw = JSON.stringify({ ...base.saved, version: 2, rev: base.rev + 1, active, slots: storedSlots });
    try {
      globalThis.localStorage.setItem(saveKey, raw);
    } catch {
      // A refused storage write leaves the last observed revision unchanged.
      return;
    }
    const attempted = inspect(raw);
    try {
      if (globalThis.localStorage.getItem(saveKey) === raw) {
        base = attempted;
        uncertain = false;
      }
    } catch {
      // Keep the attempted version until we can establish what became durable.
      pending = attempted;
    }
  }

  function recoverLatest() {
    if (!conflict) return;
    try {
      const observed = inspect(globalThis.localStorage.getItem(saveKey));
      if (observed.kind !== 'valid') return;
      adopt(observed);
      conflict = false;
      pending = null;
      uncertain = false;
      render();
      showNotice();
    } catch {
      // Consent applies to a readable, complete current save only.
    }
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

  function change(nextActive, nextSlot = null) {
    const touched = nextSlot === null ? null : active;
    const ready = reconcile(touched);
    if (touched !== null) slots[touched] = nextSlot;
    active = nextActive;
    if (ready) save();
    render();
    showNotice();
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
