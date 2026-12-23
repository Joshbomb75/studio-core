(function () {
  'use strict';

  const { chart, tides, limit, start, step } = globalThis.Mudlight;
  const find = id => document.getElementById(id);
  const board = find('board');
  const mode = find('mode');
  const undoButton = find('undo');
  const saveNotice = find('save-notice');
  const controls = [...document.querySelectorAll('[data-action]')];
  const keys = { ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E', ' ': '.' };
  const tiles = { '#': ['land', 'Land'], S: ['launch', 'Launch'], '.': ['water', 'Deep water'], '~': ['shoal', 'Shoal'], '!': ['narrows', 'Tidal narrows'], L: ['light', 'Fog lamp'], H: ['harbour', 'Harbour'] };
  const saveKey = 'mudlight-run.attempt.v1';
  const maxSaveLength = 256;
  let state = start();
  let actions = '';

  function replay(selectedMode, route) {
    let result = start(selectedMode);
    for (const action of route) {
      const next = step(result, action);
      if (next === result) return null;
      result = next;
    }
    return result;
  }

  function restore() {
    let raw;
    try {
      raw = globalThis.localStorage.getItem(saveKey);
    } catch {
      saveNotice.hidden = false;
      return false;
    }
    if (raw === null || raw.length > maxSaveLength) return true;

    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      return true;
    }
    if (!saved || typeof saved !== 'object' || Object.keys(saved).length !== 3 ||
        saved.version !== 1 || typeof saved.mode !== 'string' || !Object.hasOwn(tides, saved.mode) ||
        typeof saved.actions !== 'string' || saved.actions.length > limit) return true;

    const restored = replay(saved.mode, saved.actions);
    if (restored) {
      actions = saved.actions;
      state = restored;
    }
    return true;
  }

  function save() {
    const raw = JSON.stringify({ version: 1, mode: state.mode, actions });
    try {
      globalThis.localStorage.setItem(saveKey, raw);
      saveNotice.hidden = globalThis.localStorage.getItem(saveKey) === raw;
    } catch {
      saveNotice.hidden = false;
    }
  }

  function render() {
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
    undoButton.disabled = actions.length === 0;
  }

  function act(action) {
    const next = step(state, action);
    if (next === state) return;
    state = next;
    actions += action;
    render();
    save();
  }

  function undo() {
    if (actions.length === 0) return;
    actions = actions.slice(0, -1);
    state = replay(state.mode, actions);
    render();
    save();
  }

  function restart() {
    state = start(mode.value);
    actions = '';
    render();
    save();
  }

  controls.forEach(button => button.addEventListener('click', () => act(button.dataset.action)));
  mode.addEventListener('change', restart);
  find('restart').addEventListener('click', restart);
  undoButton.addEventListener('click', undo);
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
  if (restore()) save();
  render();
})();
