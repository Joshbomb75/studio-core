const current = 'mudlight.v2';
const stringKey = 'mudlight-run.attempt.v1';
const arrayKey = 'mudlight-run-voyage';
const slot = (mode = 'spring', route = '', cursor = route.length) => ({ mode, route, cursor });
const record = (rev, active, a = slot(), b = slot()) => ({ version: 2, rev, active, slots: { a, b } });
const oldString = (mode, actions) => JSON.stringify({ version: 1, mode, actions });
const oldArray = (mode, actions) => JSON.stringify({ version: 1, mode, actions });
const helm = { N: 'north', S: 'south', E: 'east', W: 'west', '.': 'wait' };

module.exports = async function legacy(game, check, assert) {
  // Every case has its own durable fixtures. The expected record can omit extra application fields.
  let otherKeys;
  async function reset(entries = {}, width = 1280, height = 900) {
    const seeded = { 'venue.test-sentinel': 'unchanged', ...entries };
    otherKeys = Object.fromEntries(Object.entries(seeded).filter(([key]) => key !== current));
    await game.dimensions(width, height);
    await game.cdp.evaluate(`(() => {
      localStorage.clear();
      for (const [key, value] of Object.entries(${JSON.stringify(seeded)})) localStorage.setItem(key, value);
    })()`);
    await game.reload();
  }

  async function raw() {
    const saved = await game.cdp.evaluate('Object.fromEntries(Object.keys(localStorage).map(key => [key, localStorage.getItem(key)]))');
    const actual = Object.keys(saved).filter(key => key !== current).sort();
    const expected = Object.keys(otherKeys).sort();
    assert(JSON.stringify(actual) === JSON.stringify(expected) && expected.every(key => saved[key] === otherKeys[key]),
      'An unrelated or legacy storage entry changed', { saved, otherKeys });
    return saved[current];
  }

  async function persist(expected) {
    const actual = JSON.parse(await raw());
    for (const field of ['version', 'rev', 'active']) {
      assert(actual[field] === expected[field], `Incorrect stored ${field}`, { expected, actual });
    }
    for (const visitor of ['a', 'b']) {
      for (const field of ['mode', 'route', 'cursor']) {
        assert(actual.slots?.[visitor]?.[field] === expected.slots[visitor][field],
          `Incorrect stored slot ${visitor}.${field}`, { expected, actual });
      }
    }
    return actual;
  }

  async function unchanged(bytes) {
    const after = await raw();
    assert(bytes === after, 'An open or no-op rewrote storage', { before: bytes, after });
  }

  async function view(expected) {
    const state = await game.state();
    const extra = await game.cdp.evaluate(`(() => ({
      active: document.querySelector('#visitor')?.value,
      redoDisabled: document.querySelector('#redo')?.disabled,
      visitorTag: document.querySelector('#visitor')?.tagName,
      redoTag: document.querySelector('#redo')?.tagName
    }))()`);
    const details = { ...state, ...extra };
    for (const [field, value] of Object.entries(expected)) {
      assert(details[field] === value, `Unexpected displayed ${field}`, { expected, actual: details });
    }
    assert(extra.visitorTag === 'SELECT' && extra.redoTag === 'BUTTON', 'Required visitor/history controls missing', extra);
    assert(state.boatCount === 1 && state.position, 'Chart must show one visible boat', state);
    return details;
  }

  async function pick(id, value) {
    const options = await game.cdp.evaluate(`(() => {
      const select = document.getElementById(${JSON.stringify(id)});
      select.focus();
      return { at: select.selectedIndex, values: [...select.options].map(option => option.value) };
    })()`);
    const destination = options.values.indexOf(value);
    assert(destination >= 0, `Missing option ${value} in #${id}`, options);
    const key = destination > options.at ? 'ArrowDown' : 'ArrowUp';
    for (let i = 0; i < Math.abs(destination - options.at); i++) await game.key(key, { focused: true });
    assert(await game.cdp.evaluate(`document.getElementById(${JSON.stringify(id)}).value`) === value, `Native selection failed for #${id}`, options);
  }

  const empty = { mode: 'spring', turn: 0, lamp: false, terminal: 'active', tile: 10, phase: '0', undoDisabled: true, redoDisabled: true };
  const springWin = 'EE...EEEESSSS';
  const neapWin = 'EESSEEEENNSSSS';

  await check('Fresh visitors and durable revision accounting', async () => {
    await reset();
    await view({ ...empty, active: 'a' });
    await persist(record(1, 'a'));
    const initial = await raw();
    await game.click('undo');
    await game.click('redo');
    await game.click('restart');
    await game.reload();
    await unchanged(initial);
    await game.click('east');
    await view({ active: 'a', turn: 1, tile: 11, phase: '1', undoDisabled: false, redoDisabled: true });
    await persist(record(2, 'a', slot('spring', 'E')));
    await game.click('undo');
    await view({ ...empty, active: 'a', redoDisabled: false });
    await persist(record(3, 'a', slot('spring', 'E', 0)));
    const undone = await raw();
    await game.click('undo');
    await unchanged(undone);
    await game.click('redo');
    const redone = await persist(record(4, 'a', slot('spring', 'E')));
    const end = await raw();
    await game.click('redo');
    await unchanged(end);
    return { initialRev: 1, redone };
  });

  await check('Preferred string legacy migrates and retains its sibling across edits', async () => {
    const route = 'EE...EEEE';
    await reset({ [stringKey]: oldString('spring', route), [arrayKey]: oldArray('neap', ['E', 'E', 'S']) });
    await view({ active: 'a', mode: 'spring', turn: 9, lamp: true, tile: 16, phase: '1', redoDisabled: true });
    await persist(record(1, 'a', slot('spring', route)));
    await pick('visitor', 'b');
    await view({ ...empty, active: 'b' });
    await persist(record(2, 'b', slot('spring', route)));
    await pick('mode', 'neap');
    await persist(record(3, 'b', slot('spring', route), slot('neap')));
    await game.click('east');
    await persist(record(4, 'b', slot('spring', route), slot('neap', 'E')));
    await pick('visitor', 'a');
    await game.click('undo');
    const expected = record(6, 'a', slot('spring', route, 8), slot('neap', 'E'));
    await persist(expected);
    await game.reload();
    await view({ active: 'a', turn: 8, lamp: false, tile: 15, phase: '0', redoDisabled: false });
    await game.click('redo');
    await view({ active: 'a', turn: 9, lamp: true, tile: 16, phase: '1', redoDisabled: true });
    return await persist(record(7, 'a', slot('spring', route), slot('neap', 'E')));
  });

  await check('Array legacy fallback after each rejected preferred entry', async () => {
    const invalid = [
      undefined, '{', oldString('SPRING', 'E'), oldString('spring', 'e'),
      oldString('spring', ['E']), oldString('spring', 'EEEE'),
      oldString('spring', '.'.repeat(15)), JSON.stringify({ version: 2, mode: 'spring', actions: 'E' }),
    ];
    for (const first of invalid) {
      await reset({ ...(first === undefined ? {} : { [stringKey]: first }), [arrayKey]: oldArray('neap', [...'EESS']) });
      await view({ active: 'a', mode: 'neap', turn: 4, lamp: false, tile: 30, phase: '1', undoDisabled: false, redoDisabled: true });
      await persist(record(1, 'a', slot('neap', 'EESS')));
      const bytes = await raw();
      await game.reload();
      await unchanged(bytes);
    }
    await game.click('undo');
    await view({ active: 'a', mode: 'neap', turn: 3, tile: 21, redoDisabled: false });
    return { rejectedPreferredEntries: invalid.length - 1, fallback: await persist(record(2, 'a', slot('neap', 'EESS', 3))) };
  });

  await check('Malformed and impossible array voyages are rejected', async () => {
    const invalid = [
      oldArray('spring', 'E'), oldArray('spring', ['EE']), oldArray('spring', ['E', 'e']),
      oldArray('spring', ['E', 1]), oldArray('spring', [...'EEEE']), oldArray('spring', Array(15).fill('.')),
      oldArray('constructor', ['E']), JSON.stringify({ version: '1', mode: 'spring', actions: ['E'] }),
    ];
    for (const candidate of invalid) {
      await reset({ [arrayKey]: candidate });
      await view({ ...empty, active: 'a' });
      await persist(record(1, 'a'));
    }
    // Terminal action by itself is valid and must be importable.
    await reset({ [arrayKey]: oldArray('spring', [...'EEE']) });
    await view({ active: 'a', mode: 'spring', turn: 3, terminal: 'loss', tile: 13, redoDisabled: true });
    await persist(record(1, 'a', slot('spring', 'EEE')));
    await game.click('undo');
    await view({ turn: 2, terminal: 'active', tile: 12, redoDisabled: false });
    return { rejectedArrayEntries: invalid.length, terminalImport: await persist(record(2, 'a', slot('spring', 'EEE', 2))) };
  });

  await check('Intact current envelope wins over both legacies and opens byte for byte', async () => {
    const a = slot('spring', 'EE...EEEE', 8);
    const b = slot('neap', 'EESSEEEE', 5);
    const before = `\n${JSON.stringify({ ...record(47, 'b', a, b), venue: 'north room' }, null, 3)}\n`;
    await reset({ [current]: before, [stringKey]: oldString('spring', 'EEE'), [arrayKey]: oldArray('spring', ['N']) });
    await view({ active: 'b', mode: 'neap', turn: 5, tile: 31, phase: '1', undoDisabled: false, redoDisabled: false });
    await unchanged(before);
    await game.reload();
    await unchanged(before);
    await game.click('redo');
    await view({ active: 'b', mode: 'neap', turn: 6, tile: 32, phase: '2', redoDisabled: false });
    await persist(record(48, 'b', a, slot('neap', b.route, 6)));
    await pick('visitor', 'a');
    await view({ active: 'a', mode: 'spring', turn: 8, tile: 15, lamp: false, redoDisabled: false });
    await game.reload();
    await view({ active: 'a', turn: 8, redoDisabled: false });
    return await persist(record(49, 'a', a, slot('neap', b.route, 6)));
  });

  await check('Damaged current slots recover independently, including invalid futures', async () => {
    const damaged = [
      slot('spring', 'EEEE', 2), slot('spring', 'E.X', 1), slot('spring', '.'.repeat(15), 1),
      slot('spring', 'E', 2), slot('spring', 'E', -1), slot('spring', 'EE', 1.5),
      slot('neap', 'EE', '1'), slot('constructor', ''), null,
    ];
    const sound = slot('neap', neapWin, 10);
    for (const bad of damaged) {
      const bytes = JSON.stringify(record(19, 'a', bad, sound));
      await reset({ [current]: bytes, [stringKey]: oldString('spring', 'EE') });
      await view({ ...empty, active: 'a' });
      await unchanged(bytes);
      await game.reload();
      await unchanged(bytes);
      await pick('visitor', 'b');
      await view({ active: 'b', mode: 'neap', turn: 10, lamp: true, tile: 16, phase: '2', redoDisabled: false });
      await persist(record(20, 'b', slot(), sound));
    }
    // Damage in inactive B must not cause valid A's progress to disappear.
    const retained = slot('spring', 'EE', 1);
    const bytes = JSON.stringify(record(31, 'a', retained, slot('neap', 'N.', 0)));
    await reset({ [current]: bytes });
    await view({ active: 'a', turn: 1, tile: 11, redoDisabled: false });
    await unchanged(bytes);
    await game.click('redo');
    await persist(record(32, 'a', slot('spring', 'EE'), slot()));
    await pick('visitor', 'b');
    await view({ ...empty, active: 'b' });
    return { rejectedSlots: damaged.length + 1, repaired: await persist(record(33, 'b', slot('spring', 'EE'))) };
  });

  await check('Corrupt envelopes stay untouched until the first meaningful edit', async () => {
    const corrupt = ['{broken', 'null', '[]', JSON.stringify({ ...record(0, 'a') }), JSON.stringify({ ...record(1, 'c') })];
    for (const bytes of corrupt) {
      await reset({ [current]: bytes, [stringKey]: oldString('spring', 'EE'), [arrayKey]: oldArray('neap', ['E']) });
      await view({ ...empty, active: 'a' });
      await unchanged(bytes);
      await game.click('undo');
      await game.click('redo');
      await game.click('restart');
      await unchanged(bytes);
      await game.click('east');
      await view({ active: 'a', turn: 1, tile: 11 });
      const repaired = JSON.parse(await raw());
      assert(Number.isSafeInteger(repaired.rev) && repaired.rev > 0, 'Replacement must have a positive safe revision', repaired);
      await persist(record(repaired.rev, 'a', slot('spring', 'E')));
      const saved = await raw();
      await game.reload();
      await unchanged(saved);
      await view({ active: 'a', turn: 1, tile: 11 });
    }
    return { corruptEnvelopesReplaced: corrupt.length };
  });

  await check('Undo, divergent action, reload and visitor-local restart', async () => {
    const a = slot('spring', 'EE...EEEE', 8);
    const b = slot('neap', 'EESS', 2);
    await reset({ [current]: JSON.stringify(record(10, 'a', a, b)) });
    await view({ active: 'a', turn: 8, lamp: false, redoDisabled: false });
    await game.click('wait');
    const branched = slot('spring', 'EE...EEE.');
    await view({ active: 'a', turn: 9, lamp: false, tile: 15, redoDisabled: true });
    await persist(record(11, 'a', branched, b));
    await pick('visitor', 'b');
    await view({ active: 'b', mode: 'neap', turn: 2, tile: 12, redoDisabled: false });
    await game.click('redo');
    await game.reload();
    await view({ active: 'b', turn: 3, tile: 21, redoDisabled: false });
    await persist(record(13, 'b', branched, slot('neap', b.route, 3)));
    await game.click('redo');
    await game.click('restart');
    await view({ ...empty, active: 'b', mode: 'neap', phase: '1' });
    await persist(record(15, 'b', branched, slot('neap')));
    await pick('visitor', 'a');
    await view({ active: 'a', turn: 9, lamp: false, tile: 15, redoDisabled: true });
    await game.click('undo');
    await view({ active: 'a', turn: 8, redoDisabled: false });
    await pick('mode', 'neap');
    await view({ ...empty, active: 'a', mode: 'neap', phase: '1' });
    return await persist(record(18, 'a', slot('neap'), slot('neap')));
  });

  await check('Victory and loss survive switching and terminal redo', async () => {
    const a = slot('spring', springWin);
    const b = slot('neap', 'N');
    await reset({ [current]: JSON.stringify(record(21, 'a', a, b)) });
    await view({ active: 'a', mode: 'spring', turn: 13, lamp: true, terminal: 'win', tile: 52, undoDisabled: false, redoDisabled: true });
    let bytes = await raw();
    await game.key('ArrowRight');
    await game.click('wait');
    await game.click('redo');
    await unchanged(bytes);
    await game.click('undo');
    await view({ active: 'a', turn: 12, terminal: 'active', tile: 43, redoDisabled: false });
    await pick('visitor', 'b');
    await view({ active: 'b', mode: 'neap', turn: 1, terminal: 'loss', tile: 1, redoDisabled: true });
    bytes = await raw();
    await game.key(' ');
    await unchanged(bytes);
    await game.click('undo');
    await game.reload();
    await view({ ...empty, active: 'b', mode: 'neap', phase: '1', redoDisabled: false });
    await persist(record(24, 'b', slot('spring', springWin, 12), slot('neap', 'N', 0)));
    await game.click('redo');
    await view({ active: 'b', turn: 1, terminal: 'loss', redoDisabled: true });
    await pick('visitor', 'a');
    await game.click('redo');
    await game.reload();
    await view({ active: 'a', turn: 13, lamp: true, terminal: 'win', tile: 52, redoDisabled: true });
    return await persist(record(27, 'a', a, b));
  });

  await check('Native visitor and history controls preserve focus and one action per press', async () => {
    await reset();
    await game.key('ArrowRight', { repeats: 3 });
    await view({ active: 'a', turn: 1, tile: 11 });
    await game.key(' ', { repeats: 3 });
    await view({ active: 'a', turn: 2, tile: 11 });
    await persist(record(3, 'a', slot('spring', 'E.')));
    await game.focus('undo');
    await game.key(' ', { focused: true, repeats: 3 });
    await view({ turn: 1, tile: 11, redoDisabled: false });
    await game.focus('redo');
    await game.key(' ', { focused: true, repeats: 3 });
    await view({ turn: 2, tile: 11, redoDisabled: true });
    await persist(record(5, 'a', slot('spring', 'E.')));
    await pick('visitor', 'b');
    assert(await game.cdp.evaluate('document.activeElement?.id') === 'visitor', 'Visitor selection lost native focus');
    await view({ ...empty, active: 'b' });
    await pick('mode', 'neap');
    assert(await game.cdp.evaluate('document.activeElement?.id') === 'mode', 'Mode selection lost native focus');
    await view({ ...empty, active: 'b', mode: 'neap', phase: '1' });
    await game.focus('east');
    await game.key(' ', { focused: true, repeats: 3 });
    await view({ active: 'b', turn: 1, tile: 11 });
    await pick('visitor', 'a');
    await view({ active: 'a', turn: 2, tile: 11 });
    return await persist(record(9, 'a', slot('spring', 'E.'), slot('neap', 'E')));
  });

  await check('Full narrow neap route keeps chart, history and access to both visitors', async () => {
    await reset({ [current]: JSON.stringify(record(12, 'b', slot('spring', 'EE', 1), slot('neap'))) }, 375, 760);
    const tiles = [10, 11, 12, 21, 30, 31, 32, 33, 34, 25, 16, 25, 34, 43, 52];
    const phase = ['1', '1', '2', '1'];
    const controls = await game.controls();
    assert(Object.values(controls.buttons).every(Boolean) && controls.select === 'SELECT', 'Existing controls missing in narrow viewport', controls);
    const newControls = await game.cdp.evaluate(`['visitor', 'redo'].map(id => {
      const node = document.getElementById(id);
      const rect = node?.getBoundingClientRect();
      return !!rect && rect.width > 0 && rect.height > 0 && rect.left >= -1 && rect.right <= innerWidth + 1 && getComputedStyle(node).visibility === 'visible';
    })`);
    assert(newControls.every(Boolean), 'New controls unavailable in narrow layout', newControls);
    for (const [index, action] of [...neapWin].entries()) {
      const turn = index + 1;
      await game.click(helm[action]);
      const state = await view({ active: 'b', mode: 'neap', turn, tile: tiles[turn], phase: phase[turn % 4], lamp: turn >= 10, terminal: turn === 14 ? 'win' : 'active' });
      assert(state.viewport.width === 375 && state.viewport.scrollWidth <= 376, 'Narrow page overflows horizontally', state.viewport);
    }
    await persist(record(26, 'b', slot('spring', 'EE', 1), slot('neap', neapWin)));
    await game.click('undo');
    await pick('visitor', 'a');
    await view({ active: 'a', mode: 'spring', turn: 1, tile: 11, redoDisabled: false });
    await game.click('redo');
    await pick('visitor', 'b');
    await game.reload();
    await view({ active: 'b', mode: 'neap', turn: 13, tile: 43, terminal: 'active', redoDisabled: false });
    await game.click('redo');
    await view({ active: 'b', mode: 'neap', turn: 14, tile: 52, terminal: 'win', redoDisabled: true });
    return await persist(record(31, 'b', slot('spring', 'EE'), slot('neap', neapWin)));
  });
  // Restore desktop dimensions for the remaining independent suites.
  await game.dimensions(1280, 900);
};
