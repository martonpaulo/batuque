// What the stage draws, measured in the page (#77): each text's own box, the room between the
// blocks under the centre, between the rows of a block and its legend, and between a graphic's
// groups. `spacingInPage` runs in the page and returns numbers only; the test and the sweep judge them.
//
// A text's box is its ink: the rectangles of a `Range` over its text give each line's place, and a
// canvas measure of the same letters in the same font gives how far they reach over and under the
// baseline. A line's own box is taller than its letters (a capital stops well under it), so two
// lines whose boxes touch still show clear ground between them, and that ground is what a viewer sees.
// Every distance is in cqw: a hundredth of the width of the stage's column.

/**
 * In the page: what each scene of `scenes` (`{ id, start, bars }`) draws at each of its bars, half a
 * bar in, drawn with `window.baque.render`: a card names a new part each bar, and a graphic turns its
 * page. One fact a bar:
 *
 *   texts    every text of the head, the readout and the colour key: `{ text, part, lines, left, top,
 *            right, bottom, size, out }`; `out` is how far it passes its box or the column, or 0
 *   overlaps two texts whose ink shares ground: `{ a, b, by, part }`
 *   blocks   the readout's blocks, top to bottom: `{ kind, top, bottom, left, right }`
 *   gaps     the clear ground between each block and the next: `{ over, under, kinds, gap }`
 *   card     the same between the parts of a card of what enters
 *   strokes  each block of rows: `{ rows: [gap...], legend, legendLines, legendLineGap, heading, countGap: [...] }`
 *   pairs    each row of a label and its value: `{ label, value, labelLines, valueLines, gap }`
 *   stats    two figures' labels side by side: `{ a, b, gap }`, ink to ink
 *   wheel    the clear ground between the small wheel and the readout's ink, or null
 *   graphic  each group of the centre's graphic: `{ id, label, toLabel, fromBefore }`
 *   shapes   two pieces of the centre's picture less than 2cqw apart: `{ a, b, gap }`
 *   box      the readout's own box and the lanes' top: `{ top, bottom, left, right, lanes }`
 */
