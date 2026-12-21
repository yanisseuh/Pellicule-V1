let statusFilter = 'all';
let typeFilter = 'all';
let activePlaylistId = '';
const grid = document.querySelector('[data-media-grid]');
const emptyState = document.querySelector('[data-empty-state]');
const localSearch = document.querySelector('[data-local-search]');
const addDialog = document.querySelector('[data-add-dialog]');
const playlistDialog = document.querySelector('[data-playlist-dialog]');
const settingsDialog = document.querySelector('[data-settings-dialog]');
const transfer = document.querySelector('[data-transfer]');
const fileInput = document.querySelector('[data-file]');
document.querySelector('[data-export]').addEventListener('click', () => {
  const backup = JSON.stringify({ version: 1, items, playlists }, null, 2);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
  link.download = 'pellicule-' + new Date().toISOString().slice(0, 10) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
});

document.querySelector('[data-import]').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  if (!file) return;
  fileInput.value = '';
  try {
    if (file.size > 4000000) throw new Error();
    const data = JSON.parse(await file.text());
    if (
      data.version !== 1 ||
      !Array.isArray(data.items) ||
      !data.items.every(validItem) ||
      !Array.isArray(data.playlists) ||
      !data.playlists.every(validPlaylist)
    )
      throw new Error();
    const links = new Map();
    const nextLists = playlists.slice();
    for (const entry of data.playlists) {
      let list = nextLists.find((p) => p.name.toLowerCase() === entry.name.toLowerCase());
      if (!list) {
        list = { id: createId(), name: entry.name, createdAt: Date.now() };
        nextLists.push(list);
      }
      links.set(entry.id, list.id);
    }
    const nextItems = items.slice();
    const known = new TitleIndex(nextItems);
    const ids = new Set(nextItems.map((item) => item.id));
    const previousCount = nextItems.length;
    for (const item of data.items) {
      if (ids.has(item.id) || known.has(item)) continue;
      ids.add(item.id);
      known.add(item);
      nextItems.push({ ...item, playlistId: links.get(item.playlistId) || '' });
    }
    const added = nextItems.length - previousCount;
    items = nextItems;
    playlists = nextLists;
    persistItems();
    if (!window.pellicule?.user) persistPlaylists();
    clearFilters();
    render();
    transfer.textContent = temporary
      ? 'Import temporaire. Stockage indisponible.'
      : added + ' titre(s) ajouté(s). Les fiches existantes ont été conservées.';
  } catch {
    transfer.textContent = 'Sauvegarde invalide. Choisis un export JSON de Pellicule de 4 Mo maximum.';
  }
});

function makePoster(item) {
  if (!posterFor(item)) return fallbackPoster(item);
  const image = createElement('img');
  image.loading = 'lazy';
  loadPoster(image, item, () => image.replaceWith(fallbackPoster(item)));
  return image;
}

function fallbackPoster(item) {
  const poster = createElement('div', 'poster-placeholder');
  const palette = (Number.isInteger(item.tone) && POSTER_PALETTES[item.tone]) || POSTER_PALETTES[0];
  poster.dataset.art = item.id;
  poster.style.setProperty('--poster-a', palette[0]);
  poster.style.setProperty('--poster-b', palette[1]);
  poster.append(createElement('strong', 'poster-title', item.title));
  poster.append(createElement('span', 'poster-year', item.year || 'À DÉCOUVRIR'));
  return poster;
}

const listsDialog = document.querySelector('[data-lists-dialog]');
const typeSelect = document.querySelector('[data-type]');
const sortSelect = document.querySelector('[data-sort]');
const pager = document.querySelector('[data-library-pages]');
const activeList = document.querySelector('[data-active-list]');
const isFavorites = () => location.hash === '#favoris';
let currentPage = 1;
const pageSize = 24;

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', '#i-' + name);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

function updatePages(nav, page, total) {
  nav.hidden = total <= 1;
  nav.querySelector('[data-progress]').textContent = page + ' / ' + total;
  nav.querySelector('[data-previous]').disabled = page === 1;
  nav.querySelector('[data-next]').disabled = page >= total;
}

