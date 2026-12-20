'use strict';

const explorer = document.querySelector('[data-tmdb-dialog]');
const queryInput = explorer.querySelector('[data-tmdb-query]');
const resultArea = explorer.querySelector('[data-tmdb-results]');
const notice = explorer.querySelector('[data-catalog-info]');
const recovery = explorer.querySelector('[data-recovery]');
const searchPages = explorer.querySelector('[data-search-pages]');
const connectForm = document.querySelector('[data-connect]');
const sourceMessage = document.querySelector('[data-source]');
const disconnect = document.querySelector('[data-disconnect]');
let serverReady = false;
let personalToken = '';
let localOnly = false;
let browseType = 'movie';
let request;
let pageNumber = 1;
let typingTimer;
let connectionRequest;
const remote = () => !localOnly && !!(serverReady || personalToken);

function connectionState() {
  connectForm.hidden = !!personalToken;
  disconnect.hidden = !personalToken;
  sourceMessage.textContent = personalToken
    ? 'Jeton personnel actif dans cet onglet.'
    : serverReady
      ? 'Le serveur PHP est configuré pour TMDB.'
      : 'Catalogue local actif. Tu peux connecter TMDB pour découvrir d’autres titres.';
}

async function checkServer() {
  if (location.protocol === 'file:' || document.documentElement.hasAttribute('data-static')) return;
  try {
    const response = await fetch('./tmdb.php?action=status', {
      cache: 'no-store',
      signal: AbortSignal.timeout(4500),
    });
    if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
      serverReady = (await response.json()).configured === true;
      if (!connectionRequest) connectionState();
      if (serverReady && explorer.open && !personalToken && !localOnly) loadResults(1);
    }
  } catch {
    serverReady = false;
  }
}

function explainError(error) {
  if (error instanceof TypeError || error instanceof SyntaxError)
    return 'Connexion impossible. Vérifie ton réseau et réessaie.';
  return error.name === 'AbortError' ? 'Le serveur met trop de temps à répondre.' : error.message;
}

connectForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const field = connectForm.querySelector('input');
  const token = field.value.trim().replace(/^Bearer\s+/i, '');
  field.value = '';
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
    sourceMessage.textContent =
      'Utilise le jeton de lecture TMDB. La clé v3 se configure dans le fichier .env du serveur.';
    return;
  }
  const submit = connectForm.querySelector('button');
  submit.disabled = true;
  const controller = (connectionRequest = new AbortController());
  const timer = setTimeout(() => controller.abort(), 12000);
  sourceMessage.textContent = 'Vérification auprès de TMDB…';
  try {
    await tmdbPage({ token, signal: controller.signal });
    if (settingsDialog.open && !controller.signal.aborted) {
      personalToken = token;
      connectionState();
    }
  } catch (error) {
    if (settingsDialog.open) sourceMessage.textContent = explainError(error);
  } finally {
    clearTimeout(timer);
    connectionRequest = null;
    submit.disabled = false;
  }
});
disconnect.onclick = () => {
  personalToken = '';
  connectionState();
};
window.addEventListener('pagehide', () => {
  stopLoading();
  personalToken = '';
  connectionRequest?.abort();
  connectForm.reset();
  connectionState();
});
settingsDialog.addEventListener('close', () => {
  connectionRequest?.abort();
  connectForm.reset();
  connectionState();
});

function catalogCard(item, index) {
  const card = createElement('button', 'candidate');
  card.type = 'button';
  const frame = createElement('span', 'candidate-cover');
  frame.append(makePoster(item));
  const existing = index.find(item);
  const favorite = isFavorites();
  const inPlaylist = !activePlaylistId || existing?.playlistId === activePlaylistId;
  const done = existing && (!favorite || existing.favorite) && inPlaylist;
  const label = done
    ? favorite
      ? 'Déjà en favoris'
      : 'Déjà ajouté'
    : favorite
      ? 'Ajouter aux favoris'
      : existing
        ? 'Ajouter à la playlist'
        : 'Ajouter';
  const mark = createElement('span', 'candidate-mark', done ? '✓' : '+');
  mark.setAttribute('aria-hidden', 'true');
  frame.append(mark);
  card.disabled = !!done;
  card.setAttribute('aria-label', label + ' · ' + item.title);
  card.title = label + ' · ' + item.title;
  card.append(
    frame,
    createElement('strong', '', item.title),
    createElement('small', '', [item.year, TYPE_LABELS[item.type]].filter(Boolean).join(' · ')),
  );
  card.onclick = () => {
    const target = new TitleIndex(items).find(item);
    if (target) {
      if (
        activePlaylistId &&
        target.playlistId &&
        activePlaylistId !== target.playlistId &&
        !confirm('Déplacer ce titre dans la playlist sélectionnée ?')
      )
        return;
      if (activePlaylistId) target.playlistId = activePlaylistId;
      if (favorite) target.favorite = true;
      persistItems();
      clearFilters(activePlaylistId);
      render();
    } else if (!addItem(item, activePlaylistId)) return;
    explorer.close();
    showToast(item.title + (favorite ? ' ajouté à tes favoris' : ' ajouté à ta bibliothèque'));
  };
  return card;
}

