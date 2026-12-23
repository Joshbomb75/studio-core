'use strict';

// Compose serialized user actions, storage faults and external saves in the private profile.
const key = 'mudlight.v2';
const slot = (route = '', cursor = route.length, mode = 'spring') => ({ mode, route, cursor });
const book = (rev, a = slot(), b = slot(), active = 'a') => ({ version: 2, rev, active, slots: { a, b } });

module.exports = async function chains(game, check, assert) {
  const evaluate = expression => game.cdp.evaluate(expression);
  const raw = () => evaluate(`localStorage.getItem('${key}')`);
  const put = record => evaluate(`localStorage.setItem('${key}', ${JSON.stringify(JSON.stringify(record))})`);
  const release = () => evaluate('window.releaseFault?.()');
  async function fresh(record) {
    await release();
    await evaluate("localStorage.clear(); localStorage.setItem('venue-marker', 'unchanged')");
    await put(record);
    await game.reload();
  }
  async function select(visitor) {
    await evaluate(`(() => { const el = document.getElementById('visitor');
      el.value = '${visitor}'; el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await game.settle();
  }
  async function view(expected) {
    const current = await game.state();
    const controls = await evaluate(`(() => {
      const get = id => document.getElementById(id);
      const visible = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
      return { visitor: get('visitor').value, redo: !get('redo').disabled,
        notice: visible(get('save-notice')) ? get('save-notice').innerText.trim() : '',
        recover: Boolean(visible(get('use-latest')) && !get('use-latest').disabled) };
    })()`);
    const actual = { ...current, ...controls };
    for (const [name, value] of Object.entries(expected)) {
      assert(actual[name] === value, `Expected ${name}=${value}`, actual);
    }
    return actual;
  }
  async function unchanged(record) {
    const actual = await raw();
    assert(actual === JSON.stringify(record), 'External save bytes changed', { expected: record, actual });
  }
  async function durable(expected) {
    const actual = JSON.parse(await raw());
    function compare(a, b, path) {
      if (b && typeof b === 'object') {
        for (const [name, value] of Object.entries(b)) compare(a?.[name], value, `${path}.${name}`);
      } else assert(a === b, `Expected ${path}=${b}`, actual);
    }
    compare(actual, expected, 'record');
    assert(await evaluate("localStorage.getItem('venue-marker')") === 'unchanged', 'Unrelated storage changed');
    return actual;
  }
  async function conflict(record, expected) {
    await unchanged(record);
    const state = await view({ ...expected, recover: true });
    assert(state.notice, 'Conflict warning missing', state);
    return state;
  }
  async function fault(kind) {
    await evaluate(`(() => {
      const read = Storage.prototype.getItem, write = Storage.prototype.setItem;
      let wrote = false;
      window.releaseFault = () => { Storage.prototype.getItem = read; Storage.prototype.setItem = write; };
      Storage.prototype.getItem = function(k) {
        if (k === '${key}' && ('${kind}' === 'read' || ('${kind}' === 'verify' && wrote)))
          throw new DOMException('unavailable', 'SecurityError');
        return read.call(this, k);
      };
      Storage.prototype.setItem = function(k, v) {
        if (k === '${key}' && '${kind}' === 'silent') return;
        if (k === '${key}' && '${kind}' === 'quota') throw new DOMException('unavailable', 'QuotaExceededError');
        write.call(this, k, v);
        if (k === '${key}') wrote = true;
      };
    })()`);
  }

  await check('Successful write with unreadable verification survives the next move', async () => {
    await fresh(book(5));
    await fault('verify');
    await game.click('east');
    await release();
    await durable(book(6, slot('E')));
    await view({ turn: 1 });
    await game.click('wait');
    await view({ turn: 2, notice: '' });
    return durable(book(7, slot('E.')));
  });

  await check('Terminal no-op preserves external bytes and conflict keeps local redo history', async () => {
    await fresh(book(10, slot('EEE')));
    const other = book(11, slot('EE.'));
    await put(other);
    await game.click('wait');
    await unchanged(other);
    await view({ terminal: 'loss', turn: 3, redo: false });
    await game.click('undo');
    await conflict(other, { turn: 2, redo: true });
    await game.click('redo');
    await conflict(other, { turn: 3, terminal: 'loss', redo: false });
    await game.click('undo');
    await game.click('wait');
    return conflict(other, { turn: 3, terminal: 'active', redo: false });
  });

  await check('A stale in-memory slot repair cannot undo another screen’s repaired progress', async () => {
    const damaged = book(4, slot('EEEE'), slot('E'), 'b');
    await fresh(damaged);
    await unchanged(damaged);
    const newer = book(5, slot('EE'), slot('E'), 'a');
    await put(newer);
    await game.click('wait');
    await view({ visitor: 'b', turn: 2, notice: '' });
    await durable(book(6, slot('EE'), slot('E.'), 'b'));
    await select('a');
    await view({ visitor: 'a', turn: 2, notice: '' });
    return durable(book(7, slot('EE'), slot('E.'), 'a'));
  });

  await check('Equal revision with a divergent cursor protects both dirty visitors as a unit', async () => {
    const initial = book(20, slot('EE', 1));
    await fresh(initial);
    await fault('quota');
    await game.click('redo');
    await select('b');
    await game.click('east');
    await release();
    await unchanged(initial);
    const other = book(20, slot('EE', 0));
    await put(other);
    await game.click('wait');
    await conflict(other, { visitor: 'b', turn: 2 });
    await game.click('use-latest');
    await unchanged(other);
    await view({ visitor: 'a', turn: 0, redo: true, notice: '' });
    await game.click('redo');
    return durable(book(21, slot('EE', 1)));
  });

  await check('Silent drop, unavailable read and quota refusal recover with a remote clean slot', async () => {
    const initial = book(30);
    await fresh(initial);
    await fault('silent');
    await game.click('east');
    await release();
    await fault('read');
    await game.click('wait');
    await release();
    await fault('quota');
    await select('b');
    await release();
    await unchanged(initial);
    const other = book(31, slot(), slot('EE', 1), 'b');
    await put(other);
    await select('a');
    await view({ visitor: 'a', turn: 2, notice: '' });
    await durable(book(32, slot('E.'), slot('EE', 1), 'a'));
    await select('b');
    await view({ visitor: 'b', turn: 1, redo: true, notice: '' });
    return durable(book(33, slot('E.'), slot('EE', 1), 'b'));
  });
};
