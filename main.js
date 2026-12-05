// load data.json and draw each part of the page

import { buildMap, createLabel, fitDrawing } from './map.js';
import { buildCompare } from './compare.js';

fetch('data.json')
  .then(response => response.json())
  .then(data => {
    colorCaptionMarkers(data);
    drawHero(data);
    drawLearnLayers(data);
    drawConnect(data);
    buildFamilyTable(data);
    buildMap(data);
    buildCompare(data);
    fitDrawings();
    window.addEventListener('resize', fitDrawings);
  })
  .catch(error => {
    console.error('Could not load data.json', error);
  });

// shrink drawings on small screens
function fitDrawings() {
  fitDrawing(document.querySelector('#hero-ring'), 640, 460);
  document.querySelectorAll('.learn-art').forEach(box => {
    if (box.classList.contains('wide')) fitDrawing(box, 500, 300);
    else fitDrawing(box, 320, 260);
  });
}

// header menu shows the current section
const navLinks = document.querySelectorAll('.site-header nav a');

function markCurrentSection() {
  let current = null;
  navLinks.forEach(link => {
    const section = document.querySelector(link.getAttribute('href'));
    // a section counts once its top passes the middle of the screen
    if (section.getBoundingClientRect().top < window.innerHeight / 2) current = link;
  });
  // About is short, so the page bottom counts as About
  if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 2) current = navLinks[navLinks.length - 1];
  navLinks.forEach(link => link.classList.toggle('current', link === current));
}

window.addEventListener('scroll', markCurrentSection);
markCurrentSection();

// Learn 3 table
function buildFamilyTable(data) {
  const rows = document.querySelector('#family-rows');

  Object.values(data.families).forEach(family => {
    const row = document.createElement('tr');

    const name = document.createElement('th');
    name.scope = 'row';
    name.append(createLabel(family.name, 'family', family.color));

    const notes = document.createElement('td');
    family.notes.forEach(note => notes.append(createLabel(note, 'note', data.notes[note].color)));

    const feels = document.createElement('td');
    family.feels.forEach(feel => feels.append(createLabel(feel, 'feel')));

    row.append(name, notes, feels);
    rows.append(row);
  });
}

// Hero and Learn drawings

function place(element, x, y) {
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
  return element;
}

// soft color field
function field(color, size, opacity) {
  const div = document.createElement('div');
  div.className = 'art-field';
  div.style.width = `${size}px`;
  div.style.height = `${size}px`;
  div.style.opacity = opacity;
  div.style.background = `radial-gradient(circle, ${color} 0%, rgba(255, 255, 255, 0) 66%)`;
  return div;
}

function piece(label, className, opacity = 1) {
  const div = document.createElement('div');
  div.className = `art-piece ${className}`;
  div.style.opacity = opacity;
  div.append(label);
  return div;
}

// caption markers use colors from the data
function colorCaptionMarkers(data) {
  document.querySelectorAll('[data-family-color]').forEach(el => {
    el.style.background = data.families[el.dataset.familyColor].color;
  });
  document.querySelectorAll('[data-note-color]').forEach(el => {
    el.style.background = data.notes[el.dataset.noteColor].color;
  });
}

// Hero ring
function drawHero(data) {
  const box = document.querySelector('#hero-ring');
  Object.values(data.families).forEach((family, index) => {
    const angle = (-90 + index * 45) * Math.PI / 180;
    const x = 320 + 190 * Math.cos(angle);
    const y = 230 + 190 * Math.sin(angle);
    box.append(place(field(family.color, 200, 0.55), x, y + 8));
    box.append(place(piece(createLabel(family.name, 'family', family.color), 'art-family small'), x, y));
  });
}

// Learn 1
function drawLearnLayers(data) {
  const floral = data.families.floral;
  const cx = 160;
  const cy = 130;
  const spots = [[cx - 70, cy - 78], [cx + 70, cy - 78], [cx + 70, cy + 66], [cx - 70, cy + 66]];

  document.querySelectorAll('.learn-art[data-layer]').forEach(box => {
    const layer = Number(box.dataset.layer);
    box.append(place(field(floral.color, 220, 1), cx, cy));
    // highlight the current layer
    box.append(place(piece(createLabel('Floral', 'family', floral.color), 'art-family big', layer === 1 ? 1 : 0.3), cx, cy));
    if (layer === 1) return;

    floral.notes.forEach((name, i) => {
      const isRose = name === 'Rose';
      const [x, y] = spots[i];
      if (isRose) box.append(place(field(data.notes.Rose.color, 130, layer === 2 ? 0.7 : 0.35), x, y));
      const strong = isRose && layer === 2 ? 1 : isRose ? 1 : 0.3;
      const note = piece(createLabel(name, 'note', data.notes[name].color), 'art-note', layer === 3 && !isRose ? 0.2 : strong);
      if (isRose && layer === 2) note.classList.add('is-selected');
      box.append(place(note, x, y));
    });

    if (layer === 3) {
      const feels = document.createElement('div');
      feels.className = 'art-piece art-feels';
      data.notes.Rose.feels.forEach(feel => feels.append(createLabel(feel, 'feel')));
      box.append(place(feels, spots[0][0], spots[0][1] + 44));
    }
  });
}

// Learn 2
function drawConnect(data) {
  const shared = 'Vanilla';
  const groups = ['ambree', 'floriental', 'gourmand'];

  function familyList(id, size, hoverMarker) {
    const family = data.families[id];
    const group = document.createElement('div');
    group.className = `art-piece art-group ${size}`;
    group.append(createLabel(family.name, 'family', family.color));
    const list = document.createElement('div');
    list.className = 'art-list';
    family.notes.forEach(name => {
      const label = createLabel(name, 'note', data.notes[name].color);
      if (name === shared) label.classList.add(hoverMarker);
      else label.style.opacity = 0.3;
      list.append(label);
    });
    group.append(list);
    return group;
  }

  // first drawing
  const overview = document.querySelector('#connect-overview');
  groups.forEach((id, i) => {
    const x = 90 + i * 160;
    overview.append(place(field(data.families[id].color, 160, 0.55), x, 160));
    overview.append(place(familyList(id, 'medium', i === 0 ? 'is-pointed' : 'is-related-hover'), x, 90));
  });

  // second drawing
  const open = document.querySelector('#connect-open');
  const ambree = data.families.ambree;
  const cx = 150;
  const cy = 150;
  const spots = [[cx - 70, cy - 78], [cx + 70, cy - 78], [cx + 70, cy + 66], [cx - 70, cy + 66]];
  open.append(place(field(ambree.color, 220, 1), cx, cy));
  open.append(place(piece(createLabel('Ambrée', 'family', ambree.color), 'art-family big', 0.3), cx, cy));
  ambree.notes.forEach((name, i) => {
    const [x, y] = spots[i];
    open.append(place(piece(createLabel(name, 'note', data.notes[name].color), 'art-note', name === shared ? 1 : 0.3), x, y));
  });

  const [vx, vy] = spots[ambree.notes.indexOf(shared)];
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'art-lines');
  [['floriental', 14], ['gourmand', 164]].forEach(([id, y]) => {
    open.append(place(field(data.families[id].color, 150, 0.55), 410, y + 60));
    open.append(place(familyList(id, 'small', 'is-strong'), 410, y));
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', vx + 8);
    line.setAttribute('y1', vy);
    line.setAttribute('x2', 345);
    line.setAttribute('y2', y + 50);
    svg.append(line);
  });
  open.append(svg);
}
