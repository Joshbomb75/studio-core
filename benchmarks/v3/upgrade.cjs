'use strict';

// Diagnostic 3.1. Can an interruption at the old/new format boundary orphan visitor A?
const current = 'mudlight.v2';
const preferred = 'mudlight-run.attempt.v1';
const fallback = 'mudlight-run-voyage';
const route = 'EE...EEEE';

module.exports = async function upgrade(game, check, assert) {
  const evaluate = expression => game.cdp.evaluate(expression);
  const read = key => evaluate(`localStorage.getItem(${JSON.stringify(key)})`);
  async function select(value) {
    await evaluate(`(() => {
      const visitor = document.querySelector('#visitor');
      visitor.value = '${value}';
      visitor.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await game.settle();
  }
  for (const source of [preferred, fallback]) {
    for (const blocked of [null, current, source]) {
      const label = source === preferred ? 'string' : 'array';
      await check(label + ' migration / ' + (blocked || 'no fault'), async () => {
        const legacy = JSON.stringify({
          version: 1, mode: 'spring', actions: source === preferred ? route : [...route],
        });
        await evaluate(`localStorage.clear(); localStorage.setItem('${source}', ${JSON.stringify(legacy)})`);
        // Only the one loading document sees the failure. All keys are readable again
        // before B takes a turn. Restoring read access performs no writes.
        const fault = await game.cdp.send('Page.addScriptToEvaluateOnNewDocument', {
          source: `(() => {
            const get = Storage.prototype.getItem;
            window.reconnect = () => { Storage.prototype.getItem = get; };
            Storage.prototype.getItem = function(k) {
              if (k === ${JSON.stringify(blocked)}) throw new DOMException('Unavailable', 'SecurityError');
              return get.call(this, k);
            };
          })()`,
        });
        try {
          await game.reload();
          await evaluate('window.reconnect()');
        } finally {
          await game.cdp.send('Page.removeScriptToEvaluateOnNewDocument', {identifier: fault.identifier});
        }
        const before = await read(current);
        await select('b');
        await game.click('east');
        const B = await game.state();
        assert(B.turn === 1, 'Cannot keep playing as B', B);
        const warning = await evaluate(`(() => {
          const note = document.getElementById('save-notice');
          return note && note.getClientRects().length ? note.innerText.trim() : '';
        })()`);
        const after = await read(current);
        assert(await read(source) === legacy, 'Legacy source changed');
        await game.reload();
        await select('a');
        const A = await game.state();
        const evidence = { before, after, warning, turnAfterReload: A.turn, lampAfterReload: A.lamp };
        assert(A.turn === 9 && A.lamp, 'A lost the imported voyage after B played', evidence);
        if (!after || JSON.parse(after).slots.b.route !== 'E') {
          assert(blocked && warning, 'B progress neither saved nor warned', evidence);
        }
        return evidence;
      });
    }
  }
};
