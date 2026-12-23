const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const result = { ok: false, checks: [], screenshots: [] };
const actionIds = ['north', 'south', 'east', 'west', 'wait', 'restart', 'undo'];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function assert(condition, message, evidence) {
  if (!condition) {
    const error = new Error(message);
    error.evidence = evidence;
    throw error;
  }
}

async function until(operation, timeout, description) {
  const deadline = Date.now() + timeout;
  let lastError;
  do {
    try {
      const value = await operation();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await pause(50);
  } while (Date.now() < deadline);
  throw new Error(`Timed out waiting for ${description}${lastError ? ` (${lastError.message})` : ''}`);
}

async function locateEdge() {
  const roots = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA];
  for (const root of roots.filter(Boolean)) {
    const candidate = path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe');
    try {
      await fs.access(candidate);
      return candidate;
    } catch { /* Try the next standard installation directory. */ }
  }
  throw new Error('Microsoft Edge was not found in a standard installation directory.');
}

class DevTools {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      const request = this.pending.get(message.id);
      if (!request) return;
      this.pending.delete(message.id);
      clearTimeout(request.timer);
      if (message.error) request.reject(new Error(`${request.method}: ${message.error.message}`));
      else request.resolve(message.result);
    });
    socket.addEventListener('close', () => {
      for (const request of this.pending.values()) {
        clearTimeout(request.timer);
        request.reject(new Error(`DevTools closed during ${request.method}`));
      }
      this.pending.clear();
    });
  }

  static async open(url) {
    const parsed = new URL(url);
    assert(parsed.protocol === 'ws:' && parsed.hostname === '127.0.0.1', 'Expected a loopback DevTools endpoint');
    const socket = new WebSocket(url);
    try {
      await until(() => socket.readyState === WebSocket.OPEN, 5000, 'DevTools WebSocket');
      return new DevTools(socket);
    } catch (error) {
      socket.close();
      throw error;
    }
  }

  send(method, params = {}, timeout = 5000) {
    return new Promise((resolve, reject) => {
      if (this.socket.readyState !== WebSocket.OPEN) {
        reject(new Error(`DevTools unavailable during ${method}`));
        return;
      }
      const id = ++this.nextId;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`DevTools command timed out: ${method}`));
      }, timeout);
      this.pending.set(id, { method, resolve, reject, timer });
      try {
        this.socket.send(JSON.stringify({ id, method, params }));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  async evaluate(expression) {
    const response = await this.send('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true,
    });
    if (response.exceptionDetails) {
      throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
    }
    return response.result.value;
  }

  close() {
    this.socket.close();
  }
}

function terminal(text) {
  if (/\b(?:lost|lose|loss|defeat(?:ed)?|failed|wreck(?:ed)?|sunk|sank|grounded|aground|stranded|crash(?:ed)?|game over)\b/i.test(text)) return 'loss';
  if (/\b(?:won|victory|success(?:ful)?|escaped|delivered|completed|triumphed)\b|\byou win\b|^\s*win\b/i.test(text)) return 'win';
  return 'active';
}

function lampState(text) {
  if (text.toLowerCase() === 'ashore') return false;
  if (/\b(?:not\s+(?:yet\s+)?(?:lit|on|found|collected|acquired|obtained|held|carried|secured|aboard|picked\s+up)|off|unlit|missing|dark|empty|no|absent|needed|waiting|uncollected|none|searching|0)\b|[✗✕×❌]/i.test(text)) return false;
  if (/\b(?:lit|on|collected|carrying|carried|obtained|acquired|yes|secured|got|found|loaded|aboard|held|picked\s+up|have|has|1)\b|[✓✔✅]/i.test(text)) return true;
  return null;
}

class Game {
  constructor(cdp, url, screenshots) {
    this.cdp = cdp;
    this.url = url;
    this.screenshots = screenshots;
  }

