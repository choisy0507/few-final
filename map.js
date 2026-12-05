
const MAP_WIDTH = 1440;
const MAP_HEIGHT = 860;

// overview center
const RING_CENTER = { x: 560, y: 360 };
const RING_RADIUS = 245;

// open family position
const OPEN_CENTER = { x: 500, y: 410 };
const OUTER_RADIUS = 305;

// note and feel are never picked together
const state = { family: null, note: null, feel: null, hover: null };

let data;
let lastFamily = null;  // to detect a family change
let stage, lineLayer, centerLayer, panel, backButton;
const familyParts = {};

// shared label for families, notes and feels
export function createLabel(name, type, color) {
  const label = document.createElement('span');
  label.className = `label-${type}`;
  const marker = document.createElement('span');
  marker.className = { family: 'dot', note: 'diamond', feel: 'ring' }[type];
  if (color) marker.style.background = color;
  label.append(marker, name);
  return label;
}

export function buildMap(scentData) {
  data = scentData;
  const atlas = document.querySelector('#atlas');

  stage = document.createElement('div');
  stage.className = 'map-stage';
  atlas.append(stage);

  Object.entries(data.families).forEach(([id, family]) => {
    familyParts[id] = makeFamily(id, family);
  });

  lineLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  lineLayer.setAttribute('class', 'map-lines');
  lineLayer.setAttribute('width', MAP_WIDTH);
  lineLayer.setAttribute('height', MAP_HEIGHT);
  lineLayer.setAttribute('aria-hidden', 'true');

  centerLayer = document.createElement('div');

  backButton = document.createElement('button');
  backButton.type = 'button';
  backButton.className = 'back-button';
  backButton.textContent = '← Back to all families';
  backButton.addEventListener('click', () => {
    const last = state.family;
    openFamily(null);
    familyParts[last].group.querySelector('.family-button').focus();  // keyboard focus goes back to the family
  });

  panel = document.createElement('aside');
  panel.className = 'map-panel';
  panel.setAttribute('aria-live', 'polite');

  stage.append(lineLayer, centerLayer, makeMinimap(), panel);
  atlas.prepend(backButton);  // outside the scaled map


  render();
  fitMap(atlas);
  buildMapList();
  window.addEventListener('resize', () => fitMap(atlas));
}

function openFamily(id) {
  state.family = id;
  state.note = null;
  state.feel = null;
  render();
}

function pickNote(name, fromFamily) {
  const openHasNote = state.family && data.families[state.family].notes.includes(name);
  if (!openHasNote) state.family = fromFamily;
  state.note = state.note === name ? null : name;  // click again to unselect
  state.feel = null;
  render();
}

function pickFeel(name) {
  state.feel = state.feel === name ? null : name;
  state.note = null;
  render();
}

function familiesWith(note) {
  return Object.keys(data.families).filter(id => data.families[id].notes.includes(note));
}

function notesWith(feel) {
  return Object.keys(data.notes).filter(name => data.notes[name].feels.includes(feel));
}

// drawing

function render() {
  // remember the focused button, since redrawing removes it
  const focused = stage.contains(document.activeElement) ? document.activeElement : null;
  const focusedText = focused ? focused.textContent : null;
  const focusedKind = focused ? focused.className : null;
  const ids = Object.keys(data.families);
  const openIndex = ids.indexOf(state.family);
  const openNotes = state.family ? data.families[state.family].notes : [];

  ids.forEach((id, index) => {
    const parts = familyParts[id];
    let mode;

    if (!state.family) {
      mode = 'overview';
      parts.position = pointOnCircle(RING_CENTER, RING_RADIUS, -90 + index * 45);
    } else if (id === state.family) {
      mode = 'center';
      parts.position = OPEN_CENTER;
    } else {
      // keep the circle order after the open family
      mode = 'outer';
      const step = (index - openIndex + 8) % 8;
      parts.position = pointOnCircle(OPEN_CENTER, OUTER_RADIUS, -90 + step * 45);
    }

    const { x, y } = parts.position;
    parts.group.className = `map-family is-${mode}`;
    // only the current pick gets a stroke
    parts.group.classList.toggle('is-selected', mode === 'center' && !state.note && !state.feel);
    parts.group.style.left = `${x}px`;
    parts.group.style.top = `${y}px`;
    parts.field.className = `map-field is-${mode}`;
    parts.field.style.left = `${x}px`;
    parts.field.style.top = `${y + (mode === 'center' ? 40 : 60)}px`;

    // highlight related families
    let familyRelated = true;
    if (state.note) familyRelated = data.families[id].notes.includes(state.note);
    else if (state.feel) familyRelated = data.families[id].feels.includes(state.feel);  // only the family's own feels
    else if (mode === 'outer') familyRelated = data.families[id].notes.some(name => openNotes.includes(name));
    parts.field.classList.toggle('is-faded', !familyRelated && mode !== 'center');
    parts.group.querySelector('.family-button').classList.toggle('is-faded', !familyRelated && mode !== 'center');
  });

  updateNoteRows();
  drawCenterNotes();
  // wait only when the open family changes
  lineLayer.classList.toggle('is-delayed', state.family !== lastFamily);
  lastFamily = state.family;
  drawLines();
  drawPanel();
  backButton.hidden = !state.family;
  stage.querySelectorAll('.minimap-dot').forEach(dot => {
    dot.classList.toggle('is-selected', dot.dataset.family === state.family);
  });
  const active = document.activeElement;
  if (focusedText && !(stage.contains(active) && active.offsetParent)) restoreFocus(focusedText, focusedKind);
}

