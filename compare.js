// compare predefined pairs of feels

import { createLabel, fitDrawing } from './map.js';


// SVG icons for relationship types
const TYPE_ICONS = {
  overlap: '<circle cx="16" cy="12" r="9"/><circle cx="26" cy="12" r="9"/>',
  broad: '<circle cx="21" cy="12" r="11"/><circle cx="25" cy="14" r="5"/>',
  contrast: '<circle cx="8" cy="12" r="7"/><circle cx="34" cy="12" r="7"/><line x1="17" y1="12" x2="25" y2="12" stroke-dasharray="2 2"/>',
  qualities: '<circle cx="9" cy="12" r="8"/><circle cx="33" cy="12" r="8"/><line x1="18" y1="12" x2="24" y2="12"/><line x1="21" y1="9" x2="21" y2="15"/>'
};

const state = { first: 'Powdery', second: 'Soapy' };
let data;
let hint;
let result;
const feelButtons = {};  // made once to keep keyboard focus

export function buildCompare(scentData) {
  data = scentData;
  const app = document.querySelector('#compare-app');

  const list = document.createElement('div');
  list.className = 'compare-feels';
  Object.keys(data.feels).forEach(feel => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'feel-button';
    button.append(createLabel(feel, 'feel'));
    button.addEventListener('click', () => pick(feel));
    feelButtons[feel] = button;
    list.append(button);
  });

  hint = document.createElement('p');
  hint.className = 'compare-hint';
  hint.setAttribute('aria-live', 'polite');

  result = document.createElement('div');
  result.className = 'compare-result';

  app.append(list, hint, result);
  render();
  window.addEventListener('resize', fitDiagram);
}

// data helpers

function notesWith(feel) {
  return Object.keys(data.notes).filter(name => data.notes[name].feels.includes(feel));
}

function partnersOf(feel) {
  return data.comparisons
    .filter(pair => pair.words.includes(feel))
    .map(pair => pair.words.find(word => word !== feel));
}

function pairOf(a, b) {
  return data.comparisons.find(pair => pair.words.includes(a) && pair.words.includes(b) && a !== b);
}

// clicks

function pick(feel) {
  if (feel === state.first) {
    state.first = null;
    state.second = null;
  } else if (feel === state.second) {
    state.second = null;
  } else if (state.first && partnersOf(state.first).includes(feel)) {
    state.second = feel;
  } else if (partnersOf(feel).length) {
    state.first = feel;  // start again with this feel
    state.second = null;
  }
  render();
}

// drawing

function render() {
  const pair = state.first && state.second ? pairOf(state.first, state.second) : null;
  updateFeelButtons();

  hint.textContent = !state.first ? 'Select a feel to begin.'
    : !pair ? 'Select another feel to compare.'
    : 'Select another feel to change the comparison.';

  result.replaceChildren();
  result.hidden = !state.first;
  if (!state.first) return;

  result.append(typeRow(pair));
  if (pair) {
    result.append(diagram(pair), relationText(pair.relation), comparisonTable(pair));
  } else {
    result.append(singleDiagram(state.first), mobileNotes(state.first), relationText(data.feels[state.first]), candidates());
  }
  fitDiagram();
}

// scale the comparison diagram
function fitDiagram() {
  const box = result.querySelector('.compare-diagram');
  if (box) fitDrawing(box, 760, 420, 0.75);
}

// highlight available comparison partners
function updateFeelButtons() {
  const partners = state.first ? partnersOf(state.first) : [];
  Object.entries(feelButtons).forEach(([feel, button]) => {
    const picked = feel === state.first || feel === state.second;
    const active = state.first ? picked || partners.includes(feel) : partnersOf(feel).length > 0;
    button.classList.toggle('is-faded', !active);
    button.querySelector('.label-feel').classList.toggle('is-selected', picked);
  });
}

