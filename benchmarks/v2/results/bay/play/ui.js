(function () {
  'use strict';

  const { chart, tides, limit, start, step } = globalThis.Mudlight;
  const find = id => document.getElementById(id);
  const board = find('board');
  const mode = find('mode');
  const undoButton = find('undo');
  const saveNote = find('save-note');
  const controls = [...document.querySelectorAll('[data-action]')];
  const keys = { ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E', ' ': '.' };
  const tiles = { '#': ['land', 'Land'], S: ['launch', 'Launch'], '.': ['water', 'Deep water'], '~': ['shoal', 'Shoal'], '!': ['narrows', 'Tidal narrows'], L: ['light', 'Fog lamp'], H: ['harbour', 'Harbour'] };
  const saveKey = 'mudlight-run-voyage';
  const saveVersion = 1;
  let history = [];
  let state = start();
  let storage;
  let storageFailed = false;

  function replay(modeName, actions) {
    if (typeof modeName !== 'string' || !Object.hasOwn(tides, modeName) ||
        !Array.isArray(actions) || actions.length > limit) return null;
    let attempt = start(modeName);
    for (const action of actions) {
      const next = step(attempt, action);
      // Invalid actions and actions after the outcome return the same state.
      if (next === attempt) return null;
      attempt = next;
    }
    return attempt;
  }

  function restore() {
    let raw;
    try {
      storage = globalThis.localStorage;
      raw = storage.getItem(saveKey);
    } catch {
      storage = null;
      storageFailed = true;
      return;
    }
    if (raw === null) return;

    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      return;
    }
    if (!saved || saved.version !== saveVersion) return;
    const restored = replay(saved.mode, saved.actions);
    if (!restored) return;
    state = restored;
    history = saved.actions;
  }

  function persist() {
    if (!storage) return;
    try {
      storage.setItem(saveKey, JSON.stringify({ version: saveVersion, mode: state.mode, actions: history }));
      storageFailed = false;
    } catch {
      storageFailed = true;
    }
  }

  function render() {
    const cells = [];
    chart.forEach((row, y) => [...row].forEach((symbol, x) => {
      const [kind, name] = tiles[symbol];
      const cell = document.createElement('div');
      const occupied = x === state.x && y === state.y;
      cell.className = `cell ${kind}${occupied ? ' boat' : ''}${symbol === 'L' && state.lamp ? ' collected' : ''}`;
      cell.title = `${name}${occupied ? ' — your boat' : ''}`;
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
    undoButton.disabled = history.length === 0;
    mode.value = state.mode;
    saveNote.hidden = !storageFailed;
  }

  function act(action) {
    const next = step(state, action);
    if (next === state) return;
    state = next;
    history.push(action);
    persist();
    render();
  }

  function undo() {
    if (history.length === 0) return;
    history.pop();
    state = replay(state.mode, history);
    persist();
    render();
  }

  function restart() {
    state = start(mode.value);
    history = [];
    persist();
    render();
  }

  controls.forEach(button => button.addEventListener('click', () => act(button.dataset.action)));
  mode.addEventListener('change', restart);
  undoButton.addEventListener('click', undo);
  find('restart').addEventListener('click', restart);
  document.addEventListener('keydown', event => {
    // The select owns its keyboard interaction. Buttons retain native Space and Enter.
    if (event.defaultPrevented || event.target === mode) return;
    const onButton = event.target.closest?.('button');
    const activatesButton = onButton && (event.key === ' ' || event.key === 'Enter');
    const isActionKey = Object.hasOwn(keys, event.key);
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      if (activatesButton) event.preventDefault();
      return;
    }
    if (event.repeat) {
      if (isActionKey || activatesButton) event.preventDefault();
      return;
    }
    if (activatesButton || !isActionKey) return;
    event.preventDefault();
    act(keys[event.key]);
  });
  restore();
  persist();
  render();
})();