export function spacingInPage(scenes) {
  const shots = scenes.flatMap(scene => Array.from({ length: scene.bars }, (_, bar) => ({ scene: scene.id, bar, at: scene.start + bar + 0.5 })));
  const column = document.querySelector('.column').getBoundingClientRect(),
    unit = column.width / 100;
  const round = value => Math.round((value / unit) * 100) / 100;
  const canvas = document.createElement('canvas').getContext('2d');
  const hasText = element => [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.data.trim());
  const shown = element => {
    if (!element.getClientRects().length) return false;
    for (let at = element; at && at.nodeType === Node.ELEMENT_NODE; at = at.parentElement) {
      const style = getComputedStyle(at);
      if (style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    }
    return true;
  };
  // A canvas gives the ink's height in whole pixels, which each browser and system rounds its own way, so
  // one legend passed in one browser and failed in another (#110). It is read at this size, as shares of the font's.
  const RULER_PX = 100;
  const inkHeights = new Map();
  const inkHeightOf = (text, style) => {
    const font = `${style.fontStyle} ${style.fontWeight} ${RULER_PX}px ${style.fontFamily}`,
      kept = `${font} ${text}`;
    if (!inkHeights.has(kept)) {
      canvas.font = font;
      const { actualBoundingBoxAscent: over, actualBoundingBoxDescent: under } = canvas.measureText(text);
      inkHeights.set(kept, { over: over / RULER_PX, under: under / RULER_PX });
    }
    return inkHeights.get(kept);
  };
  /** The ink of an element's own text nodes, in px: null when it draws no letter. */
  const inkOf = element => {
    const style = getComputedStyle(element);
    const upper = style.textTransform === 'uppercase';
    // a desktop zooms its stage: the rectangles are in zoomed px, and the canvas measures at the computed size
    const zoom = element.currentCSSZoom ?? 1;
    const size = parseFloat(style.fontSize) * zoom;
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity,
      lines = 0;
    const tops = [];
    for (const node of element.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.data.trim()) continue;
      const letters = upper ? node.data.toUpperCase() : node.data,
        { over, under } = inkHeightOf(letters.trim(), style);
      canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const measured = canvas.measureText(letters.trim()),
        ascent = measured.fontBoundingBoxAscent * zoom,
        descent = measured.fontBoundingBoxDescent * zoom;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const line of range.getClientRects()) {
        if (line.width <= 0) continue;
        // the line's box starts the font's ascent over the baseline: the letters reach less far
        const baseline = line.top + (line.height - (ascent + descent)) / 2 + ascent;
        left = Math.min(left, line.left);
        right = Math.max(right, line.right);
        top = Math.min(top, baseline - over * size);
        bottom = Math.max(bottom, baseline + under * size);
        if (!tops.some(seen => Math.abs(seen - line.top) < 1)) {
          tops.push(line.top);
          lines++;
        }
      }
    }
    return lines ? { left, top, right, bottom, lines, size } : null;
  };
  /** The ink of everything an element draws: its texts, and its pictures by their boxes. */
  const drawnBox = element => {
    let box = null;
    const add = rect => {
      if (!rect || rect.right - rect.left <= 0 || rect.bottom - rect.top <= 0) return;
      box = box
        ? {
            left: Math.min(box.left, rect.left),
            top: Math.min(box.top, rect.top),
            right: Math.max(box.right, rect.right),
            bottom: Math.max(box.bottom, rect.bottom),
          }
        : { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
    };
    for (const part of [element, ...element.querySelectorAll('*')]) {
      if (!shown(part)) continue;
      if (part.matches('svg, canvas, .meter-bar, .scur')) add(part.getBoundingClientRect());
      else if (!part.closest('svg') && hasText(part)) add(inkOf(part));
    }
    return box;
  };
  const cq = box =>
    box && {
      left: round(box.left - column.left),
      top: round(box.top - column.top),
      right: round(box.right - column.left),
      bottom: round(box.bottom - column.top),
    };
  const said = element => element.textContent.replace(/\s+/g, ' ').trim();
  const kindOf = element => (element.className && typeof element.className === 'string' ? element.className.split(' ')[0] : element.tagName.toLowerCase());
  const apartY = (over, under) => round(under.top - over.bottom);
  /** The least clear ground between two lines of a text of several items (a legend), ink to ink, or null on one line. */
  const lineGapOf = element => {
    const lines = new Map();
    for (const item of element.children.length ? element.children : [element]) {
      const ink = inkOf(item);
      if (!ink) continue;
      const at = Math.round(item.getBoundingClientRect().top),
        line = lines.get(at);
      lines.set(at, line ? { top: Math.min(line.top, ink.top), bottom: Math.max(line.bottom, ink.bottom) } : { top: ink.top, bottom: ink.bottom });
    }
    const sorted = [...lines.values()].sort((a, b) => a.top - b.top);
    return sorted.length > 1 ? Math.min(...sorted.slice(1).map((line, i) => apartY(sorted[i], line))) : null;
  };

  // ---- a graphic's shapes, by piece: two pieces that touch read as one (#77)
  // A piece is a part drawn to stand alone: a cell of a chart, a piece of a kit, a valve, a button,
  // a head of a drum, a copy of the echo, a fret number; the keys of a keyboard are one piece, and a
  // label of the picture is one. What a graphic draws outside its pieces and labels (a staff and its
  // notes, a neck and its strings) is its frame: a piece or a label sits on its own graphic's frame by
  // design, so a frame is measured against the other graphics and their labels only. A note of a score
  // is drawn of marks (`data-mark`: a head, a stem, an accidental), which its own test measures mark
  // by mark (the frevo's, in tests/page.test.js): the boxes of a flag or a tie cross where its ink does not.
  const PIECES = '[data-piece], [data-bar], [data-valve], [data-button], [data-head], [data-copy], [data-step][data-string]';
  const SHAPES_REPORTED = 2; // cqw: two pieces farther apart are left out of the facts
  const touchingShapes = (picture, letters, visible) => {
    const pieces = new Map(); // id → { name, kind, graphic, shapes }
    const pieceOf = shape => {
      const found = shape.matches(PIECES) ? shape : shape.parentElement.closest(PIECES),
        piece = found && !found.querySelector('[data-mark]') ? found : null,
        graphic = shape.closest('[data-graphic]')?.dataset.graphic ?? null;
      if (piece) return { id: piece, kind: 'piece', graphic };
      if (shape.dataset.key !== undefined) return { id: `${graphic} keys`, kind: 'piece', graphic };
      if (shape.tagName === 'text') return { id: shape, kind: 'label', graphic };
      return { id: `${graphic} frame`, kind: 'frame', graphic };
    };
    const nameOf = (id, shape) =>
      typeof id === 'string'
        ? id
        : id.tagName === 'text'
          ? `«${id.textContent}»`
          : `${Object.entries(id.dataset)
              .slice(0, 1)
              .map(([key, value]) => `${key} ${value}`)
              .join('')}${shape?.closest('[data-graphic]') ? ` of ${shape.closest('[data-graphic]').dataset.graphic}` : ''}`;
    for (const shape of picture.querySelectorAll('*')) {
      if (shape.childElementCount || !visible(shape) || shape.closest('[opacity="0"], [display="none"]')) continue;
      const style = getComputedStyle(shape),
        clear = paint => style[paint] === 'none' || Number(style[`${paint}Opacity`]) === 0;
      if (shape.tagName === 'text' ? !shape.textContent.trim() : clear('fill') && clear('stroke')) continue;
      // a box of the geometry, and half the line drawn round it: getBoundingClientRect leaves the line out
      const rect = shape.tagName === 'text' ? letters(shape) : shape.getBoundingClientRect(),
        line = shape.tagName === 'text' || clear('stroke') ? 0 : (parseFloat(style.strokeWidth) * Math.abs(shape.getScreenCTM()?.a ?? 1)) / 2;
      if (!rect || (rect.right - rect.left <= 0 && rect.bottom - rect.top <= 0)) continue;
      const box = { left: rect.left - line, top: rect.top - line, right: rect.right + line, bottom: rect.bottom + line };
      // a circle is measured as a circle: two buttons of a row stand apart where their boxes' corners meet
      const disc = shape.tagName === 'circle' ? { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2, r: (box.right - box.left) / 2 } : null;
      const { id, kind, graphic } = pieceOf(shape);
      if (!pieces.has(id)) pieces.set(id, { name: nameOf(id, shape), kind, graphic, shapes: [] });
      pieces.get(id).shapes.push({ box, disc });
    }
    const apart = (a, b) => {
      if (a.disc && b.disc) return Math.hypot(a.disc.x - b.disc.x, a.disc.y - b.disc.y) - a.disc.r - b.disc.r;
      const [circle, other] = a.disc ? [a.disc, b.box] : b.disc ? [b.disc, a.box] : [null, null];
      if (circle) {
        const x = Math.max(other.left, Math.min(circle.x, other.right)),
          y = Math.max(other.top, Math.min(circle.y, other.bottom));
        return Math.hypot(circle.x - x, circle.y - y) - circle.r;
      }
      const x = Math.max(b.box.left - a.box.right, a.box.left - b.box.right),
        y = Math.max(b.box.top - a.box.bottom, a.box.top - b.box.bottom);
      return x > 0 && y > 0 ? Math.hypot(x, y) : Math.max(x, y);
    };
    const list = [...pieces.values()],
      found = [];
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i],
          b = list[j];
        if ((a.kind === 'frame' || b.kind === 'frame') && a.graphic === b.graphic) continue; // a piece sits on its own frame
        let least = Infinity;
        for (const one of a.shapes) for (const other of b.shapes) least = Math.min(least, apart(one, other));
        if (least < SHAPES_REPORTED * unit) found.push({ a: a.name, b: b.name, gap: round(least) });
      }
    return found;
  };

  const facts = [];
  for (const shot of shots) {
    window.baque.render(shot.at);
    const read = document.getElementById('read'),
      head = document.getElementById('head'),
      inner = document.querySelector('.inner'),
      innerStyle = getComputedStyle(inner),
      innerBox = inner.getBoundingClientRect(),
      content = { left: innerBox.left + parseFloat(innerStyle.paddingLeft), right: innerBox.right - parseFloat(innerStyle.paddingRight) },
      readBox = read.getBoundingClientRect(),
      below = read.closest('.has-graphic .below'),
      heightBox = (below || read).getBoundingClientRect();
    const fact = {
      scene: shot.scene,
      bar: shot.bar,
      texts: [],
      overlaps: [],
      blocks: [],
      gaps: [],
      strokes: [],
      card: [],
      pairs: [],
      stats: [],
      wheel: null,
      graphic: [],
      shapes: [],
    };
    fact.box = {
      ...cq({ left: readBox.left, right: readBox.right, top: heightBox.top, bottom: heightBox.bottom }),
      lanes: round(document.querySelector('.lanes').getBoundingClientRect().top - column.top),
    };

    // ---- every text, against its box and the column
    const inks = [];
    const measure = (root, part, box) => {
      for (const element of [root, ...root.querySelectorAll('*')]) {
        if (element.closest('svg') || !hasText(element) || !shown(element)) continue;
        const ink = inkOf(element);
        if (!ink) continue;
        const out = Math.max(0, box.left - ink.left, ink.right - box.right, ...(box.top === undefined ? [] : [box.top - ink.top, ink.bottom - box.bottom]));
        fact.texts.push({ text: said(element), part, kind: kindOf(element), lines: ink.lines, ...cq(ink), size: round(ink.size), out: round(out) });
        inks.push({ element, ink, part });
      }
    };
    measure(head, 'head', content);
    measure(read, 'read', { left: readBox.left, right: readBox.right, top: heightBox.top, bottom: heightBox.bottom });
    const key = document.querySelector('.key > span:not([aria-hidden="true"])');
    if (key) measure(key, 'key', content);
    measure(document.querySelector('.hud'), 'hud', content);
    for (let i = 0; i < inks.length; i++)
      for (let j = i + 1; j < inks.length; j++) {
        const a = inks[i],
          b = inks[j];
        if (a.part === 'key' || b.part === 'key' || a.part === 'hud' || b.part === 'hud') continue;
        if (a.element.contains(b.element) || b.element.contains(a.element)) continue;
        const acrossX = Math.min(a.ink.right, b.ink.right) - Math.max(a.ink.left, b.ink.left),
          acrossY = Math.min(a.ink.bottom, b.ink.bottom) - Math.max(a.ink.top, b.ink.top);
        if (acrossX > 0.5 && acrossY > 0.5)
          fact.overlaps.push({ a: said(a.element), b: said(b.element), by: round(Math.min(acrossX, acrossY)), part: a.part === b.part ? a.part : 'both' });
      }

    // ---- the readout's blocks, top to bottom; a card of what enters is one block, and its parts are measured apart
    const stack = (elements, into) => {
      const drawn = elements
        .filter(shown)
        .map(element => ({ element, kind: element.matches('[data-entry]') ? 'card' : kindOf(element), box: drawnBox(element) }))
        .filter(block => block.box);
      drawn.sort((a, b) => a.box.top - b.box.top);
      const name = block => `${block.kind} «${said(block.element).slice(0, 24)}»`;
      // each block against the nearest one over it: two that stand side by side (a card's label and its count) are not one over the other
      for (let i = 1; i < drawn.length; i++) {
        const over = drawn
          .slice(0, i)
          .filter(
            block =>
              block.box.left < drawn[i].box.right &&
              drawn[i].box.left < block.box.right &&
              block.box.bottom <= drawn[i].box.top + (drawn[i].box.bottom - drawn[i].box.top) / 2,
          )
          .sort((one, other) => other.box.bottom - one.box.bottom)[0];
        if (over) into.push({ over: name(over), under: name(drawn[i]), kinds: [over.kind, drawn[i].kind], gap: apartY(over.box, drawn[i].box) });
      }
      return drawn;
    };
    const blocks = stack([...read.children], fact.gaps);
    fact.blocks = blocks.map(block => ({ kind: block.kind, said: said(block.element).slice(0, 40), ...cq(block.box) }));
    for (const card of read.querySelectorAll('[data-entry]')) stack([...card.children], fact.card);

    // ---- each block of rows of strokes: its rows, its heading, its legend, its counts
    for (const block of read.querySelectorAll('.strokes, .notation')) {
      if (!shown(block)) continue;
      const rows = [...block.querySelectorAll('.seq')].filter(shown).map(seq => {
        const name = seq.previousElementSibling,
          count = seq.nextElementSibling;
        const cells = [name, seq, count].filter(Boolean).map(drawnBox).filter(Boolean);
        const marks = [...seq.children].map(inkOf).filter(Boolean);
        const seqBox = marks.length ? { left: Math.min(...marks.map(m => m.left)), right: Math.max(...marks.map(m => m.right)) } : drawnBox(seq);
        const countBox = count && said(count) ? inkOf(count) : null;
        return {
          top: Math.min(...cells.map(c => c.top)),
          bottom: Math.max(...cells.map(c => c.bottom)),
          countGap: countBox && seqBox ? round(countBox.left - seqBox.right) : null,
          nameGap: name && seqBox && inkOf(name) ? round(seqBox.left - inkOf(name).right) : null,
        };
      });
      rows.sort((a, b) => a.top - b.top);
      const legend = block.querySelector('.legend'),
        heading = block.querySelector('.heading'),
        legendBox = legend && shown(legend) ? drawnBox(legend) : null,
        headingBox = heading && shown(heading) ? drawnBox(heading) : null;
      fact.strokes.push({
        kind: kindOf(block),
        rows: rows.slice(1).map((row, i) => apartY(rows[i], row)),
        legend: legendBox && rows.length ? apartY(rows.at(-1), legendBox) : null,
        legendLines: legendBox
          ? inkOf(legend.firstElementChild || legend) && new Set([...legend.children].map(item => Math.round(item.getBoundingClientRect().top))).size
          : 0,
        legendLineGap: legendBox ? lineGapOf(legend) : null,
        heading: headingBox && rows.length ? apartY(headingBox, rows[0]) : null,
        countGap: rows.map(row => row.countGap).filter(gap => gap !== null),
        nameGap: rows.map(row => row.nameGap).filter(gap => gap !== null),
      });
    }

    // ---- each row of a label and its value
    for (const pair of read.querySelectorAll('.row')) {
      if (!shown(pair) || getComputedStyle(pair).display === 'contents') continue;
      const [first, last] = [pair.firstElementChild, pair.lastElementChild];
      if (!first || !last || first === last) continue;
      const a = drawnBox(first),
        b = drawnBox(last);
      if (!a || !b) continue;
      const lines = element => Math.max(1, ...[element, ...element.querySelectorAll('*')].filter(hasText).map(part => inkOf(part)?.lines ?? 1));
      fact.pairs.push({ label: said(first), value: said(last), labelLines: lines(first), valueLines: lines(last), gap: round(b.left - a.right) });
    }

    // ---- the labels under a row of figures, each against the one beside it (#105)
    for (const row of read.querySelectorAll('.stats')) {
      if (!shown(row)) continue;
      const labels = [...row.querySelectorAll('.k')]
        .filter(shown)
        .map(label => ({ text: said(label), ink: inkOf(label) }))
        .filter(({ ink }) => ink)
        .sort((a, b) => a.ink.left - b.ink.left);
      for (const [i, label] of labels.slice(1).entries())
        fact.stats.push({ a: labels[i].text, b: label.text, gap: round(label.ink.left - labels[i].ink.right) });
    }

    // ---- the small wheel beside the readout
    if (below) {
      const wheel = document.getElementById('scopeBox').getBoundingClientRect(),
        texts = inks.filter(({ part }) => part === 'read');
      if (texts.length) fact.wheel = round(Math.min(...blocks.map(block => block.box.left), ...texts.map(({ ink }) => ink.left)) - wheel.right);
    }

    // ---- the centre's graphic: each group under its label
    const picture = document.querySelector('#graphic svg');
    if (picture && shown(picture)) {
      const rectOf = element => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } : null;
      };
      /** The ink of a label of the picture: its box is its font's line and its letters' advance, and its letters reach less far. */
      const letters = text => {
        const rect = rectOf(text);
        if (!rect) return null;
        const style = getComputedStyle(text);
        canvas.font = `${style.fontWeight} 100px ${style.fontFamily}`;
        const measure = canvas.measureText(text.textContent),
          line = measure.fontBoundingBoxAscent + measure.fontBoundingBoxDescent,
          height = rect.bottom - rect.top,
          baseline = rect.top + (height * measure.fontBoundingBoxAscent) / line,
          across = (rect.right - rect.left) / measure.width; // a figure's ink is narrower than its advance (#105)
        return {
          left: rect.left - measure.actualBoundingBoxLeft * across,
          right: rect.left + measure.actualBoundingBoxRight * across,
          top: baseline - (height * measure.actualBoundingBoxAscent) / line,
          bottom: baseline + (height * measure.actualBoundingBoxDescent) / line,
        };
      };
      const visible = element => element.getAttribute('display') !== 'none' && shown(element);
      /** The box of what a group paints: a shape with no fill and no line (a finger's dot at rest) takes no room. */
      const painted = group => {
        const clear = (element, paint) =>
          !element.getAttribute(paint) || element.getAttribute(paint) === 'none' || element.getAttribute(`${paint}-opacity`) === '0';
        let box = null;
        for (const shape of group.querySelectorAll('*')) {
          if (shape.childElementCount || !visible(shape) || shape.closest('[opacity="0"], [display="none"]')) continue;
          if (shape.tagName !== 'text' && clear(shape, 'fill') && clear(shape, 'stroke')) continue;
          const rect = rectOf(shape);
          if (!rect) continue;
          box = box
            ? {
                left: Math.min(box.left, rect.left),
                top: Math.min(box.top, rect.top),
                right: Math.max(box.right, rect.right),
                bottom: Math.max(box.bottom, rect.bottom),
              }
            : rect;
        }
        return box;
      };
      let label = null,
        before = null;
      for (const child of picture.children) {
        if (!visible(child)) continue;
        if (child.tagName === 'text') {
          if (child.textContent.trim()) label = { text: child.textContent, box: letters(child) };
          continue;
        }
        if (child.tagName !== 'g' || !child.dataset.graphic) continue;
        const box = painted(child);
        if (!box) {
          label = null;
          continue;
        }
        fact.graphic.push({
          id: child.dataset.graphic,
          label: label?.text ?? null,
          toLabel: label?.box ? apartY(label.box, box) : null,
          fromBefore: before && label?.box ? apartY(before, label.box) : before ? apartY(before, box) : null,
          ...cq(box),
        });
        before = box;
        label = null;
      }
      fact.shapes = touchingShapes(picture, letters, visible);
    }
    facts.push(fact);
  }
  return { facts, unit };
}