  async dimensions(width, height) {
    await this.cdp.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: false,
    });
    await this.settle();
  }

  async settle() {
    await pause(80);
  }

  async ready() {
    await until(() => this.cdp.evaluate(`document.readyState === 'complete' && !!document.querySelector('#turn') && !!document.querySelector('#board .boat')`), 5000, 'game UI');
    await this.settle();
  }

  async open() {
    const navigation = await this.cdp.send('Page.navigate', { url: this.url });
    assert(!navigation.errorText, 'Unable to open local game', navigation);
    await this.ready();
  }

  async reload() {
    const before = await this.cdp.evaluate('performance.timeOrigin');
    await this.cdp.send('Page.reload', { ignoreCache: true });
    await until(async () => await this.cdp.evaluate('performance.timeOrigin') !== before, 5000, 'replacement document');
    await this.ready();
    return this.state();
  }

  async state() {
    const snapshot = await this.cdp.evaluate(`(() => {
      const text = id => document.querySelector(id)?.textContent.trim() ?? '';
      const chart = document.querySelector('#board');
      const board = chart?.getBoundingClientRect();
      const boats = [...document.querySelectorAll('#board .boat')];
      const boat = boats[0]?.getBoundingClientRect();
      const mode = document.querySelector('#mode');
      const undo = document.querySelector('#undo');
      return {
        turnText: text('#turn'), lampText: text('#lamp'), status: text('#status'),
        mode: mode?.value, boatCount: boats.length,
        tile: [...chart.children].indexOf(boats[0]),
        phase: document.querySelector('#tide [aria-current="step"]')?.textContent.trim(),
        position: board && boat && boat.width > 0 && boat.height > 0 ?
          { x: Math.round(boat.x + boat.width / 2 - board.x), y: Math.round(boat.y + boat.height / 2 - board.y) } : null,
        undoDisabled: undo?.disabled ?? null,
        viewport: { width: innerWidth, height: innerHeight, scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) },
      };
    })()`);
    const turn = snapshot.turnText.match(/\d+/);
    return { ...snapshot, turn: turn ? Number(turn[0]) : null, lamp: lampState(snapshot.lampText), terminal: terminal(snapshot.status) };
  }

  async controls() {
    return this.cdp.evaluate(`(() => {
      const ids = ${JSON.stringify(actionIds)};
      const buttons = Object.fromEntries(ids.map(id => {
        const node = document.getElementById(id);
        const rect = node?.getBoundingClientRect();
        return [id, !!node && node.tagName === 'BUTTON' && !!rect?.width && !!rect?.height && getComputedStyle(node).visibility === 'visible'];
      }));
      const select = document.querySelector('#mode');
      return { buttons, select: select?.tagName, options: [...(select?.options || [])].map(option => option.value), hud: ['#turn', '#lamp', '#status'].map(id => !!document.querySelector(id)) };
    })()`);
  }

  async click(id) {
    const point = await this.cdp.evaluate(`(() => {
      const node = document.getElementById(${JSON.stringify(id)});
      if (!node) return null;
      node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const rect = node.getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, width: rect.width, height: rect.height };
    })()`);
    assert(point?.width > 0 && point?.height > 0, `Action #${id} is missing or invisible`, point);
    await this.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
    await this.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
    await this.settle();
    return this.state();
  }

  async focus(id) {
    const expression = id ? `document.getElementById(${JSON.stringify(id)}).focus()` : 'document.activeElement?.blur()';
    await this.cdp.evaluate(expression);
  }

  async key(key, { focused = false, repeats = 0 } = {}) {
    if (!focused) await this.focus(null);
    const virtualCodes = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, ' ': 32 };
    const options = { key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: virtualCodes[key], nativeVirtualKeyCode: virtualCodes[key] };
    const down = key === ' ' ? { type: 'keyDown', text: ' ', unmodifiedText: ' ' } : { type: 'rawKeyDown' };
    await this.cdp.send('Input.dispatchKeyEvent', { ...down, ...options, autoRepeat: false });
    for (let index = 0; index < repeats; index++) {
      await this.cdp.send('Input.dispatchKeyEvent', { ...down, ...options, autoRepeat: true });
    }
    await this.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...options });
    await this.settle();
    return this.state();
  }

  async select(mode) {
    const options = await this.cdp.evaluate(`(() => {
      const select = document.getElementById('mode');
      select.focus();
      return { current: select.selectedIndex, options: [...select.options].map(option => option.value) };
    })()`);
    const destination = options.options.indexOf(mode);
    assert(destination >= 0, `Mode ${mode} is unavailable`, options);
    const direction = destination > options.current ? 'ArrowDown' : 'ArrowUp';
    for (let index = 0; index < Math.abs(destination - options.current); index++) {
      await this.key(direction, { focused: true });
    }
    await this.focus(null);
    return this.state();
  }

  async screenshot(name) {
    if (!this.screenshots) return;
    await fs.mkdir(this.screenshots, { recursive: true });
    const image = await this.cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const file = path.resolve(this.screenshots, `${name}.png`);
    await fs.writeFile(file, Buffer.from(image.data, 'base64'));
    result.screenshots.push(file);
  }
}

