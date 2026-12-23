(function () {
  'use strict';

  const chart = Object.freeze([
    '#########',
    '#S..~..L#',
    '###.###.#',
    '###.!!..#',
    '#######.#',
    '#######H#',
    '#########',
  ]);
  const tides = Object.freeze({ spring: Object.freeze([0, 1, 3, 1]), neap: Object.freeze([1, 1, 2, 1]) });
  const moves = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0], '.': [0, 0] };
  const limit = 14;

  function start(mode = 'spring') {
    if (typeof mode !== 'string' || !Object.hasOwn(tides, mode)) mode = 'spring';
    return { mode, x: 1, y: 1, turn: 0, lamp: false, status: 'playing', level: tides[mode][0], message: 'Find the replacement fog lamp and reach harbour.' };
  }

  function step(state, action) {
    if (state.status !== 'playing' || typeof action !== 'string' || !Object.hasOwn(moves, action)) return state;
    const [dx, dy] = moves[action];
    const turn = state.turn + 1;
    const x = state.x + dx;
    const y = state.y + dy;
    const level = tides[state.mode][turn % 4];
    const tile = chart[y]?.[x];
    const next = { ...state, x, y, turn, level, message: 'Steady as she goes.' };
    let hazard;
    if (tile === '#' || tile === undefined) hazard = 'Your boat struck land.';
    if (tile === '~' && level !== 3) hazard = `Grounded on the shoal at water level ${level}.`;
    if (tile === '!' && level === 0) hazard = 'Your boat ran aground in the narrows.';
    if (tile === '!' && level === 3) hazard = 'Your boat was swept into the rocks in the narrows.';
    if (hazard) return { ...next, status: 'lost', message: hazard };
    if (tile === 'L' && !state.lamp) {
      next.lamp = true;
      next.message = 'The replacement fog lamp is aboard.';
    }
    if (tile === 'H' && next.lamp) return { ...next, status: 'won', message: 'Harbour lights shine through the fog.' };
    if (turn === limit) return { ...next, status: 'lost', message: 'The harbour vanished into fog before you delivered the lamp.' };
    return next;
  }

  globalThis.Mudlight = Object.freeze({ chart, tides, limit, start, step });
  if (typeof module !== 'undefined') module.exports = globalThis.Mudlight;
})();
