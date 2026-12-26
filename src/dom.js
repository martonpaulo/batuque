// Helpers that touch the page: elements, styles, the document's visibility and the browser's
// encoders. A view module (docs/architecture.md, step 6): util.js keeps the pure helpers.

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Create an SVG element with attributes, optionally appended to a parent. */
export function svgElement(tag, attributes = {}, parent = null) {
  const element = document.createElementNS(SVG_NS, tag);
  for (const name in attributes) element.setAttribute(name, attributes[name]);
  if (parent) parent.appendChild(element);
  return element;
}

/** Restart the short CSS entrance animation on an element. */
export function replayFade(element) {
  element.classList.remove('fade');
  void element.offsetWidth;
  element.classList.add('fade');
}

/** What `measure` returns with every running animation inside `element` at its end: where a box comes to rest, not where its entrance starts. */
export function atRest(element, measure) {
  const running = element
    .getAnimations({ subtree: true })
    .filter(animation => animation.playState !== 'finished')
    .map(animation => ({ animation, time: animation.currentTime }));
  for (const { animation } of running) animation.currentTime = animation.effect.getComputedTiming().endTime;
  const measured = measure();
  for (const { animation, time } of running) animation.currentTime = time;
  return measured;
}

/** A pill button used for scenes and sound choices. */
export function chipButton(label, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip';
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

/**
 * How wide an element's text is drawn, in px with their fractions, as the page shows it: `scrollWidth`
 * and `clientWidth` are whole pixels, and read a box of 247.5 px as 248 (#89, #90).
 */
export const drawnWidth = element => {
  const text = document.createRange();
  text.selectNodeContents(element);
  return text.getBoundingClientRect().width;
};

/** Set an element's text only when it differs, so a per-frame update causes no needless DOM work. */
export const setText = (element, text) => {
  const value = String(text);
  if (element.textContent !== value) element.textContent = value;
};

const writtenStyles = new WeakMap(); // element → the inline values setStyle last wrote
/**
 * Set an inline style property only when it differs from the value this function last wrote, so a
 * per-frame update writes no unchanged style. It compares with its own record, not `element.style`,
 * because the browser rewrites some values on reading (a text-shadow's colour moves first).
 */
export const setStyle = (element, name, value) => {
  const text = String(value);
  if (!writtenStyles.has(element)) writtenStyles.set(element, {});
  const written = writtenStyles.get(element);
  if (written[name] === text) return;
  written[name] = text;
  element.style[name] = text;
};

/** Set an attribute only when it differs. */
export const setAttr = (element, name, value) => {
  const text = String(value);
  if (element.getAttribute(name) !== text) element.setAttribute(name, text);
};

/**
 * Pause the show while the page is hidden, as a video does, and resume it where it stopped when the
 * page is shown again (#45, D35). A hidden page's timers are throttled, so the look-ahead scheduler
 * would drop most hits; pausing never plays wrong. A show paused before it was hidden stays paused.
 * `show` has `playing()`, `pause()` and `play()`. Returns a function that removes the listener.
 */
export function pauseWhileHidden(doc, show) {
  let pausedByHiding = false;
  const onChange = () => {
    if (doc.hidden) {
      if (!show.playing()) return;
      pausedByHiding = true;
      show.pause();
    } else if (pausedByHiding) {
      pausedByHiding = false;
      show.play();
    }
  };
  doc.addEventListener('visibilitychange', onChange);
  return () => doc.removeEventListener('visibilitychange', onChange);
}

/** Whether this browser has the encoders the video export needs at all (a quick check, no download). */
export const canExportVideo = () => typeof VideoEncoder === 'function' && typeof AudioEncoder === 'function';