function makeCard(item) {
  const card = createElement('article', 'film-card');
  card.dataset.id = item.id;
  const art = createElement('div', 'film-art');
  const open = createElement('button', 'cover-button');
  open.type = 'button';
  open.setAttribute('aria-label', 'Voir la fiche de ' + item.title);
  open.append(makePoster(item));
  open.addEventListener('click', () => showFilm(item));
  const favorite = createElement('button', 'heart');
  favorite.type = 'button';
  favorite.append(icon('heart'));
  function paintHeart() {
    favorite.setAttribute(
      'aria-label',
      (item.favorite ? 'Retirer des favoris · ' : 'Ajouter aux favoris · ') + item.title,
    );
    favorite.setAttribute('aria-pressed', String(!!item.favorite));
  }
  paintHeart();
  favorite.addEventListener('click', () => {
    item.favorite = !item.favorite;
    persistItems();
    if (isFavorites()) render();
    else { paintHeart(); renderFeature(); }
  });
  const status = createElement('label', 'status-chip');
  status.dataset.status = item.status;
  const select = createElement('select');
  select.setAttribute('aria-label', 'Statut de ' + item.title);
  for (const [key, label] of Object.entries(STATUS_LABELS)) {
    select.add(new Option(label, key, false, item.status === key));
  }
  select.addEventListener('change', () => {
    item.status = select.value;
    if (item.status === 'watched') item.watchedAt = Date.now();
    persistItems();
    render();
  });
  status.append(createElement('span', '', STATUS_LABELS[item.status]), icon('down'), select);
  art.append(open, favorite, status);
  const title = createElement('h2', 'film-name', item.title);
  title.title = item.title;
  const edit = createElement('button', 'pencil');
  edit.setAttribute('aria-label', 'Éditer la fiche de ' + item.title);
  edit.append(icon('edit'));
  edit.addEventListener('click', () => openEditor(item));
  const row = createElement('div', 'name-line');
  row.append(title, edit);
  const meta = createElement('div', 'film-meta');
  meta.append(
    createElement('span', '', [item.year, TYPE_LABELS[item.type], item.genre].filter(Boolean).join(' · ')),
  );
  if (item.rating) {
    const rating = createElement('span', 'stars');
    rating.append(icon('star'), String(item.rating / 2));
    rating.setAttribute('aria-label', item.rating / 2 + ' sur 5');
    meta.append(rating);
  }
  card.append(art, row, meta);
  if (item.notes) {
    const notes = createElement('p', 'film-note', item.notes);
    notes.title = item.notes;
    card.append(notes);
  }
  return card;
}

const genreFilter = document.querySelector('#genre-filter');
const yearFilter = document.querySelector('#year-filter');
const mobileQuery = document.querySelector('.mobile-query');
mobileQuery.oninput = () => {
  localSearch.value = mobileQuery.value;
  localSearch.dispatchEvent(new Event('input'));
};
genreFilter.onchange = yearFilter.onchange = resetPage;

function updateFilter(select, values) {
  const selected = select.value;
  select.replaceChildren(select.options[0]);
  for (const value of new Set(values.filter(Boolean))) select.add(new Option(value,value));
  select.value = selected;
  if (select.selectedIndex < 0) select.selectedIndex = 0;
}

function clearFilters(playlistId = '') {
  currentPage = 1;
  statusFilter = 'all';
  typeSelect.value = typeFilter = 'all';
  activePlaylistId = playlistId;
  genreFilter.value = yearFilter.value = mobileQuery.value = localSearch.value = '';
}