// highlight the current relationship type
function typeRow(pair) {
  const row = document.createElement('div');
  row.className = 'compare-types';
  Object.entries(data.comparisonTypes).forEach(([type, name]) => {
    const item = document.createElement('div');
    item.className = 'compare-type';
    item.classList.toggle('is-current', Boolean(pair) && pair.type === type);
    item.innerHTML = `<svg width="42" height="24" aria-hidden="true">${TYPE_ICONS[type]}</svg>`;
    const label = document.createElement('span');
    label.textContent = name;
    item.append(label);
    row.append(item);
  });
  return row;
}

function relationText(text) {
  const p = document.createElement('p');
  p.className = 'compare-relation';
  p.textContent = text;
  return p;
}

// diagrams
// positions are in a 760 x 420 box

function diagram(pair) {
  const [a, b] = pair.type === 'broad' ? [pair.broad, pair.specific] : pair.words;
  const notesA = notesWith(a);
  const notesB = notesWith(b);
  const both = notesA.filter(name => notesB.includes(name));
  const onlyA = notesA.filter(name => !both.includes(name));
  const onlyB = notesB.filter(name => !both.includes(name));
  const y = 200;

  let circles, words, columns;
  if (pair.type === 'overlap') {
    circles = [[290, y, 160], [470, y, 160]];
    words = [[a, 250, y - 105], [b, 510, y - 105]];
    columns = [[205, onlyA], [380, both], [555, onlyB]];
  } else if (pair.type === 'broad' && onlyB.length) {
    // the small circle crosses the edge when it has notes outside
    circles = [[380, y, 190], [560, y + 10, 110]];
    words = [[a, 290, y - 120], [b, 560, y - 60]];
    columns = [[285, onlyA], [505, both], [625, onlyB]];
  } else if (pair.type === 'broad') {
    circles = [[380, y, 190], [480, y + 20, 85]];
    words = [[a, 300, y - 120], [b, 480, y - 30]];
    columns = [[285, onlyA], [480, both.concat(onlyB)]];
  } else if (pair.type === 'contrast') {
    circles = [[180, y, 150], [580, y, 150]];
    words = [[a, 180, y - 90], [b, 580, y - 90]];
    columns = [[180, onlyA], [380, both], [580, onlyB]];
  } else {
    circles = [[240, y, 150], [520, y, 150]];
    words = [[a, 240, y - 90], [b, 520, y - 90]];
    columns = [[240, onlyA], [380, both], [520, onlyB]];
  }

  const box = diagramBox(circles);
  words.forEach(([word, x, wy]) => box.append(place(wordLabel(word), x, wy)));

  if (pair.type === 'contrast') box.append(place(smallText(`← ${pair.context} →`), 380, y));
  if (pair.type === 'qualities') {
    box.append(place(smallText(pair.dimensions[a]), 240, y - 172));
    box.append(place(smallText(pair.dimensions[b]), 520, y - 172));
    box.append(place(wordLabel('+', 'plus'), 380, y - 90));
  }

  columns.forEach(([x, names]) => {
    const offset = pair.type === 'broad' && x >= 480 ? 30 : 0;
    addNoteColumn(box, names, x, y + 20 + offset, both);
  });
  return box;
}

// one feel picked
function singleDiagram(feel) {
  const box = diagramBox([[380, 200, 160]]);
  box.append(place(wordLabel(feel), 380, 95));
  addNoteColumn(box, notesWith(feel), 380, 220, []);
  return box;
}

function diagramBox(circles) {
  const box = document.createElement('div');
  box.className = 'compare-diagram';
  const rings = circles.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  box.innerHTML = `<svg width="760" height="420" aria-hidden="true">${rings}</svg>`;
  return box;
}

function addNoteColumn(box, names, x, centerY, shared) {
  const step = 24;
  names.forEach((name, i) => {
    const y = centerY - (names.length - 1) * step / 2 + i * step;
    box.append(place(noteTag(name, shared.includes(name)), x, y));
  });
}

// small pieces

function place(element, x, y) {
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
  return element;
}