const CUT = 0.2; // cqw a text may pass its box: a letter's own side bearing
const LEGEND_APART = 1.25; // a legend stands at least this many times farther under its rows than two rows stand apart
const LEGEND_LINES = 0.6; // a legend's own lines stand at most this share of the distance between its rows: one caption, not two more rows
const TOUCH = 0.2; // cqw of clear ground under which two pieces of a graphic read as one: a hairline
const FRET_NUMBER = /^step \d+ of /; // a number of a tablature: a piece named by its sixteenth (`data-step`)

/**
 * What the facts of one show at one size break of the stage's rule for room (#77), as lines.
 * `steps`: the scale (`STEPS` of src/graphics.js).
 */
export function spacingProblems(facts, steps) {
  const problems = new Set();
  for (const fact of facts) {
    const at = `${fact.scene}+${fact.bar}`;
    for (const text of fact.texts) if (text.out > CUT) problems.add(`${at}: «${text.text}» passes its box by ${text.out}cqw`);
    // the head is left out: a title's accent and the descender of the line over it share height, in different columns
    for (const overlap of fact.overlaps) if (overlap.part === 'read') problems.add(`${at}: «${overlap.a}» and «${overlap.b}» overlap by ${overlap.by}cqw`);
    for (const { over, under, kinds, gap } of fact.gaps) {
      const [step, name] = kinds[0] === 'row' && kinds[1] === 'row' ? [steps.list, "a list's"] : [steps.groups, "a group's"];
      if (gap < step) problems.add(`${at}: ${under} stands ${gap}cqw under ${over}, less than ${name} step`);
    }
    for (const { over, under, gap } of fact.card) if (gap < steps.caption) problems.add(`${at}: in the card, ${under} stands ${gap}cqw under ${over}`);
    for (const block of fact.strokes) {
      if (block.kind !== 'strokes') continue;
      const apart = Math.max(0, ...block.rows);
      // a legend stands a list's step under its rows; under one row, a caption's step
      if (block.legend !== null && (block.legend < (block.rows.length ? steps.list : steps.caption) || block.legend < apart * LEGEND_APART))
        problems.add(`${at}: a legend stands ${block.legend}cqw under its rows, which stand ${apart}cqw apart`);
      // a block of one row: its legend is that row's caption, nearer it than two rows of the readout's list
      const list = Math.min(...fact.gaps.filter(({ kinds }) => kinds[0] === 'row' && kinds[1] === 'row').map(({ gap }) => gap));
      if (!block.rows.length && block.legend !== null && block.legend * LEGEND_APART > list)
        problems.add(`${at}: a legend stands ${block.legend}cqw under its one row, as far as two rows of a list (${list}cqw)`);
      if (block.legendLineGap !== null && block.legendLineGap > (apart || steps.list) * LEGEND_LINES)
        problems.add(`${at}: a legend's lines stand ${block.legendLineGap}cqw apart, as near as its rows (${apart || steps.list}cqw)`);
      if (block.heading !== null && block.heading >= steps.groups)
        problems.add(`${at}: a heading stands ${block.heading}cqw over its rows, as far as another group`);
    }
    for (const pair of fact.pairs) if (pair.labelLines > 1) problems.add(`${at}: the label «${pair.label}» takes ${pair.labelLines} lines`);
    for (const { a, b, gap } of fact.stats)
      if (gap < steps.groups) problems.add(`${at}: the labels «${a}» and «${b}» stand ${gap}cqw apart, less than a group's step`);
    if (fact.wheel !== null && fact.wheel < steps.groups) problems.add(`${at}: the small wheel stands ${fact.wheel}cqw from the readout`);
    for (const group of fact.graphic) {
      if (group.fromBefore !== null && group.fromBefore < steps.groups)
        problems.add(`${at}: in the centre, «${group.label ?? group.id}» stands ${group.fromBefore}cqw under the group before it`);
      if (group.toLabel !== null && (group.toLabel < 0 || (group.fromBefore !== null && group.toLabel >= group.fromBefore)))
        problems.add(`${at}: in the centre, the label «${group.label}» stands ${group.toLabel}cqw over its group, no nearer than the group before`);
    }
    for (const { a, b, gap } of fact.shapes) if (gap < TOUCH) problems.add(`${at}: in the centre, ${a} and ${b} touch (${gap}cqw apart)`);
    // two fret numbers stand apart by the staff line between them, at least a caption's step of it (#105)
    for (const { a, b, gap } of fact.shapes)
      if (FRET_NUMBER.test(a) && FRET_NUMBER.test(b) && gap >= TOUCH && gap < steps.caption)
        problems.add(`${at}: in the centre, the fret numbers ${a} and ${b} stand ${gap}cqw apart and read as one`);
  }
  return [...problems];
}