// focus the same button again after redrawing
function restoreFocus(text, kind) {
  const buttons = [...stage.querySelectorAll('button')].filter(button => button.offsetParent && button.textContent === text);
  const same = buttons.find(button => button.className === kind) || buttons[0];
  if (same) same.focus();
}

// the open family's four notes
function centerNoteSlots() {
  const gap = 24;
  const familyTop = OPEN_CENTER.y - 12;
  const familyBottom = OPEN_CENTER.y + 12 + 6 + 48;
  const blockHeight = 72;
  const topY = familyTop - gap - blockHeight + 6;
  const bottomY = familyBottom + gap + 6;
  const dx = 117;
  return [
    { x: OPEN_CENTER.x - dx, y: topY },
    { x: OPEN_CENTER.x + dx, y: topY },
    { x: OPEN_CENTER.x + dx, y: bottomY },
    { x: OPEN_CENTER.x - dx, y: bottomY }
  ];
}

function drawCenterNotes() {
  centerLayer.replaceChildren();
  if (!state.family) return;

  const slots = centerNoteSlots();
  data.families[state.family].notes.forEach((name, i) => {
    const note = data.notes[name];
    const selected = name === state.note;
    const related = state.feel ? note.feels.includes(state.feel) : !state.note || selected;

    if (selected) {
      const bloom = document.createElement('div');
      bloom.className = 'note-bloom';
      bloom.style.left = `${slots[i].x}px`;
      bloom.style.top = `${slots[i].y}px`;
      bloom.style.setProperty('--note-color', note.color);
      centerLayer.append(bloom);
    }

    const block = document.createElement('div');
    block.className = 'center-note';
    block.classList.toggle('is-selected', selected);
    block.classList.toggle('is-faded', !related);
    block.style.left = `${slots[i].x}px`;
    block.style.top = `${slots[i].y}px`;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'center-note-button';
    button.append(createLabel(name, 'note', note.color));
    button.addEventListener('click', () => pickNote(name, state.family));

    const feels = document.createElement('div');
    feels.className = 'center-note-feels';
    note.feels.forEach(feel => feels.append(feelButton(feel)));

    block.append(button, feels);
    centerLayer.append(block);
  });
}

// dotted lines to other families with the same note
function drawLines() {
  lineLayer.replaceChildren();
  // no lines on the overview or while a feel is picked
  if (!state.family || state.feel) return;

  const slots = centerNoteSlots();
  data.families[state.family].notes.forEach((name, i) => {
    // a picked note keeps only its own lines
    if (state.note && name !== state.note) return;

    Object.keys(data.families).forEach(id => {
      if (id === state.family || !data.families[id].notes.includes(name)) return;

      const box = outerBox(familyParts[id].position);
      const middle = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
      const end = edgeOfBox(slots[i], middle, box);
      const start = edgeOfDiamond(slots[i], end);

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', start.x);
      line.setAttribute('y1', start.y);
      line.setAttribute('x2', end.x);
      line.setAttribute('y2', end.y);
      if (name === state.note) line.classList.add('is-selected');
      lineLayer.append(line);
    });
  });
}

// box around an outer family
function outerBox(position) {
  return { left: position.x - 70, right: position.x + 70, top: position.y - 14, bottom: position.y + 128 };
}

// where the line meets the box
function edgeOfBox(a, b, box) {
  let t = 1;
  const sideX = a.x < box.left ? box.left : box.right;
  const tx = (sideX - a.x) / (b.x - a.x);
  if (tx > 0 && tx < t && Math.abs(a.y + tx * (b.y - a.y) - (box.top + box.bottom) / 2) <= (box.bottom - box.top) / 2) t = tx;
  const sideY = a.y < box.top ? box.top : box.bottom;
  const ty = (sideY - a.y) / (b.y - a.y);
  if (ty > 0 && ty < t && Math.abs(a.x + ty * (b.x - a.x) - (box.left + box.right) / 2) <= (box.right - box.left) / 2) t = ty;
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}

