// The helpers that touch the page (src/dom.js), with fake elements and a fake document.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pauseWhileHidden, setStyle } from '../src/dom.js';

test('setStyle writes a style only when it differs from its last write', () => {
  const writes = [];
  const element = { style: new Proxy({}, { set: (target, name, value) => writes.push([name, value]) && Reflect.set(target, name, value) }) };
  setStyle(element, 'opacity', 0.5);
  setStyle(element, 'opacity', '0.5');
  setStyle(element, 'transform', '');
  setStyle(element, 'opacity', 1);
  assert.deepEqual(writes, [
    ['opacity', '0.5'],
    ['transform', ''],
    ['opacity', '1'],
  ]);
});

// A fake document: `hidden` and one visibilitychange listener, enough for pauseWhileHidden.
function fakePage() {
  const listeners = new Set();
  return {
    hidden: false,
    addEventListener: (type, listener) => type === 'visibilitychange' && listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
    set(hidden) {
      this.hidden = hidden;
      for (const listener of listeners) listener();
    },
    listeners,
  };
}
function fakeShow(playing) {
  const calls = [];
  return {
    calls,
    playing: () => playing,
    pause: () => {
      playing = false;
      calls.push('pause');
    },
    play: () => {
      playing = true;
      calls.push('play');
    },
  };
}

test('a playing show pauses when the page is hidden and resumes when it is shown (#45)', () => {
  const page = fakePage(),
    show = fakeShow(true);
  pauseWhileHidden(page, show);
  page.set(true);
  assert.deepEqual(show.calls, ['pause']);
  page.set(false);
  assert.deepEqual(show.calls, ['pause', 'play']);
});

test('a show paused before the page is hidden stays paused when it is shown again (#45)', () => {
  const page = fakePage(),
    show = fakeShow(false);
  pauseWhileHidden(page, show);
  page.set(true);
  page.set(false);
  assert.deepEqual(show.calls, []);
});

test('pauseWhileHidden returns a function that removes its listener', () => {
  const page = fakePage();
  const stop = pauseWhileHidden(page, fakeShow(true));
  stop();
  assert.equal(page.listeners.size, 0);
});
