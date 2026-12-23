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
  const useLatestButton = find('use-latest');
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
    return { ...slot };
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
    const value = parse(raw);
    const unsupported = isRecord(value) && typeof value.version === 'number' && value.version !== 2;
    const saved = validateEnvelope(value);
    const a = saved && validateSlot(saved.slots.a);
    const b = saved && validateSlot(saved.slots.b);
    return {
      raw, saved, unsupported, complete: Boolean(a && b),
      valid: { a: Boolean(a), b: Boolean(b) },
      active: saved ? saved.active : 'a',
      slots: { a: a || emptySlot(), b: b || emptySlot() },
    };
  }

  // Compare the full stored slot, including the unapplied route and any extensions.
  function sameValue(a, b) {
    const pairs = [[a, b]];
    while (pairs.length) {
      const [left, right] = pairs.pop();
      if (left === right) continue;
      if (!left || !right || typeof left !== 'object' || typeof right !== 'object' ||
          Array.isArray(left) !== Array.isArray(right)) return false;
      const keys = Object.keys(left);
      if (keys.length !== Object.keys(right).length) return false;
      for (const key of keys) {
        if (!Object.hasOwn(right, key)) return false;
        pairs.push([left[key], right[key]]);
      }
    }
    return true;
  }

  function slotChanged(id) {
    return !sameValue(slots[id], base.slots[id]);
  }

  function hasUnsavedChanges() {
    return !base || !base.complete || pending !== null ||
      active !== base.active || visitors.some(slotChanged);
  }

  function showNotice() {
    saveNotice.hidden = !conflict && !hasUnsavedChanges();
    saveNotice.dataset.conflict = String(conflict);
    saveNotice.textContent = conflict
      ? 'Save conflict. Local changes may be lost on reload. Use latest to discard local edits and load the shared save.'
      : 'Voyage changes are unsaved. They may be lost on reload.';
    useLatestButton.hidden = !conflict;
  }

  function adopt(record) {
    base = record;
    active = record.active;
    slots = { ...record.slots };
    pending = null;
  }

  function readLegacyVoyage() {
    return importLegacy('mudlight-run.attempt.v1', false) ||
      importLegacy('mudlight-run-voyage', true);
  }

  function restore() {
    try {
      const record = inspect(globalThis.localStorage.getItem(saveKey));
      adopt(record);
      conflict = record.unsupported;
      if (record.raw === null) {
        slots.a = readLegacyVoyage() || emptySlot();
        save();
      }
    } catch {
      // The store may be empty or the migration may have stopped mid-read.
      base = null;
    }
    showNotice();
  }

  // Reconcile before changing anything. A switch protects only already dirty
  // slots; a voyage action also protects the visitor the player is acting on.
  function reconcile(target) {
    let raw;
    try {
      raw = globalThis.localStorage.getItem(saveKey);
    } catch {
      return false;
    }

    if (conflict) return false;
    if (pending !== null && raw === pending) base = inspect(raw);
    pending = null;

    if (base && raw === base.raw) return true;
    const latest = inspect(raw);

    // An absent current key says nothing about a legacy visitor's progress.
    if (!base && raw === null) {
      let legacy;
      try {
        legacy = readLegacyVoyage();
      } catch {
        return false;
      }
      if (legacy) {
        if (target === 'a' || !sameValue(slots.a, emptySlot())) {
          conflict = true;
          return false;
        }
        slots.a = legacy;
      }
      base = latest;
      return true;
    }

    if (!base || !latest.saved || (base.saved && latest.saved.rev < base.saved.rev)) {
      conflict = true;
      return false;
    }

    // Previously observed slot damage may still be repaired on an edit, but
    // never auto-repair damage that another screen introduced.
    const newlyDamaged = visitors.some(id => !latest.valid[id] &&
      (!base.saved || base.valid[id] || !sameValue(base.saved.slots[id], latest.saved.slots[id])));
    if (newlyDamaged) {
      conflict = true;
      return false;
    }

    const protectedSlots = visitors.filter(id => id === target || slotChanged(id));
    // Use the original stored slot for this comparison, even if it was damaged
    // when first opened. A competing repair cannot be overwritten by our edit.
    const diverged = protectedSlots.some(id => {
      const previous = base.saved ? base.saved.slots[id] : base.slots[id];
      return !sameValue(previous, latest.saved.slots[id]);
    });
    if (diverged) {
      conflict = true;
      return false;
    }

    for (const id of visitors) {
      if (!slotChanged(id)) slots[id] = latest.slots[id];
    }
    base = latest;
    return true;
  }

  function save() {
    if (!hasUnsavedChanges()) return;
    const rev = (base.saved ? base.saved.rev : 0) + 1;
    if (!Number.isSafeInteger(rev)) return;
    try {
      const savedSlots = { ...base.saved?.slots, ...slots };
      pending = JSON.stringify({ ...base.saved, version: 2, rev, active, slots: savedSlots });
      globalThis.localStorage.setItem(saveKey, pending);
      if (globalThis.localStorage.getItem(saveKey) === pending) {
        base = inspect(pending);
        pending = null;
      }
    } catch {
      // Preserve all local edits, including an uncertain write, for the next
      // meaningful operation to reconcile against the actual durable record.
    }
  }

  function useLatest() {
    if (!conflict) return;
    try {
      const latest = inspect(globalThis.localStorage.getItem(saveKey));
      if (latest.complete) {
        adopt(latest);
        conflict = false;
        render();
      }
    } catch {
      // A failed recovery must leave the local session intact.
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

  function changed(mutate, target) {
    const canSave = reconcile(target);
    mutate();
    render();
    if (canSave) save();
    showNotice();
  }

  function changeSlot(next) {
    const id = active;
    changed(() => { slots[id] = next; }, id);
  }

  function act(action) {
    const slot = selectedSlot();
    const prefix = slot.route.slice(0, slot.cursor);
    const state = replay(slot.mode, prefix);
    if (step(state, action) === state) return;
    changeSlot({ ...slot, route: prefix + action, cursor: slot.cursor + 1 });
  }

  function undo() {
    const slot = selectedSlot();
    if (slot.cursor === 0) return;
    changeSlot({ ...slot, cursor: slot.cursor - 1 });
  }

  function redo() {
    const slot = selectedSlot();
    if (slot.cursor === slot.route.length) return;
    changeSlot({ ...slot, cursor: slot.cursor + 1 });
  }

  function restart() {
    const slot = selectedSlot();
    if (slot.route.length === 0) return;
    changeSlot({ ...slot, ...emptySlot(slot.mode) });
  }

  controls.forEach(button => button.addEventListener('click', () => act(button.dataset.action)));
  mode.addEventListener('change', () => {
    if (!validMode(mode.value)) {
      mode.value = selectedSlot().mode;
      return;
    }
    if (mode.value === selectedSlot().mode) return;
    changeSlot({ ...selectedSlot(), ...emptySlot(mode.value) });
  });
  visitor.addEventListener('change', () => {
    if (!validVisitor(visitor.value)) {
      visitor.value = active;
      return;
    }
    if (visitor.value === active) return;
    const next = visitor.value;
    changed(() => { active = next; });
  });
  find('restart').addEventListener('click', restart);
  undoButton.addEventListener('click', undo);
  redoButton.addEventListener('click', redo);
  useLatestButton.addEventListener('click', useLatest);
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
