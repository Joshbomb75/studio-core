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
  const emptySlot = () => ({ mode: 'spring', route: '', cursor: 0 });
  let voyage = { active: 'a', slots: { a: emptySlot(), b: emptySlot() } };
  let state = start();

  const selected = () => voyage.slots[voyage.active];
  const validMode = value => typeof value === 'string' && Object.hasOwn(tides, value);
  const validVisitor = value => value === 'a' || value === 'b';
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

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

  function readEnvelope(raw) {
    const record = parse(raw);
    if (!isObject(record) || record.version !== 2 || !Number.isSafeInteger(record.rev) || record.rev < 1 ||
        !validVisitor(record.active) || !isObject(record.slots)) return null;

    const a = readSlot(record.slots.a);
    const b = readSlot(record.slots.b);
    return {
      rev: record.rev,
      complete: a !== null && b !== null,
      voyage: { active: record.active, slots: { a: a || emptySlot(), b: b || emptySlot() } }
    };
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
      const raw = storage.getItem(saveKey);
      if (raw === null) {
        voyage.slots.a = readLegacy(storage, 'mudlight-run.attempt.v1', false) ||
          readLegacy(storage, 'mudlight-run-voyage', true) || emptySlot();
        save();
        return;
      }
      const record = readEnvelope(raw);
      if (record) voyage = record.voyage;
      saveNotice.hidden = Boolean(record?.complete);
    } catch {
      saveNotice.hidden = false;
    }
  }

  function save() {
    saveNotice.hidden = false;
    try {
      const storage = globalThis.localStorage;
      const previous = readEnvelope(storage.getItem(saveKey));
      // Reconcile only the durable revision, never replace the in-memory voyage.
      // If a prior write succeeded but confirmation failed, its revision is visible here.
      if (previous?.complete && JSON.stringify(previous.voyage) === JSON.stringify(voyage)) {
        saveNotice.hidden = true;
        return;
      }
      const rev = (previous?.rev ?? 0) + 1;
      if (!Number.isSafeInteger(rev)) return;
      const raw = JSON.stringify({ version: 2, rev, ...voyage });
      try {
        storage.setItem(saveKey, raw);
      } catch {
        // Confirm the actual value even if the write reported an error.
      }
      saveNotice.hidden = storage.getItem(saveKey) === raw;
    } catch {
      // Keep the current in-memory voyage and retry on the next change.
    }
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

  function commit() {
    render();
    save();
  }

  function act(action) {
    if (step(state, action) === state) return;
    const slot = selected();
    slot.route = slot.route.slice(0, slot.cursor) + action;
    slot.cursor++;
    commit();
  }

  function undo() {
    const slot = selected();
    if (slot.cursor === 0) return;
    slot.cursor--;
    commit();
  }

  function redo() {
    const slot = selected();
    if (slot.cursor === slot.route.length) return;
    slot.cursor++;
    commit();
  }

  function restart() {
    const slot = selected();
    if (slot.route.length === 0) return;
    voyage.slots[voyage.active] = { mode: slot.mode, route: '', cursor: 0 };
    commit();
  }

  controls.forEach(button => button.addEventListener('click', () => act(button.dataset.action)));
  visitor.addEventListener('change', () => {
    if (!validVisitor(visitor.value) || visitor.value === voyage.active) return;
    voyage.active = visitor.value;
    commit();
  });
  mode.addEventListener('change', () => {
    if (!validMode(mode.value) || mode.value === selected().mode) return;
    voyage.slots[voyage.active] = { mode: mode.value, route: '', cursor: 0 };
    commit();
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
