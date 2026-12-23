'use strict';

const fs = require('node:fs');
const vm = require('node:vm');

const key = 'mudlight.v2';
const legacyString = 'mudlight-run.attempt.v1';
const legacyArray = 'mudlight-run-voyage';
const html = fs.readFileSync('play/index.html', 'utf8');
const game = fs.readFileSync('play/game.js', 'utf8');
const ui = fs.readFileSync('play/ui.js', 'utf8');
const empty = (mode = 'spring') => ({ mode, route: '', cursor: 0 });
const slot = (mode, route, cursor = route.length) => ({ mode, route, cursor });
const envelope = (rev, active, a, b) => ({ version: 2, rev, active, slots: { a, b } });

function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  const writes = [];
  return {
    data, writes,
    failure: '',
    readFailure: false,
    getItem(name) {
      if (this.readFailure) throw new Error('read unavailable');
      return data.get(name) ?? null;
    },
    setItem(name, value) {
      writes.push([name, value]);
      if (this.failure === 'throw') throw new Error('write unavailable');
      if (this.failure === 'silent') return;
      data.set(name, value);
      if (this.failure === 'unconfirmed') this.readFailure = true;
    },
    saved() { return JSON.parse(data.get(key)); },
  };
}

// Minimal DOM event harness uses the actual HTML IDs and data-action attributes.
// Native focus, browser click synthesis and CSS layout require supervisor QA.
function element(tag = 'div') {
  const events = {};
  return {
    tag, dataset: {}, children: [], disabled: false, hidden: false,
    addEventListener(name, fn) { events[name] = fn; },
    fire(name, event = {}) { events[name]?.(event); },
    click() { if (!this.disabled) this.fire('click'); },
    replaceChildren(...children) { this.children = children; },
    setAttribute(name, value) { this[name] = value; },
    closest(selector) { return selector === this.tag ? this : null; },
  };
}

function open(store) {
  const elements = {};
  const controls = [];
  for (const match of html.matchAll(/<(\w+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)) {
    const [, tag, attrs, id] = match;
    const node = elements[id] = element(tag);
    node.hidden = /\bhidden\b/.test(attrs);
    const action = attrs.match(/data-action="([^"]+)"/);
    if (action) {
      node.dataset.action = action[1];
      controls.push(node);
    }
  }
  const document = element();
  document.getElementById = id => elements[id];
  document.querySelectorAll = () => controls;
  document.createElement = tag => element(tag);
  const context = vm.createContext({ document, localStorage: store });
  vm.runInContext(game, context);
  vm.runInContext(ui, context);
  return {
    elements, controls,
    click(id) { elements[id].click(); },
    change(id, value) {
      elements[id].value = value;
      elements[id].fire('change');
    },
    key(key, target = 'board', extra = {}) {
      const event = { key, target: elements[target], preventDefault() { this.defaultPrevented = true; }, ...extra };
      document.fire('keydown', event);
      return event.defaultPrevented || false;
    },
    play(route) {
      const ids = { N: 'north', S: 'south', E: 'east', W: 'west', '.': 'wait' };
      for (const action of route) this.click(ids[action]);
    },
    shown(id) { return elements[id].textContent; },
    warning() { return !elements['save-notice'].hidden; },
  };
}

module.exports = { key, legacyString, legacyArray, empty, slot, envelope, storage, open };