function render() {
  renderFeature();
  const favorites = isFavorites();
  document.body.classList.toggle('favorites', favorites);
  const heading = favorites ? 'Mes favoris' : 'Ma bibliothèque';
  document.querySelector('[data-heading]').textContent = heading;
  document.title = 'Pellicule — ' + (feature.querySelector('h1')?.textContent || heading);
  document.querySelector('[data-add-label]').textContent = favorites
    ? 'Ajouter un favori'
    : 'Ajouter un titre';
  localSearch.setAttribute(
    'aria-label',
    favorites ? 'Rechercher dans mes favoris' : 'Rechercher dans ma bibliothèque',
  );
  const libraryLink = document.querySelector('[data-reset-filters]');
  const favoritesLink = document.querySelector('.favorites-link');
  (favorites ? favoritesLink : libraryLink).setAttribute('aria-current', 'page');
  (favorites ? libraryLink : favoritesLink).removeAttribute('aria-current');
  const list = playlists.find((entry) => entry.id === activePlaylistId);
  if (!list) activePlaylistId = '';
  activeList.hidden = !list;
  activeList.textContent = list ? list.name + ' ×' : '';
  mobileQuery.value = localSearch.value;
  updateFilter(genreFilter,items.flatMap(item => (item.genre || '').split(', ')).sort());
  updateFilter(yearFilter,items.map(item => item.year).sort((a,b)=>b-a));
  const result = filteredLibrary(items, {
    genre: genreFilter.value,
    year: yearFilter.value,
    favorites,
    query: localSearch.value,
    playlist: activePlaylistId,
    type: typeFilter,
    status: statusFilter,
    sort: sortSelect.value,
    page: currentPage,
    size: pageSize,
  });
  currentPage = result.page;
  document.querySelectorAll('[data-status-filter]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.statusFilter === statusFilter));
    button.querySelector('span').textContent = result.counts[button.dataset.statusFilter];
  });
  grid.replaceChildren(...result.entries.map(makeCard));
  if (listsDialog.open) renderPlaylists();
  updatePages(pager, currentPage, result.pages);
  emptyState.hidden = result.entries.length > 0;
  grid.hidden = !emptyState.hidden;
  if (emptyState.hidden) return;
  const empty = !items.some((item) => !favorites || item.favorite);
  const title = empty
    ? favorites
      ? 'Tes coups de cœur apparaîtront ici.'
      : 'Ta première séance t’attend.'
    : 'Aucun titre trouvé';
  const copy = empty
    ? favorites
      ? 'Touche le cœur d’une affiche pour la retrouver ici.'
      : 'Explore le catalogue pour ajouter un film ou une série.'
    : 'Essaie un autre titre ou modifie les filtres.';
  emptyState.querySelector('[data-empty-title]').textContent = title;
  emptyState.querySelector('[data-empty-copy]').textContent = copy;
  const action = emptyState.querySelector('[data-empty-action]');
  action.textContent = empty
    ? favorites
      ? 'Ma bibliothèque'
      : 'Explorer le catalogue'
    : 'Effacer les filtres';
  action.onclick = () => {
    if (!empty) {
      clearFilters();
      render();
    } else document.querySelector(favorites ? '[data-reset-filters]' : '[data-tmdb-search]').click();
  };
}

function renderPlaylists() {
  const list = document.querySelector('[data-playlist-list]');
  const counts = new Map();
  for (const item of items)
    if (item.playlistId) counts.set(item.playlistId, (counts.get(item.playlistId) || 0) + 1);
  list.replaceChildren();
  if (!playlists.length) {
    list.append(createElement('p', 'playlist-empty', 'Crée une playlist pour organiser tes titres.'));
  }

  playlists.forEach((playlist) => {
    const entry = createElement('div', 'playlist-entry');
    const filter = createElement('button', 'side-link playlist-filter');
    filter.type = 'button';
    filter.setAttribute('aria-pressed', String(activePlaylistId === playlist.id));
    filter.setAttribute('aria-label', `Afficher la playlist ${playlist.name}`);
    const label = createElement('span', 'side-link-text');
    label.append(icon('list'), createElement('span', 'playlist-name', playlist.name));
    const count = counts.get(playlist.id) || 0;
    filter.append(label, createElement('span', 'side-count', String(count)));
    filter.addEventListener('click', () => {
      activePlaylistId = activePlaylistId === playlist.id ? '' : playlist.id;
      listsDialog.close();
      clearFilters(activePlaylistId);
      document
        .querySelectorAll('[data-status-filter]')
        .forEach((button) =>
          button.setAttribute('aria-pressed', String(button.dataset.statusFilter === 'all')),
        );
      render();
    });
    entry.append(filter);

    const actions = createElement('span', 'playlist-actions');
    const edit = createElement('button', 'playlist-action');
    edit.append(icon('edit'));
    edit.type = 'button';
    edit.setAttribute('aria-label', `Renommer la playlist ${playlist.name}`);
    edit.title = 'Renommer';
    edit.addEventListener('click', () => openPlaylistDialog(playlist));
    const remove = createElement('button', 'playlist-action', '×');
    remove.type = 'button';
    remove.dataset.deletePlaylist = playlist.id;
    remove.setAttribute('aria-label', `Supprimer la playlist ${playlist.name}`);
    remove.title = 'Supprimer';
    remove.addEventListener('click', () => {
      if (
        !window.confirm(
          `Supprimer la playlist « ${playlist.name} » ? Les titres resteront dans ta collection.`,
        )
      )
        return;
      playlists = playlists.filter((entry) => entry.id !== playlist.id);
      items.forEach((item) => {
        if (item.playlistId === playlist.id) item.playlistId = '';
      });
      if (activePlaylistId === playlist.id) activePlaylistId = '';
      if (!window.pellicule?.user) persistPlaylists();
      persistItems();
      render();
      showToast(`Playlist « ${playlist.name} » supprimée`);
    });
    actions.append(edit, remove);
    entry.append(actions);
    list.append(entry);
  });
}

