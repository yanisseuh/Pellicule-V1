const feature = document.querySelector('#feature');

function showFilm(item) {
  const url = new URL(location.href);
  url.searchParams.set('film', item.id);
  history.pushState({ film: true }, '', url);
  renderFeature();
  document.title = 'Pellicule — ' + item.title;
  window.scrollTo(0, 0);
  feature.querySelector('h1').focus();
}

function renderFeature() {
  const favorites = isFavorites();
  const list = favorites ? items.filter((item) => item.favorite) : items;
  const watched = list.filter((item) => item.status === 'watched').length;
  document.querySelector('#summary').textContent =
    (favorites ? 'Coups de cœur' : 'Collection') +
    '  /  ' +
    list.length +
    ' titre' +
    (list.length === 1 ? '' : 's') +
    '  ·  ' +
    watched +
    ' terminé' +
    (watched === 1 ? '' : 's');
  const id = new URLSearchParams(location.search).get('film');
  const film = items.find((item) => item.id === id);
  document.body.classList.toggle('detail-view', !!film);
  feature.replaceChildren();
  feature.hidden = !film && !list.length;
  if (feature.hidden) return;
  const next = film || list.find((item) => item.status === 'watching') || list[0];
  const entry = localMatch(next);
  const scene = createElement('div', 'scene');
  const poster = makePoster(next);
  const path = posterFor(next);
  if (path) {
    const backdrop = createElement('img', 'still');
    backdrop.alt = '';
    backdrop.referrerPolicy = 'no-referrer';
    const wide = ['interstellar', 'silent', 'dune2'].includes(entry?.slug);
    backdrop.src = wide ? 'images/scenes/' + entry.slug + '.webp' : path;
    if (!wide) backdrop.classList.add('soft');
    scene.append(backdrop);
  }
  const cover = createElement('div', 'feature-cover');
  cover.append(poster);
  const text = createElement('div', 'story');
  const label = film
    ? STATUS_LABELS[next.status]
    : favorites
      ? 'Dans mes favoris'
      : next.status === 'watching'
        ? 'À reprendre'
        : 'Dans ma collection';
  const heading = createElement(film ? 'h1' : 'h2', '', next.title);
  heading.tabIndex = -1;
  text.append(
    createElement('small', '', label),
    heading,
    createElement(
      'p',
      'facts',
      [
        next.year,
        TYPE_LABELS[next.type],
        next.genre || entry?.genre,
        next.rating && '★ ' + next.rating / 2 + '/5',
      ]
        .filter(Boolean)
        .join('   ·   '),
    ),
  );
  if (film) {
    text.append(createElement('p', '', next.synopsis || entry?.synopsis || 'Synopsis indisponible.'));
    if (next.notes) text.append(createElement('blockquote', '', next.notes));
    const edit = createElement('button', 'solid', 'Modifier ma fiche');
    edit.onclick = () => openEditor(next);
    const heart = createElement(
      'button',
      'ghost',
      next.favorite ? '♥ Retirer des favoris' : '♡ Ajouter aux favoris',
    );
    heart.onclick = () => {
      next.favorite = !next.favorite;
      persistItems();
      render();
    };
    const back = createElement('a', 'return', favorites ? '← Mes favoris' : '← Ma bibliothèque');
    back.href = favorites ? 'watchlist.html#favoris' : 'watchlist.html';
    if (history.state?.film)
      back.onclick = (event) => {
        event.preventDefault();
        history.back();
      };
    text.append(edit, heart);
    if (window.pellicule) text.append(titleLink(next));
    feature.append(back);
  } else {
    const button = createElement('button', 'ghost', 'Voir la fiche  ↗');
    button.onclick = () => showFilm(next);
    text.append(button);
  }
  scene.append(cover, text);
  feature.append(scene);
}