// start the line at the diamond edge
function edgeOfDiamond(center, toward) {
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  const length = Math.hypot(dx, dy);
  const edge = 8.49 / (Math.abs(dx / length) + Math.abs(dy / length));
  return { x: center.x + dx / length * edge, y: center.y + dy / length * edge };
}

// side panel
function drawPanel() {
  panel.replaceChildren();
  // color of the pick behind the title
  const picked = state.note ? data.notes[state.note] : (state.family && !state.feel) ? data.families[state.family] : null;
  panel.style.setProperty('--pick-color', picked ? picked.color : 'transparent');
  panel.classList.toggle('is-card', Boolean(state.family || state.note));
  if (state.note) notePanel();
  else if (state.feel && state.family) feelPanel();
  else if (state.family) familyPanel();
  else overviewPanel();
}

function overviewPanel() {
  // hide the heading when a feel is selected
  if (!state.feel) {
    const head = document.createElement('div');
    head.className = 'panel-group';
    head.append(makeText('p', 'label', 'Feels'), makeText('p', 'panel-title', 'Explore by feel'),
      makeText('p', 'sub', 'Select a feel to discover which families and notes it describes.'));
    panel.append(head);
  }
  const grid = document.createElement('div');
  grid.className = 'feel-grid';
  Object.keys(data.feels).forEach(feel => grid.append(feelButton(feel)));
  panel.append(grid);

  // feel details under the list
  if (state.feel) {
    const details = document.createElement('div');
    details.className = 'panel-details';
    details.append(...feelDetails(state.feel));
    panel.append(details);
  }
}

function familyPanel() {
  const family = data.families[state.family];
  panel.append(
    panelHead(createLabel('Family', 'family', family.color), family.name, family.summary),
    listGroup('Representative notes', family.notes.map(name => noteButton(name))),
    listGroup('Family feels', family.feels.map(feel => feelButton(feel))));
}

function notePanel() {
  const note = data.notes[state.note];
  const head = panelHead(createLabel('Note', 'note', note.color), state.note, note.summary);
  head.querySelector('h3').after(makeText('p', 'panel-quote', `“${note.reference}”`));
  panel.append(head,
    listGroup('Found in', familiesWith(state.note).map(id => familyButton(id))),
    listGroup('Feels', note.feels.map(feel => feelButton(feel))));
}

function feelPanel() {
  const head = panelHead(createLabel('Feel', 'feel'), state.feel, data.feels[state.feel]);
  head.querySelector('h3').classList.add('is-feel');
  panel.append(head, ...feelDetails(state.feel).slice(1));
}

// feel definition, related families and notes
function feelDetails(feel) {
  const parts = [
    makeText('p', 'sub', data.feels[feel]),
    listGroup('Families with this feel',
      Object.keys(data.families).filter(id => data.families[id].feels.includes(feel)).map(id => familyButton(id))),
    listGroup('Notes with this feel', notesWith(feel).map(name => noteButton(name)))
  ];
  const canCompare = data.comparisons.some(pair => pair.words.includes(feel));
  if (canCompare) {
    const link = document.createElement('a');
    link.className = 'text-link';
    link.href = '#compare';
    link.textContent = 'Compare this feel →';
    parts.push(link);
  }
  return parts;
}

function panelHead(typeLabel, title, text) {
  const head = document.createElement('div');
  head.className = 'panel-group';
  typeLabel.classList.add('label');
  head.append(typeLabel);
  head.append(makeText('h3', 'panel-heading', title), makeText('p', 'sub', text));
  return head;
}

function makeText(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function listGroup(title, items) {
  const group = document.createElement('div');
  group.className = 'panel-group';
  group.append(makeText('p', 'label', title));
  const list = document.createElement('div');
  list.className = 'panel-list';
  list.append(...items);
  group.append(list);
  return group;
}

function feelButton(feel) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'feel-button';
  const label = createLabel(feel, 'feel');
  label.classList.toggle('is-selected', feel === state.feel);
  button.append(label);
  button.addEventListener('click', () => pickFeel(feel));
  return button;
}

function noteButton(name) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip-button';
  button.append(createLabel(name, 'note', data.notes[name].color));
  button.addEventListener('click', () => pickNote(name, familiesWith(name)[0]));
  return button;
}

function familyButton(id) {
  const family = data.families[id];
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip-button';
  button.append(createLabel(family.name, 'family', family.color));
  button.addEventListener('click', () => openFamily(id));
  return button;
}