function renderPlaylistSelect() {
  const select = document.querySelector('#media-playlist');
  const selectedId = playlists.some((playlist) => playlist.id === select.value)
    ? select.value
    : playlists.some((playlist) => playlist.id === activePlaylistId)
      ? activePlaylistId
      : '';
  select.replaceChildren();
  select.append(createElement('option', '', 'Aucune playlist'));
  select.options[0].value = '';
  playlists.forEach((playlist) => {
    const option = createElement('option', '', playlist.name);
    option.value = playlist.id;
    select.append(option);
  });
  select.value = selectedId;
}

function openPlaylistDialog(playlist = null) {
  const form = document.querySelector('[data-playlist-form]');
  form.reset();
  form.elements.playlistId.value = playlist?.id || '';
  form.elements.name.setCustomValidity('');
  form.elements.name.value = playlist?.name || '';
  document.querySelector('[data-playlist-dialog] h2').textContent = playlist
    ? 'Renommer la playlist'
    : 'Nouvelle playlist';
  document.querySelector('[data-playlist-submit]').textContent = playlist
    ? 'Enregistrer'
    : 'Créer la playlist';
  openDialog(playlistDialog);
  form.elements.name.focus();
}

const editor = document.querySelector('[data-add-form]');
let editing = null;
function openEditor(item = null) {
  editing = item;
  document.querySelector('[data-remove-title]').hidden = !item;
  renderPlaylistSelect();
  editor.reset();
  editor.elements.title.setCustomValidity('');
  document.querySelector('#add-title').textContent = item ? 'Modifier la fiche' : 'Ajouter à ma collection';
  editor.querySelector('[type=submit]').textContent = item ? 'Enregistrer' : 'Ajouter à la liste';
  if (item) {
    for (const field of editor.elements) if (field.name) field.value = item[field.name] ?? '';
  } else editor.elements.playlistId.value = activePlaylistId;
  openDialog(addDialog);
  editor.elements.title.focus();
}

editor.addEventListener('input', () => editor.elements.title.setCustomValidity(''));
editor.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(editor));
  for (const key of Object.keys(data)) data[key] = data[key].trim();
  if (!data.title || items.some((item) => item.id !== editing?.id && sameTitle(item, data))) {
    editor.elements.title.setCustomValidity(
      data.title ? 'Ce titre est déjà dans ta collection.' : 'Saisis un titre.',
    );
    editor.elements.title.reportValidity();
    return;
  }
  if (editing) {
    const current = items.find((item) => item.id === editing.id);
    if (!current) {
      addDialog.close();
      showToast('Ce titre a été retiré dans un autre onglet.');
      return;
    }
    if (data.status === 'watched' && current.status !== 'watched') data.watchedAt = Date.now();
    Object.assign(current, data);
    persistItems();
    render();
  } else if (!addItem(data)) return;
  addDialog.close();
  showToast(data.title + (editing ? ' modifié' : ' ajouté à ta collection'));
});