function wordLabel(text, extra = '') {
  const span = document.createElement('span');
  span.className = `compare-word ${extra}`;
  span.textContent = text;
  return span;
}

function smallText(text) {
  const span = document.createElement('span');
  span.className = 'compare-small';
  span.textContent = text;
  return span;
}

// highlight matching notes on hover
function noteTag(name, shared) {
  const tag = document.createElement('span');
  tag.className = 'compare-note';
  tag.classList.toggle('is-shared', shared);
  tag.dataset.note = name;
  tag.style.setProperty('--note-color', data.notes[name].color);
  tag.append(createLabel(name, 'note', data.notes[name].color));
  tag.addEventListener('mouseenter', () => highlight(name, true));
  tag.addEventListener('mouseleave', () => highlight(name, false));
  return tag;
}

function highlight(name, on) {
  result.querySelectorAll(`.compare-note[data-note="${name}"]`).forEach(tag => tag.classList.toggle('is-hovered', on));
}

// buttons for feels it can be compared with
function candidates() {
  const block = document.createElement('div');
  block.className = 'compare-candidates';
  const line = document.createElement('p');
  line.className = 'sub';
  const word = document.createElement('span');
  word.className = 'label-feel';
  word.textContent = state.first;
  line.append('Compare ', word, ' with');
  block.append(line);
  const row = document.createElement('div');
  row.className = 'candidate-row';
  partnersOf(state.first).forEach(feel => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'candidate-button';
    button.append(createLabel(feel, 'feel'), ' →');
    button.addEventListener('click', () => {
      pick(feel);
      feelButtons[feel].focus();  // focus the same feel above
    });
    row.append(button);
  });
  block.append(row);
  return block;
}

// notes listed under the drawing on phones
function mobileNotes(feel) {
  const row = document.createElement('div');
  row.className = 'compare-mobile-notes';
  notesWith(feel).forEach(name => row.append(noteTag(name, false)));
  return row;
}

// comparison table
function comparisonTable(pair) {
  const [a, b] = pair.type === 'broad' ? [pair.broad, pair.specific] : pair.words;
  // split the description into two comparison columns
  const differences = pair.difference.split(';').map(text => text.trim().replace(/\.$/, '') + '.');
  const both = notesWith(a).filter(name => notesWith(b).includes(name));

  const column = word => {
    const i = pair.words.indexOf(word);
    return {
      describes: differences[i] || '',
      example: pair.examples[i],
      notes: notesWith(word)
    };
  };
  const left = column(a);
  const right = column(b);

  const table = document.createElement('table');
  table.className = 'compare-table';
  table.innerHTML = `
    <thead><tr><td></td><th scope="col"></th><th scope="col"></th></tr></thead>
    <tbody>
      <tr><th scope="row">What it describes</th><td></td><td></td></tr>
      <tr><th scope="row">Everyday example</th><td></td><td></td></tr>
      <tr><th scope="row">Notes with this feel</th><td></td><td></td></tr>
    </tbody>`;

  const heads = table.querySelectorAll('thead th');
  heads[0].append(createLabel(a, 'feel'));
  heads[1].append(createLabel(b, 'feel'));

  const describeCells = table.querySelectorAll('tbody tr:nth-child(1) td');
  describeCells[0].textContent = left.describes;
  describeCells[1].textContent = right.describes;

  const exampleCells = table.querySelectorAll('tbody tr:nth-child(2) td');
  [left, right].forEach((side, i) => exampleCells[i].append(example(side.example)));

  const noteCells = table.querySelectorAll('tbody tr:nth-child(3) td');
  [left, right].forEach((side, i) => side.notes.forEach(name => noteCells[i].append(noteTag(name, both.includes(name)))));
  return table;
}

// everyday example tinted with a note color
function example(text) {
  const span = document.createElement('span');
  span.className = 'compare-example';
  const note = data.exampleNotes[text];
  if (note) span.style.setProperty('--note-color', data.notes[note].color);
  span.textContent = `“${text}”`;
  return span;
}