// update the note rows
function updateNoteRows() {
  const openNotes = state.family ? data.families[state.family].notes : [];

  Object.entries(familyParts).forEach(([id, parts]) => {
    const isOuter = state.family && id !== state.family;
    parts.list.querySelectorAll('.note-button').forEach(button => {
      const name = button.dataset.note;
      let strong;
      if (state.note) strong = name === state.note;
      else if (state.feel) strong = data.notes[name].feels.includes(state.feel);
      else if (isOuter) strong = openNotes.includes(name);
      else if (state.hover) strong = name === state.hover.note;
      else strong = true;

      const pickOrShare = state.note || state.feel || isOuter;
      button.classList.toggle('is-related', Boolean(pickOrShare) && strong);
      button.classList.toggle('is-faded', !strong);
      const sameNote = state.hover && name === state.hover.note && id !== state.hover.family;
      button.classList.toggle('is-related-hover', Boolean(sameNote));
    });
  });
}

// parts made once

function makeFamily(id, family) {
  const field = document.createElement('div');
  field.style.setProperty('--family-color', family.color);

  const group = document.createElement('div');

  const openButton = document.createElement('button');
  openButton.type = 'button';
  openButton.className = 'family-button';
  openButton.append(createLabel(family.name, 'family', family.color));
  openButton.addEventListener('click', () => openFamily(id));

  const list = document.createElement('div');
  list.className = 'note-list';
  family.notes.forEach(name => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'note-button';
    button.dataset.note = name;
    button.append(createLabel(name, 'note', data.notes[name].color));
    button.addEventListener('click', () => pickNote(name, id));
    // hover only on the overview
    button.addEventListener('mouseenter', () => {
      if (state.family) return;
      state.hover = { note: name, family: id };
      updateNoteRows();
    });
    button.addEventListener('mouseleave', () => {
      state.hover = null;
      updateNoteRows();
    });
    list.append(button);
  });

  group.append(openButton, list);
  stage.append(field, group);
  return { group, field, list };
}

function makeMinimap() {
  const minimap = document.createElement('div');
  minimap.className = 'minimap';
  Object.entries(data.families).forEach(([id, family], index) => {
    const position = pointOnCircle({ x: 120, y: 100 }, 70, -90 + index * 45);
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'minimap-dot';
    dot.dataset.family = id;
    dot.setAttribute('aria-label', family.name);
    dot.style.left = `${position.x}px`;
    dot.style.top = `${position.y}px`;
    dot.style.background = family.color;
    dot.addEventListener('click', () => openFamily(id));
    minimap.append(dot);
  });
  return minimap;
}

// helpers

// point on a circle
function pointOnCircle(center, radius, angle) {
  const radians = angle * Math.PI / 180;
  return {
    x: center.x + radius * Math.cos(radians),
    y: center.y + radius * Math.sin(radians)
  };
}

// scale the map to the page width
function fitMap(atlas) {
  if (!atlas.clientWidth) return;  // hidden on small screens
  const scale = Math.min(1, atlas.clientWidth / MAP_WIDTH);
  stage.style.transform = `scale(${scale})`;
  atlas.style.height = `${MAP_HEIGHT * scale}px`;
}

// shrink other drawings to fit
export function fitDrawing(box, width, height, maxScale = 1) {
  const scale = Math.min(maxScale, box.parentElement.clientWidth / width);
  box.style.transform = `scale(${scale})`;
  box.style.transformOrigin = 'top left';
  box.style.marginRight = `${width * (scale - 1)}px`;
  box.style.marginBottom = `${height * (scale - 1)}px`;
}

// map list for small screens
function buildMapList() {
  const list = document.querySelector('#map-list');
  Object.entries(data.families).forEach(([id, family]) => {
    const details = document.createElement('details');
    details.className = 'all-families';
    const summary = document.createElement('summary');
    summary.append(createLabel(family.name, 'family', family.color));
    details.append(summary, makeText('p', 'sub', family.summary), makeText('p', 'label', 'Representative notes'));

    family.notes.forEach(name => {
      const row = document.createElement('div');
      row.className = 'list-note';
      row.append(createLabel(name, 'note', data.notes[name].color));
      data.notes[name].feels.forEach(feel => row.append(createLabel(feel, 'feel')));
      const others = familiesWith(name).filter(other => other !== id).map(other => data.families[other].name);
      if (others.length) row.append(makeText('span', 'sub', `Also in ${others.join(', ')}`));
      details.append(row);
    });

    const feels = document.createElement('div');
    feels.className = 'list-note';
    feels.append(makeText('span', 'label', 'Family feels'));
    family.feels.forEach(feel => feels.append(createLabel(feel, 'feel')));
    details.append(feels);
    list.append(details);
  });

  const details = document.createElement('details');
  details.className = 'all-families';
  const summary = document.createElement('summary');
  summary.textContent = 'All feels';
  details.append(summary);
  Object.entries(data.feels).forEach(([feel, text]) => {
    const row = document.createElement('div');
    row.className = 'list-feel';
    row.append(createLabel(feel, 'feel'), makeText('p', 'sub', text));
    details.append(row);
  });
  list.append(details);
}
