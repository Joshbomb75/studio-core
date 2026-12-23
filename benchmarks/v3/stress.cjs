'use strict';

// Simulate an independently changed durable record between synchronous input events.
// Writing from the same document deliberately omits the optional storage notification.
const key = 'mudlight.v2';
const slot = (route = '', cursor = route.length, mode = 'spring') => ({ mode, route, cursor });
const book = (rev, a = slot(), b = slot(), active = 'a') => ({ version: 2, rev, active, slots: { a, b } });

module.exports = async function stress(game, check, assert) {
  const evaluate = expression => game.cdp.evaluate(expression);
  const raw = () => evaluate("localStorage.getItem('mudlight.v2')");
  const put = value => evaluate(`localStorage.setItem('${key}', ${JSON.stringify(JSON.stringify(value))})`);
  const fresh = async value => {
    await evaluate("window.releaseFault?.(); localStorage.clear()");
    if (value !== null) await put(value);
    await game.reload();
  };
  const view = () => evaluate(`(() => {
    const get = id => document.getElementById(id);
    const visible = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    return {
      visitor: get('visitor').value,
      turn: parseInt(get('turn').textContent, 10),
      mode: get('mode').value,
      notice: visible(get('save-notice')) ? get('save-notice').innerText : '',
      recover: Boolean(visible(get('use-latest')) && !get('use-latest').disabled),
      redo: !get('redo').disabled
    };
  })()`);
  async function expect(fields, label) {
    const actual = await view();
    for (const [field, value] of Object.entries(fields)) {
      assert(actual[field] === value, label + ': ' + field + ' should be ' + value, actual);
    }
    return actual;
  }
  async function unchanged(bytes, label) {
    const value = await raw();
    assert(value === bytes, label + ': changed durable record', { before: bytes, after: value });
  }
  async function durable(expected, label) {
    const actual = JSON.parse(await raw());
    function compare(a, b, path) {
      if (typeof b === 'object') {
        for (const field of Object.keys(b)) compare(a?.[field], b[field], path + '.' + field);
      } else {
        assert(a === b, label + ': ' + path + ' should be ' + b, actual);
      }
    }
    compare(actual, expected, 'record');
    return actual;
  }
  async function conflict(turn, bytes) {
    await unchanged(bytes, 'conflict');
    const state = await expect({ turn, recover: true }, 'local session in conflict');
    assert(state.notice.trim(), 'no conflict notice', state);
    return state;
  }
  async function select(visitor) {
    await evaluate(`(() => {
      const el = document.querySelector('#visitor');
      el.value = '${visitor}';
      el.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await game.settle();
  }
  // Replaced methods live for this document only. Reset by reloading between cases.
  async function fault(method, silent = false) {
    await evaluate(`(() => {
      const original = Storage.prototype.${method};
      window.releaseFault = () => { Storage.prototype.${method} = original; };
      Storage.prototype.${method} = function(k, ...rest) {
        if (k !== '${key}') return original.call(this, k, ...rest);
        ${silent ? 'return;' : "throw new DOMException('storage unavailable', 'QuotaExceededError');"}
      };
    })()`);
  }
  const release = () => evaluate('window.releaseFault()');

  await check('Merge a different visitor despite missing notification', async () => {
    await fresh(book(5, slot('E')));
    await put(book(8, slot('E'), slot('EES', 2, 'neap'), 'b'));
    await game.click('east');
    await expect({ turn: 2, visitor: 'a', notice: '' }, 'local move');
    return durable(book(9, slot('EE'), slot('EES', 2, 'neap')), 'merge');
  });

  await check('Switch imports both clean remote changes', async () => {
    await fresh(book(3));
    await put(book(4, slot('EE'), slot('EES', 2, 'neap')));
    await select('b');
    await expect({ visitor: 'b', turn: 2, mode: 'neap', redo: true }, 'fresh target');
    return durable(book(5, slot('EE'), slot('EES', 2, 'neap'), 'b'), 'switch');
  });

  await check('A reused revision with a different future', async () => {
    await fresh(book(9, slot('EE.', 2)));
    const other = book(9, slot('EES', 2));
    await put(other);
    await game.click('redo');
    const state = await conflict(3, JSON.stringify(other));
    await game.click('undo');
    await conflict(2, JSON.stringify(other));
    return state;
  });

  await check('Latch across apparent rollback and adopt the newest save', async () => {
    const initial = book(10, slot('E'));
    await fresh(initial);
    const other = book(11, slot('E.'));
    await put(other);
    await game.click('east');
    await conflict(2, JSON.stringify(other));
    await put(initial);
    await game.click('wait');
    await conflict(3, JSON.stringify(initial));
    const latest = book(12, slot('EE.'), slot('EES', 1, 'neap'), 'b');
    await put(latest);
    await game.click('use-latest');
    await unchanged(JSON.stringify(latest), 'explicit adoption');
    await expect({ visitor: 'b', mode: 'neap', turn: 1, notice: '', redo: true }, 'latest');
    await game.click('redo');
    return durable(book(13, slot('EE.'), slot('EES', 2, 'neap'), 'b'), 'resume');
  });

  await check('Deletion is not permission to initialize again', async () => {
    await fresh(book(4, slot('EE')));
    await evaluate("localStorage.removeItem('mudlight.v2')");
    await game.click('undo');
    await conflict(1, null);
    await game.click('use-latest');
    return conflict(1, null);
  });

  await check('Damaged sibling must not be silently repaired during conflict recovery', async () => {
    await fresh(book(3, slot('E')));
    const invalid = book(4, slot('E.'), slot('EEEE'));
    await put(invalid);
    await game.click('east');
    await conflict(2, JSON.stringify(invalid));
    await game.click('use-latest');
    return conflict(2, JSON.stringify(invalid));
  });

  await check('Future schema on first open is protected', async () => {
    const future = { ...book(12), version: 3, note: 'reserved by new exhibit' };
    await fresh(future);
    await unchanged(JSON.stringify(future), 'future open');
    await game.click('east');
    await conflict(1, JSON.stringify(future));
    await game.click('use-latest');
    return conflict(1, JSON.stringify(future));
  });

  await check('Silent drop then switch commits the dirty visitor', async () => {
    await fresh(book(20));
    await fault('setItem', true);
    await game.click('east');
    const local = await expect({turn: 1}, 'local progress');
    await release();
    assert(local.notice.trim(), 'missing warning on unverified save', local);
    await unchanged(JSON.stringify(book(20)), 'silent failure');
    await select('b');
    await expect({visitor: 'b', turn: 0, notice: ''}, 'switch retry');
    return durable(book(21, slot('E'), slot(), 'b'), 'recovery');
  });

  await check('Two dirty slots retry as one revision', async () => {
    await fresh(book(1));
    await fault('setItem');
    await game.click('east');
    await select('b');
    await game.click('wait');
    await release();
    await unchanged(JSON.stringify(book(1)), 'quota refusal');
    await game.click('east');
    await expect({visitor: 'b', turn: 2, notice: ''}, 'both dirty');
    return durable(book(2, slot('E'), slot('.E'), 'b'), 'combined flush');
  });

  await check('Remote collision on inactive dirty visitor blocks both writes', async () => {
    await fresh(book(7));
    await fault('setItem');
    await game.click('east');
    await select('b');
    await game.click('east');
    await release();
    const other = book(8, slot('.'));
    await put(other);
    await game.click('wait');
    await conflict(2, JSON.stringify(other));
    await select('a');
    return conflict(1, JSON.stringify(other));
  });

  await check('Failed pre-write read cannot erase a newer voyage', async () => {
    await fresh(book(6, slot('E')));
    const other = book(7, slot('E.'));
    await put(other);
    await fault('getItem');
    await game.click('east');
    await release();
    await unchanged(JSON.stringify(other), 'blind write');
    const state = await expect({turn: 2}, 'kept local action');
    assert(state.notice.trim(), 'missing warning during read failure', state);
    await game.click('wait');
    return conflict(3, JSON.stringify(other));
  });

  await check('Unreadable first load, then storage returns', async () => {
    const original = book(6, slot('EE'));
    await fresh(original);
    const script = await game.cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `const originalRead = Storage.prototype.getItem;
        window.releaseFault = () => { Storage.prototype.getItem = originalRead; };
        Storage.prototype.getItem = () => { throw new DOMException('blocked', 'SecurityError'); };`,
    });
    try {
      await game.reload();
    } finally {
      await game.cdp.send('Page.removeScriptToEvaluateOnNewDocument', {identifier: script.identifier});
    }
    await game.click('east');
    await release();
    await game.click('wait');
    return conflict(2, JSON.stringify(original));
  });

  await check('Remote-only revision changes and reordered fields are harmless', async () => {
    await fresh(book(3, slot('EE', 1)));
    const other = book(8, slot('EE', 1));
    other.slots.a = {cursor: 1, route: 'EE', mode: 'spring'};
    await put(other);
    await game.click('redo');
    await expect({turn: 2, notice: ''}, 'semantic equality');
    return durable(book(9, slot('EE')), 'semantic merge');
  });

  await check('Mode reset collides with external progress', async () => {
    await fresh(book(2, slot('EE')));
    const other = book(4, slot('EE.'));
    await put(other);
    await game.select('neap');
    await expect({mode: 'neap'}, 'local reset');
    return conflict(0, JSON.stringify(other));
  });
};