function expectState(state, expected, message) {
  for (const [field, value] of Object.entries(expected)) {
    assert(state[field] === value, `${message}: expected ${field}=${value}, observed ${state[field]}`, state);
  }
  assert(state.boatCount === 1 && state.position, `${message}: expected one visible boat`, state);
  return state;
}

function atPosition(a, b) {
  return a.position && b.position && Math.abs(a.position.x - b.position.x) <= 2 && Math.abs(a.position.y - b.position.y) <= 2;
}

// Compare the rendered marker and highlighted phase with the reference chart.
function expectRoute(state, coordinates, levels) {
  const [x, y] = coordinates[state.turn];
  expectState(state, {tile: 9 * y + x, phase: String(levels[state.turn % 4])}, 'Chart and tide');
}

function sameState(state, previous, message) {
  expectState(state, { turn: previous.turn, mode: previous.mode, lamp: previous.lamp, terminal: previous.terminal }, message);
  assert(atPosition(state, previous), `${message}: boat position changed`, { previous, state });
}

function expectViewport(state, width, height) {
  assert(state.viewport.width === width && state.viewport.height === height, 'Unexpected browser viewport', state.viewport);
  assert(state.viewport.scrollWidth <= width + 1, 'Page has horizontal overflow', state.viewport);
}

async function check(name, operation) {
  try {
    const evidence = await operation();
    result.checks.push({ name, ok: true, evidence });
  } catch (error) {
    result.checks.push({ name, ok: false, error: error.message, evidence: error.evidence });
  }
}

async function fresh(game, mode) {
  const current = await game.state();
  if (current.mode !== mode) await game.select(mode);
  return expectState(await game.click('restart'), { mode, turn: 0, lamp: false, terminal: 'active' }, `${mode} restart`);
}