function stopLoading() {
  clearTimeout(typingTimer);
  request?.abort();
  request = null;
}

async function loadResults(page) {
  stopLoading();
  const controller = (request = new AbortController());
  const query = queryInput.value.trim();
  const online = remote();
  const timer = setTimeout(() => controller.abort('timeout'), 12500);
  pageNumber = page;
  explorer.querySelector('[data-origin]').textContent = online ? 'TMDB' : 'Catalogue local';
  explorer.querySelectorAll('[data-browse]').forEach((button) => {
    button.hidden = !online;
    button.setAttribute('aria-pressed', String(!query && button.dataset.browse === browseType));
  });
  resultArea.replaceChildren();
  searchPages.hidden = recovery.hidden = true;
  notice.textContent = online ? 'Chargement…' : '';
  try {
    const result = online
      ? await tmdbPage({ page, query, type: browseType, token: personalToken, signal: controller.signal })
      : { entries: findLocal(query), pages: 1, page: 1 };
    if (request !== controller) return;
    if (result.pages < page) return loadResults(result.pages);
    const index = new TitleIndex(items);
    resultArea.replaceChildren(...result.entries.map((entry) => catalogCard(entry, index)));
    notice.textContent = result.entries.length
      ? ''
      : result.pages > 1
        ? 'Aucun film ou série sur cette page. Essaie la suivante.'
        : 'Aucun titre trouvé. Essaie un autre nom ou l’ajout manuel.';
    updatePages(searchPages, result.page, result.pages);
    explorer.scrollTop = 0;
  } catch (error) {
    if (request !== controller) return;
    notice.textContent = controller.signal.aborted ? 'TMDB ne répond pas.' : explainError(error);
    recovery.hidden = false;
  } finally {
    clearTimeout(timer);
  }
}

document.querySelector('[data-tmdb-search]').onclick = () => {
  localOnly = false;
  browseType = 'movie';
  queryInput.value = localSearch.value.trim().slice(0, 80);
  explorer.querySelector('h2').textContent = isFavorites() ? 'Ajouter un favori' : 'Ajouter un titre';
  explorer.showModal();
  queryInput.focus();
  loadResults(1);
};
explorer.addEventListener('close', stopLoading);
explorer.querySelector('[data-open-add]').addEventListener('click', () => explorer.close());
explorer.querySelector('[data-tmdb-form]').onsubmit = (event) => {
  event.preventDefault();
  loadResults(1);
};
queryInput.oninput = () => {
  stopLoading();
  if (!remote()) return loadResults(1);
  resultArea.replaceChildren();
  searchPages.hidden = recovery.hidden = true;
  notice.textContent = 'Recherche…';
  typingTimer = setTimeout(() => loadResults(1), 450);
};
explorer.querySelectorAll('[data-browse]').forEach(
  (button) =>
    (button.onclick = () => {
      queryInput.value = '';
      browseType = button.dataset.browse;
      loadResults(1);
    }),
);
explorer.querySelector('[data-retry]').onclick = () => loadResults(pageNumber);
explorer.querySelector('[data-local]').onclick = () => {
  localOnly = true;
  loadResults(1);
};
searchPages.querySelector('[data-previous]').onclick = () => loadResults(pageNumber - 1);
searchPages.querySelector('[data-next]').onclick = () => loadResults(pageNumber + 1);

document
  .querySelectorAll('[data-close-dialog]')
  .forEach((button) => (button.onclick = () => button.closest('dialog').close()));
document.querySelectorAll('dialog').forEach((dialog) =>
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  }),
);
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
connectionState();
checkServer();
