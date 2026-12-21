'use strict';

const activePlaylistId = '';
const bySlug = new Map(localCatalog.map((entry) => [entry.slug, entry]));
const features = ['interstellar', 'dune2', 'silent'];
const picks = [
  'dune2',
  'severance',
  'chihiro',
  'bear',
  'arcane',
  'interstellar',
  'silent',
  'will',
  'inception',
  'summer',
  'dune',
  'lion',
  'march',
  'charlie',
];
const rail = document.querySelector('#rail');
const previous = document.querySelector('[data-prev]');
const next = document.querySelector('[data-next]');
const expand = document.querySelector('.expand');
const slideButtons = document.querySelectorAll('.slide-controls button');
const detail = document.querySelector('[data-detail-dialog]');
const save = document.querySelector('[data-save]');
const view = document.querySelector('[data-view]');
const feedback = detail.querySelector('.feedback');
let selected;
let feature = bySlug.get(features[0]);

function showFeature(index) {
  feature = bySlug.get(features[index]);
  const image = document.querySelector('[data-scene]');
  image.dataset.scene = feature.slug;
  image.src = 'images/scenes/' + feature.slug + '.webp';
  document.querySelector('[data-feature-title]').textContent = feature.title;
  document.querySelector('[data-feature-year]').textContent = feature.year;
  slideButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
}

function render() {
  if (!selected) return;
  const exists = items.some((item) => sameTitle(item, selected));
  save.hidden = exists;
  view.hidden = !exists;
  view.href = 'watchlist.html?titre=' + selected.slug;
}

function onItemAdded(item) {
  render();
  if (detail.open && sameTitle(item, selected)) {
    feedback.textContent = temporary
      ? 'Stockage indisponible. Ajout temporaire uniquement.'
      : 'Ajouté à ta liste « À regarder ».';
    view.focus();
  }
}

function openDetail(entry) {
  selected = entry;
  detail.querySelector('.title-link')?.remove();
  if (window.pellicule) feedback.before(titleLink(entry));
  document.querySelector('#detail-title').textContent = entry.title;
  detail.querySelector('.info-meta').textContent = [TYPE_LABELS[entry.type], entry.year, entry.genre].join(
    '  ·  ',
  );
  detail.querySelector('[data-synopsis]').textContent = entry.synopsis;
  feedback.textContent = '';
  const cover = detail.querySelector('[data-cover]');
  cover.hidden = false;
  loadPoster(cover, entry, () => (cover.hidden = true));
  render();
  openDialog(detail);
}

function tile(entry) {
  const button = createElement('button', 'tile');
  button.type = 'button';
  button.setAttribute('aria-label', 'Découvrir ' + entry.title);
  const frame = createElement('span', 'tile-cover');
  const cover = createElement('img');
  cover.loading = 'lazy';
  cover.width = 500;
  cover.height = 750;
  loadPoster(cover, entry, () => (frame.textContent = entry.title));
  frame.append(cover);
  button.append(
    frame,
    createElement('strong', 'tile-name', entry.title),
    createElement('span', 'tile-meta', entry.year + ' · ' + TYPE_LABELS[entry.type]),
  );
  button.addEventListener('click', () => openDetail(entry));
  return button;
}

function updateArrows() {
  previous.disabled = rail.scrollLeft <= 1;
  next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1;
}

function moveRail(direction) {
  const gap = parseFloat(getComputedStyle(rail).columnGap);
  const step = rail.firstElementChild.getBoundingClientRect().width + gap;
  const visible = Math.max(1, Math.floor((rail.clientWidth + gap + 1) / step));
  rail.scrollBy({ left: direction * visible * step });
}

previous.addEventListener('click', () => moveRail(-1));
next.addEventListener('click', () => moveRail(1));
expand.addEventListener('click', () => {
  const open = rail.classList.toggle('expanded');
  expand.setAttribute('aria-expanded', String(open));
  expand.textContent = open ? 'Réduire' : 'Tout voir';
  document.querySelector('.rail-controls').hidden = open;
  rail.scrollLeft = 0;
  updateArrows();
});
slideButtons.forEach((button, i) => button.addEventListener('click', () => showFeature(i)));
document.querySelector('[data-info]').addEventListener('click', () => openDetail(feature));
save.addEventListener('click', () => addItem(selected));
rail.append(...picks.map((slug) => tile(bySlug.get(slug))));
rail.addEventListener('scroll', updateArrows, { passive: true });
new ResizeObserver(updateArrows).observe(rail);
updateArrows();