document.querySelector('[data-create-playlist]').addEventListener('click', () => openPlaylistDialog());
document.querySelector('[data-playlist-form]').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const playlistId = form.elements.playlistId.value;
  const name = form.elements.name.value.trim();
  if (!name) return;
  const duplicate = playlists.some(
    (playlist) =>
      playlist.id !== playlistId && playlist.name.toLocaleLowerCase('fr') === name.toLocaleLowerCase('fr'),
  );
  if (duplicate) {
    form.elements.name.setCustomValidity('Une playlist porte déjà ce nom.');
    form.elements.name.reportValidity();
    form.elements.name.addEventListener('input', () => form.elements.name.setCustomValidity(''), {
      once: true,
    });
    return;
  }

  if (playlistId) {
    const playlist = playlists.find((entry) => entry.id === playlistId);
    if (!playlist) return;
    playlist.name = name;
    showToast(`Playlist renommée en « ${name} »`);
  } else {
    const playlist = { id: createId(), name, createdAt: Date.now() };
    playlists.unshift(playlist);
    listsDialog.close();
    clearFilters(playlist.id);
    showToast(`Playlist « ${name} » créée`);
  }

  persistPlaylists();
  playlistDialog.close();
  render();
});

document
  .querySelectorAll('[data-open-add]')
  .forEach((button) => button.addEventListener('click', () => openEditor()));
document.querySelector('[data-open-settings]').addEventListener('click', () => {
  openDialog(settingsDialog);
});

document.querySelector('[data-remove-title]').addEventListener('click', () => {
  if (!editing || !confirm('Retirer « ' + editing.title + ' » de ta bibliothèque ?')) return;
  const removed = editing.id;
  const card = [...grid.children].find(entry=>entry.dataset.id===removed);
  if (card && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const rect = card.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.inert = true;
    Object.assign(ghost.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',zIndex:5});
    document.body.append(ghost);
    ghost.animate([{opacity:1},{opacity:0,transform:'scale(.94)'}],180).finished.finally(()=>ghost.remove());
  }
  items = items.filter((item) => item.id !== removed);
  persistItems();
  addDialog.close();
  render();
  showToast('Titre retiré de ta bibliothèque');
});
document.querySelector('[data-lists]').addEventListener('click', () => {
  renderPlaylists();
  listsDialog.showModal();
});
activeList.addEventListener('click', () => {
  clearFilters();
  render();
});
function resetPage() {
  currentPage = 1;
  render();
}
document.querySelectorAll('[data-status-filter]').forEach((button) =>
  button.addEventListener('click', () => {
    statusFilter = button.dataset.statusFilter;
    resetPage();
  }),
);
typeSelect.addEventListener('change', () => {
  typeFilter = typeSelect.value;
  resetPage();
});
sortSelect.addEventListener('change', resetPage);
let filterFrame;
localSearch.addEventListener('input', () => {
  cancelAnimationFrame(filterFrame);
  filterFrame = requestAnimationFrame(resetPage);
});
function movePage(delta) {
  currentPage += delta;
  render();
  document.querySelector('.shelf-tools').scrollIntoView({ block: 'start' });
}
pager.querySelector('[data-previous]').onclick = () => movePage(-1);
pager.querySelector('[data-next]').onclick = () => movePage(1);

function onItemAdded(item) {
  if (isFavorites()) {
    item.favorite = true;
    persistItems();
  }
  clearFilters(item.playlistId);
  sortSelect.value = 'recent';
  render();
}

function showLocation() {
  clearFilters();
  if (!isFavorites()) {
    const slug = new URLSearchParams(location.search).get('titre');
    const target = localCatalog.find((entry) => entry.slug === slug);
    if (target) localSearch.value = items.find((item) => sameTitle(item, target))?.title || target.title;
  }
  render();
}
for (const link of document.querySelectorAll('[data-reset-filters], .favorites-link')) {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (location.href === link.href) {
      event.preventDefault();
      showLocation();
    } else if (location.protocol !== 'file:' && location.search) {
      event.preventDefault();
      history.pushState(null, '', link.href);
      showLocation();
    }
  });
}
window.addEventListener('popstate', showLocation);
showLocation();