async function exercise(game) {
  await check('Desktop controls and starting state', async () => {
    const controls = await game.controls();
    assert(Object.values(controls.buttons).every(Boolean) && controls.select === 'SELECT' && controls.hud.every(Boolean), 'Required visible controls or HUD are missing', controls);
    assert(['spring', 'neap'].every(mode => controls.options.includes(mode)), 'Both modes are required', controls);
    const state = expectState(await game.state(), { turn: 0, lamp: false, terminal: 'active' }, 'Initial state');
    expectViewport(state, 1280, 900);
    await game.screenshot('desktop-start');
    return { controls, state };
  });

  await check('Spring route, terminal reload, win undo and restart', async () => {
    const start = await fresh(game, 'spring');
    const actions = ['east', 'ArrowRight', 'wait', ' ', 'wait', 'east', 'ArrowRight', 'east', 'ArrowRight', 'south', 'ArrowDown', 'south', 'ArrowDown'];
    const path = [[1,1],[2,1],[3,1],[3,1],[3,1],[3,1],[4,1],[5,1],[6,1],[7,1],[7,2],[7,3],[7,4],[7,5]];
    const states = [];
    for (const action of actions) {
      const turn = states.length + 1;
      const state = action.startsWith('Arrow') || action === ' ' ? await game.key(action) : await game.click(action);
      expectState(state, { turn, mode: 'spring', lamp: turn >= 9, terminal: turn === 13 ? 'win' : 'active' }, `Spring action ${turn}`);
      expectRoute(state, path, [0, 1, 3, 1]);
      if (turn === 1) assert(!atPosition(start, state), 'East did not move the boat', { start, state });
      states.push(state);
    }
    const won = states[12];
    await game.screenshot('desktop-spring-win');
    const restored = await game.reload();
    sameState(restored, won, 'Reload after win');
    const undone = await game.click('undo');
    sameState(undone, states[11], 'Undo after reload of win');
    sameState(await game.click('south'), won, 'Re-enter victory after undo');
    const restarted = await game.click('restart');
    sameState(restarted, start, 'Restart from victory');
    sameState(await game.click('undo'), restarted, 'Undo after restart must preserve the reset');
    return { lampAcquired: states[8], won, restored, undone, restarted };
  });

  await check('Spring loss, undo and persistent undo stack', async () => {
    const start = await fresh(game, 'spring');
    const first = expectState(await game.click('east'), { turn: 1, terminal: 'active' }, 'First east');
    const second = expectState(await game.key('ArrowRight'), { turn: 2, terminal: 'active' }, 'Second east');
    const lost = expectState(await game.click('east'), { turn: 3, terminal: 'loss' }, 'Third east should lose');
    const restored = await game.reload();
    sameState(restored, lost, 'Reload after loss');
    const undone = await game.click('undo');
    sameState(undone, second, 'Undo after loss');
    sameState(await game.reload(), second, 'Reload after undo');
    const prior = await game.click('undo');
    sameState(prior, first, 'Older undo entry survived reload');
    sameState(await game.click('undo'), start, 'Undo back to turn zero');
    sameState(await game.click('undo'), start, 'Undo on empty history');
    return { lost, restored, undone, prior };
  });

  await check('Keyboard repeat and focused button activation', async () => {
    const start = await fresh(game, 'spring');
    const singleEast = expectState(await game.key('ArrowRight', { repeats: 2 }), { turn: 1, terminal: 'active' }, 'Held east key');
    assert(!atPosition(start, singleEast), 'Held east key did not move the boat', { start, singleEast });
    const secondEast = expectState(await game.key('ArrowRight'), { turn: 2, terminal: 'active' }, 'New east press');
    const singleWait = expectState(await game.key(' ', { repeats: 2 }), { turn: 3, terminal: 'active' }, 'Held space key');
    assert(atPosition(secondEast, singleWait), 'Waiting moved the boat', { secondEast, singleWait });
    await fresh(game, 'spring');
    await game.focus('east');
    const focusedEast = expectState(await game.key(' ', { focused: true }), { turn: 1, terminal: 'active' }, 'Space on focused east button');
    sameState(focusedEast, singleEast, 'Focused east activated exactly once');
    await game.focus('undo');
    const focusedUndo = await game.key(' ', { focused: true });
    sameState(focusedUndo, start, 'Space on focused undo button');
    return { singleEast, secondEast, singleWait, focusedEast, focusedUndo };
  });

  await check('Reload over lamp pickup, rewind, branch and reload again', async () => {
    await fresh(game, 'spring');
    for (const key of 'EE...EEE') await game.click(key === 'E' ? 'east' : 'wait');
    const beforeLamp = expectState(await game.state(), {turn: 8, lamp: false}, 'Before lamp');
    await game.click('east');
    expectState(await game.reload(), {turn: 9, lamp: true}, 'Lamp retained');
    sameState(await game.click('undo'), beforeLamp, 'Undo lamp acquisition');
    const branched = expectState(await game.click('wait'), {turn: 9, lamp: false}, 'Alternate action');
    sameState(await game.reload(), branched, 'Save alternate action');
    sameState(await game.click('undo'), beforeLamp, 'Undo alternate action');
    return {beforeLamp, branched};
  });

  await check('West button and ArrowLeft perform the same action', async () => {
    await fresh(game, 'spring');
    await game.click('east');
    const button = expectState(await game.click('west'), { turn: 2 }, 'West button');
    await fresh(game, 'spring');
    await game.click('east');
    const keyboard = await game.key('ArrowLeft');
    sameState(keyboard, button, 'ArrowLeft and west button');
    return { button, keyboard };
  });

  await check('Mode reset, narrow layout and neap victory', async () => {
    await fresh(game, 'spring');
    await game.click('east');
    const selected = expectState(await game.select('neap'), { mode: 'neap', turn: 0, lamp: false, terminal: 'active' }, 'Change from spring to neap');
    sameState(await game.click('undo'), selected, 'Mode change clears history');
    await game.dimensions(375, 760);
    const start = await game.state();
    expectViewport(start, 375, 760);
    await game.screenshot('narrow-neap-start');
    const actions = ['east', 'ArrowRight', 'south', 'ArrowDown', 'east', 'ArrowRight', 'east', 'ArrowRight', 'north', 'ArrowUp', 'south', 'ArrowDown', 'south', 'ArrowDown'];
    const path = [[1,1],[2,1],[3,1],[3,2],[3,3],[4,3],[5,3],[6,3],[7,3],[7,2],[7,1],[7,2],[7,3],[7,4],[7,5]];
    const states = [];
    for (const action of actions) {
      const turn = states.length + 1;
      const state = action.startsWith('Arrow') ? await game.key(action) : await game.click(action);
      expectState(state, { turn, mode: 'neap', lamp: turn >= 10, terminal: turn === 14 ? 'win' : 'active' }, `Neap action ${turn}`);
      expectRoute(state, path, [1, 1, 2, 1]);
      expectViewport(state, 375, 760);
      states.push(state);
    }
    const won = expectState(states[13], { lamp: true }, 'Neap victory with lamp');
    await game.screenshot('narrow-neap-win');
    sameState(await game.reload(), won, 'Neap victory reload preserves mode and state');
    sameState(await game.click('undo'), states[12], 'Undo after neap victory');
    const restarted = await game.click('restart');
    sameState(restarted, start, 'Restart preserves neap mode and clears progress');
    sameState(await game.click('undo'), restarted, 'Neap restart clears history');
    await game.click('east');
    const spring = expectState(await game.select('spring'), { mode: 'spring', turn: 0, lamp: false, terminal: 'active' }, 'Change back to spring');
    sameState(await game.click('undo'), spring, 'Switch back erases history');
    return { selected, narrowStart: start, won, restarted, spring };
  });

  await check('Corrupt local record and unavailable storage', async () => {
    await fresh(game, 'spring');
    await game.click('east');
    await game.cdp.evaluate(`(() => {
      const keys = Object.keys(localStorage);
      if (!keys.length) throw Error('No saved record after one move');
      for (const key of keys) localStorage.setItem(key, '{broken');
    })()`);
    expectState(await game.reload(), {turn: 0, lamp: false, terminal: 'active'}, 'Malformed save');
    // Preserve the actual serialization format while appending a move after a loss.
    await game.click('east');
    await game.cdp.evaluate(`(() => {
      const key = localStorage.key(0);
      const saved = JSON.parse(localStorage.getItem(key));
      saved.mode = 'spring';
      saved.actions = Array.isArray(saved.actions) ? [...'EEEE'] : 'EEEE';
      localStorage.setItem(key, JSON.stringify(saved));
    })()`);
    expectState(await game.reload(), {turn: 0, lamp: false, terminal: 'active'}, 'Impossible post-loss move');
    await game.cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: "Object.defineProperty(window, 'localStorage', { get(){ throw new DOMException('Blocked', 'SecurityError'); } });",
    });
    expectState(await game.reload(), {turn: 0}, 'Storage blocked');
    const moved = expectState(await game.click('east'), {turn: 1}, 'In-memory play');
    const notice = await game.cdp.evaluate('document.body.innerText');
    assert(/sav|memory|session|storag|persist|reload/i.test(notice), 'Missing visible storage notice', notice);
    return {moved, notice: notice.slice(-400)};
  });
}

