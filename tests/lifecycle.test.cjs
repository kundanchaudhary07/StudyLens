const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class EventTargetStub {
  listeners = new Map();

  addEventListener(type, listener) {
    const items = this.listeners.get(type) || new Set();
    items.add(listener);
    this.listeners.set(type, items);
  }

  addListener(listener) {
    this.addEventListener('disconnect', listener);
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type) {
    for (const listener of this.listeners.get(type) || []) listener();
  }
}

test('invalidated extension port triggers idempotent content cleanup', async () => {
  const document = new EventTargetStub();
  document.documentElement = { removed: [], removeAttribute(name) { this.removed.push(name); } };
  const card = { removed: [], removeAttribute(name) { this.removed.push(name); } };
  const injected = [{ removed: false, remove() { this.removed = true; } }];
  document.querySelectorAll = selector => selector.startsWith('[data-sl-checked')
    ? [card]
    : selector.startsWith('#studylens-feed') ? injected : [];
  const window = new EventTargetStub();
  const port = new EventTargetStub();
  port.onDisconnect = new EventTargetStub();
  port.disconnect = () => {};
  let messageListener;
  const runtime = {
    id: 'studylens-id',
    getURL: file => `chrome-extension://studylens-id/${file}`,
    connect: () => port,
    onMessage: {
      addListener: listener => { messageListener = listener; },
      removeListener: listener => { if (messageListener === listener) messageListener = null; }
    },
    sendMessage: async () => null
  };
  const context = vm.createContext({
    chrome: { runtime },
    document,
    window,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    requestAnimationFrame: callback => setTimeout(callback, 0),
    cancelAnimationFrame: clearTimeout,
    console
  });

  vm.runInContext(fs.readFileSync('content.js', 'utf8'), context);
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(typeof messageListener, 'function');
  assert.equal(document.listeners.get('visibilitychange')?.size, 1);
  assert.equal(window.listeners.get('pageshow')?.size, 1);

  runtime.id = undefined;
  port.onDisconnect.dispatch('disconnect');

  assert.equal(messageListener, null);
  assert.equal(document.listeners.get('visibilitychange')?.size || 0, 0);
  assert.equal(window.listeners.get('pageshow')?.size || 0, 0);
  assert(document.documentElement.removed.includes('data-sl'));
  assert(card.removed.includes('data-sl-hidden'));
  assert(card.removed.includes('data-sl-checked'));
  assert.equal(injected[0].removed, true);

  document.dispatch('visibilitychange');
  port.onDisconnect.dispatch('disconnect');
  assert.equal(document.documentElement.removed.filter(name => name === 'data-sl').length, 1);
});

test('visible-tab context check cleans up after a missed port disconnect', async () => {
  const document = new EventTargetStub();
  document.documentElement = { removed: [], removeAttribute(name) { this.removed.push(name); } };
  document.querySelectorAll = () => [];
  const window = new EventTargetStub();
  const port = new EventTargetStub();
  port.onDisconnect = new EventTargetStub();
  port.disconnect = () => {};
  let listener;
  const runtime = {
    id: 'studylens-id',
    getURL: file => `chrome-extension://studylens-id/${file}`,
    connect: () => port,
    onMessage: {
      addListener: callback => { listener = callback; },
      removeListener: callback => { if (listener === callback) listener = null; }
    },
    sendMessage: async () => null
  };
  const context = vm.createContext({
    chrome: { runtime },
    document,
    window,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    requestAnimationFrame: callback => setTimeout(callback, 0),
    cancelAnimationFrame: clearTimeout,
    console
  });

  vm.runInContext(fs.readFileSync('content.js', 'utf8'), context);
  await new Promise(resolve => setImmediate(resolve));
  runtime.id = undefined;
  document.dispatch('visibilitychange');

  assert.equal(listener, null);
  assert(document.documentElement.removed.includes('data-sl'));
});

test('manifest patch version and docs record lifecycle cleanup limits', () => {
  const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
  const readme = fs.readFileSync('README.md', 'utf8');
  const content = fs.readFileSync('content.js', 'utf8');
  const worker = fs.readFileSync('worker.js', 'utf8');

  assert.equal(manifest.version, '4.1.2');
  assert.match(content, /runtime\.connect\(\{name:'studylens-lifecycle'\}\)/);
  assert.match(content, /function cleanup\(\)/);
  assert.match(worker, /runtime\.onConnect\.addListener/);
  assert.match(readme, /cannot be guaranteed to clean itself automatically/i);
  assert.doesNotMatch(content.slice(content.indexOf('function cleanup()'), content.indexOf('function checkExtensionContext()')), /storage\.(local|session)\.(remove|clear)/);
});

test('shared page teardown releases observers, timers, frames and pending searches', () => {
  const content = fs.readFileSync('content.js', 'utf8');
  const restore = content.slice(content.indexOf('function restorePageEffects()'), content.indexOf('function extensionContextAvailable()'));
  const studyDispose = content.slice(content.indexOf('dispose=()=>{', content.indexOf('function configure')), content.indexOf('\n  };', content.indexOf('dispose=()=>{', content.indexOf('function configure'))));

  assert.match(restore, /dispose\(\)/);
  assert.match(restore, /pending\?\.\s*abort\(\)/);
  assert.match(restore, /data-sl-checked/);
  assert.match(restore, /#studylens-feed,#studylens-nav,#studylens-gate/);
  for (const resourceCleanup of [
    'observer.disconnect()',
    'resize.disconnect()',
    'clearTimeout(autoTimer)',
    'cancelAnimationFrame(frame)',
    'pending?.abort()',
    'queue.clear()',
    'memory.clear()'
  ]) {
    assert(studyDispose.includes(resourceCleanup), `Missing cleanup for ${resourceCleanup}`);
  }
  assert.match(content, /stopGuard\(\)/);
  assert.match(content, /clearInterval\(watchTimer\)/);
  assert.match(content, /clearTimeout\(timer\)/);
});
