let tmdbAvailable = false;
const tmdbDialog = document.querySelector('[data-tmdb-dialog]');
const searchInput = document.querySelector('[data-tmdb-query]');
const results = document.querySelector('[data-tmdb-results]');
let pendingSearch;

function updateConnectionState(available) {
  tmdbAvailable = available;
  if (document.querySelector('[data-tmdb-state]')) {
    document.querySelector('[data-tmdb-state]').classList.toggle('is-connected', available);
    document.querySelector('[data-tmdb-label]').textContent = available
      ? 'TMDB configuré'
      : 'Catalogue local';
    document.querySelector('[data-source]').textContent = available
      ? 'Les recherches passent par le serveur. Les affiches viennent de TMDB.'
      : 'Le catalogue local contient ' +
        localCatalog.length +
        ' titres. Utilise l’ajout manuel pour les autres ou configure TMDB sur ton serveur.';
  }
  document.querySelector('[data-catalog-info]').textContent = available
    ? 'Saisis un titre et lance la recherche sur TMDB.'
    : 'Sélection locale de ' + localCatalog.length + ' titres. Tu peux aussi ajouter une fiche manuellement.';
}

async function checkTmdbStatus() {
  if (location.protocol === 'file:' || document.documentElement.hasAttribute('data-static')) return;
  try {
    const response = await fetch(tmdbEndpoint + '?action=status', {
      cache: 'no-store',
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
    if ((await response.json()).configured === true) {
      updateConnectionState(true);
      if (tmdbDialog.open) results.replaceChildren();
    }
  } catch {
    updateConnectionState(false);
  }
}

function resultRow(data) {
  const row = createElement('div', 'tmdb-result');
  const cover = createElement('span', 'result-poster-fallback', data.title.charAt(0));
  if (posterFor(data)) {
    const image = createElement('img');
    image.loading = 'lazy';
    loadPoster(image, data, () => image.replaceWith(cover));
    row.append(image);
  } else row.append(cover);
  const info = createElement('div');
  info.append(
    createElement('h3', 'tmdb-result-title', data.title),
    createElement('p', 'tmdb-result-meta', [TYPE_LABELS[data.type], data.year].filter(Boolean).join(' · ')),
  );
  const exists = items.some((item) => sameTitle(item, data));
  const add = createElement('button', 'tmdb-add', exists ? 'Déjà ajouté' : 'Ajouter');
  add.disabled = exists;
  add.type = 'button';
  add.setAttribute('aria-label', add.textContent + ' — ' + data.title);
  add.addEventListener('click', () => {
    if (!addItem(data, activePlaylistId)) return;
    tmdbDialog.close();
    showToast(data.title + ' ajouté à ta collection');
  });
  if (window.pellicule) info.append(titleLink(data));
  row.append(info, add);
  return row;
}

async function searchCatalog(query,page = 1) {
  pendingSearch?.abort();
  const controller = new AbortController();
  pendingSearch = controller;
  results.replaceChildren();
  if (!tmdbAvailable) {
    results.append(...findLocal(query).map(resultRow));
    if (!results.childElementCount)
      results.append(
        createElement('p', 'tmdb-message', 'Aucun résultat dans cette sélection. Utilise l’ajout manuel.'),
      );
    return;
  }
  if (!query) return;
  results.append(createElement('p', 'tmdb-message', 'Recherche en cours…'));
  const timer = setTimeout(() => controller.abort('timeout'), 12000);
  try {
    const params = new URLSearchParams({ action: 'search', q: query, page });
    const response = await fetch(tmdbEndpoint + '?' + params, { signal: controller.signal });
    const data = await response.json();
    if (controller.signal.aborted) return;
    if (!response.ok || !Array.isArray(data.results)) {
      results.replaceChildren(
        createElement('p', 'tmdb-message error', data.error || 'Recherche impossible.'),
      );
      return;
    }
    results.replaceChildren(...data.results.map(fromTmdb).map(resultRow));
    for (const step of [-1,1]) {
      if (page+step<1 || page+step>data.total_pages) continue;
      const button = createElement('button','tmdb-add',step===1 ? 'Suivant' : 'Précédent');
      button.onclick = () => searchCatalog(query,page+step);
      results.append(button);
    }
    results.scrollTop = 0;
    if (!data.results.length)
      results.append(createElement('p', 'tmdb-message', 'Aucun film ou série trouvé.'));
  } catch {
    if (!controller.signal.aborted || controller.signal.reason === 'timeout') {
      results.replaceChildren(
        createElement('p', 'tmdb-message error', 'TMDB ne répond pas. Réessaie ou utilise l’ajout manuel.'),
      );
    }
  } finally {
    clearTimeout(timer);
  }
}

document.querySelector('[data-tmdb-search]').addEventListener('click', () => {
  searchInput.value = document.querySelector('[data-local-search]')?.value.trim().slice(0, 80) || '';
  openDialog(tmdbDialog);
  searchInput.focus();
  searchCatalog(searchInput.value);
});
tmdbDialog.addEventListener('close', () => {
  clearTimeout(searchDelay);
  pendingSearch?.abort();
});
let searchDelay;
searchInput.addEventListener('input', () => {
  clearTimeout(searchDelay);
  pendingSearch?.abort();
  if (!tmdbAvailable || !searchInput.value.trim()) searchCatalog(searchInput.value.trim());
  else {
    results.replaceChildren();
    searchDelay = setTimeout(()=>searchCatalog(searchInput.value.trim()),450);
  }
});

document.querySelectorAll('[data-close-dialog]').forEach((button) =>
  button.addEventListener('click', () => {
    const dialog = document.querySelector(`[data-${button.dataset.closeDialog}-dialog]`);
    if (dialog?.open) dialog.close();
  }),
);
document.querySelectorAll('dialog').forEach((dialog) =>
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  }),
);

document.querySelector('[data-tmdb-form]').addEventListener('submit', (event) => {
  event.preventDefault();
  clearTimeout(searchDelay);
  const query = String(new FormData(event.currentTarget).get('query')).trim();
  searchCatalog(query);
});

document.addEventListener('keydown', (event) => {
  if (
    event.key !== '/' ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    document.querySelector('dialog[open]') ||
    event.target.matches('input,select,textarea,[contenteditable]')
  )
    return;
  event.preventDefault();
  document.querySelector('[data-tmdb-search]').click();
});
updateConnectionState(false);
checkTmdbStatus();