async function main(suite = exercise, Page = Game) {
  let profile, child, cdp;
  try {
    const [play, screenshotDirectory] = process.argv.slice(2);
    assert(play, 'Usage: node browser.cjs path/to/play [screenshot-directory]');
    const gameFile = path.resolve(play, 'index.html');
    await fs.access(gameFile);
    const edge = await locateEdge();
    const tempRoot = await fs.realpath(os.tmpdir());
    profile = await fs.mkdtemp(path.join(tempRoot, 'studio-v2-browser-'));
    child = spawn(edge, [
      '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      '--disable-component-update', '--disable-sync', '--disable-extensions', '--disable-default-apps',
      '--disable-features=Translate,msEdgeShoppingAssistant', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
      '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
      '--window-size=1280,900', 'about:blank',
    ], { windowsHide: true, stdio: 'ignore' });
    let spawnError;
    child.on('error', error => { spawnError = error; });
    const portFile = path.join(profile, 'DevToolsActivePort');
    const port = await until(async () => {
      if (spawnError) throw spawnError;
      const contents = await fs.readFile(portFile, 'utf8');
      const value = Number(contents.split(/\r?\n/)[0]);
      return Number.isInteger(value) && value > 0 && value < 65536 && value;
    }, 10000, 'Edge local debugging port');
    const url = `http://127.0.0.1:${port}/json/list`;
    const target = await until(async () => {
      const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
      return (await response.json()).find(item => item.type === 'page' && item.webSocketDebuggerUrl);
    }, 5000, 'local page target');
    cdp = await DevTools.open(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Page.bringToFront');
    await cdp.send('Network.enable');
    await cdp.send('Network.setBlockedURLs', { urls: ['http://*', 'https://*', 'ws://*', 'wss://*', 'ftp://*'] });
    const game = new Page(cdp, pathToFileURL(gameFile).href, screenshotDirectory);
    await game.dimensions(1280, 900);
    await game.open();
    await suite(game, check, assert);
    result.ok = result.checks.length > 0 && result.checks.every(item => item.ok);
  } catch (error) {
    result.setupError = error.message;
    if (error.evidence) result.setupEvidence = error.evidence;
  } finally {
    if (cdp) {
      try { await cdp.send('Browser.close', {}, 2000); } catch { /* Browser may close before acknowledging. */ }
      cdp.close();
    }
    if (child && child.pid && child.exitCode === null && child.signalCode === null) {
      try { await until(() => child.exitCode !== null || child.signalCode !== null, 2000, 'Edge exit'); }
      catch { child.kill(); }
    }
    if (profile) {
      try {
        const resolved = await fs.realpath(profile);
        const tempRoot = await fs.realpath(os.tmpdir());
        assert(path.dirname(resolved) === tempRoot && path.basename(resolved).startsWith('studio-v2-browser-'), 'Unexpected temporary profile path');
        await fs.rm(resolved, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
      }
      catch (error) { result.cleanupError = error.message; result.ok = false; }
    }
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    process.exitCode = result.ok ? 0 : 1;
  }
}

if (require.main === module) main();
module.exports = { main, Game };
