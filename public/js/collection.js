const STORAGE_KEY = 'pellicule.watchlist.v1';
const PLAYLISTS_STORAGE_KEY = 'pellicule.playlists.v1';
const STATUS_LABELS = { 'to-watch': 'À regarder', watching: 'En cours', watched: 'Terminé' };
const TYPE_LABELS = {
  film: 'Film',
  series: 'Série',
  anime: 'Animé',
  documentary: 'Documentaire',
  other: 'Autre',
};
const POSTER_PALETTES = [
  ['#334e47', '#192d3a'],
  ['#b85b42', '#472e3b'],
  ['#4c5979', '#262b45'],
  ['#b68343', '#593b36'],
  ['#416953', '#203d38'],
  ['#a54e57', '#472d50'],
];
const STARTER_ITEMS = [
  {
    id: 'starter-dune',
    title: 'Dune : Deuxième partie',
    type: 'film',
    year: 2024,
    genre: 'Science-fiction',
    status: 'to-watch',
    rating: '',
    favorite: true,
    notes: '',
    poster: '',
    tone: 0,
    createdAt: 4,
  },
  {
    id: 'starter-severance',
    title: 'Severance',
    type: 'series',
    year: 2022,
    genre: 'Thriller',
    status: 'watching',
    rating: '',
    favorite: false,
    notes: 'Reprendre à la saison 2.',
    poster: '',
    tone: 2,
    createdAt: 3,
  },
  {
    id: 'starter-chihiro',
    title: 'Le Voyage de Chihiro',
    type: 'anime',
    year: 2001,
    genre: 'Animation',
    status: 'watched',
    rating: 10,
    favorite: true,
    notes: '',
    poster: '',
    tone: 4,
    createdAt: 2,
  },
  {
    id: 'starter-bear',
    title: 'The Bear',
    type: 'series',
    year: 2022,
    genre: 'Comédie dramatique',
    status: 'to-watch',
    rating: '',
    favorite: false,
    notes: '',
    poster: '',
    tone: 1,
    createdAt: 1,
  },
];

let temporary = false;
let items = readList(STORAGE_KEY, STARTER_ITEMS, validItem);
let playlists = readList(PLAYLISTS_STORAGE_KEY, [], validPlaylist);

let toastTimer;

try {
  localStorage.removeItem('pellicule.tmdb.apiKey');
} catch {
  warnStorage();
}

const toast = document.querySelector('[data-toast]');

function validItem(item) {
  return (
    item &&
    typeof item.id === 'string' &&
    item.id &&
    (!item.year || /^\d{4}$/.test(String(item.year))) &&
    typeof item.title === 'string' &&
    item.title.trim() &&
    Object.hasOwn(TYPE_LABELS, item.type) &&
    Object.hasOwn(STATUS_LABELS, item.status) &&
    (!item.poster || /^https?:\/\//i.test(item.poster)) &&
    (!item.rating || (Number.isInteger(+item.rating) && +item.rating >= 1 && +item.rating <= 10)) &&
    ['notes', 'genre', 'poster', 'playlistId'].every(
      (key) => item[key] == null || typeof item[key] === 'string',
    )
  );
}

function validPlaylist(entry) {
  return (
    entry && typeof entry.id === 'string' && entry.id && typeof entry.name === 'string' && entry.name.trim()
  );
}

function warnStorage() {
  temporary = true;
  document.querySelector('[data-storage-warning]').hidden = false;
}

function readList(key, initial, valid) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return initial.map((item) => ({ ...item }));
    const list = JSON.parse(raw);
    if (!Array.isArray(list) || !list.every(valid)) throw new Error();
    return list;
  } catch {
    warnStorage();
    return [];
  }
}

function persist(key, list) {
  if (temporary) return;
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    warnStorage();
  }
}

function persistItems() {
  persist(STORAGE_KEY, items);
}
function persistPlaylists() {
  persist(PLAYLISTS_STORAGE_KEY, playlists);
}

function showToast(message) {
  if (temporary) message += ' · Non enregistré';
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2600);
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function openDialog(dialog) {
  dialog.showModal();
}

function createId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `media-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function addItem(data, playlistId = '') {
  const existing = items.find((item) => sameTitle(item, data));
  if (existing) {
    showToast('Ce titre est déjà dans ta collection.');
    return false;
  }
  items.unshift({
    id: createId(),
    title: data.title,
    type: data.type || 'film',
    year: data.year || '',
    genre: data.genre || '',
    status: data.status || 'to-watch',
    rating: data.rating || '',
    favorite: false,
    notes: data.notes || '',
    poster: data.poster || '',
    tone: Math.floor(Math.random() * POSTER_PALETTES.length),
    tmdbId: data.tmdbId || '',
    tmdbType: data.tmdbType || '',
    playlistId: data.playlistId !== undefined ? data.playlistId : playlistId,
    createdAt: Date.now(),
  });
  persistItems();
  onItemAdded(items[0]);
  return true;
}

function refreshCollection() {
  if (temporary) return;
  items = readList(STORAGE_KEY, STARTER_ITEMS, validItem);
  playlists = readList(PLAYLISTS_STORAGE_KEY, [], validPlaylist);
  render();
}
window.addEventListener('pageshow', (event) => {
  if (event.persisted) refreshCollection();
});
window.addEventListener('storage', (event) => {
  if ([STORAGE_KEY, PLAYLISTS_STORAGE_KEY, null].includes(event.key)) refreshCollection();
});
