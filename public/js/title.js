'use strict';

async function fetchTitle(params) {
  const response = await fetch('/tmdb.php?' + new URLSearchParams(params), {signal:AbortSignal.timeout(12000)});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

async function displayTitle() {
  document.body.classList.add('title-page');
  panel.textContent = 'Chargement de la fiche…';
  const params = new URLSearchParams(location.search);
  let id = params.get('id');
  let type = params.get('type');
  if (!id) {
    const query = params.get('q');
    if (!query) throw new Error('Titre manquant.');
    const search = await fetchTitle({action:'search', q:query});
    const match = search.results.map(fromTmdb).find(item =>
      sameTitle(item,{title:query,year:params.get('year'),type}));
    if (!match) throw new Error('Aucune correspondance exacte sur TMDB.');
    id = match.tmdbId;
    type = match.tmdbType;
    history.replaceState(null,'',titleUrl(match));
  }
  const data = await fetchTitle({action:'detail',id,type});
  const item = fromTmdb(data);
  document.title = item.title + ' · Pellicule';
  panel.replaceChildren();
  const hero = createElement('section','title-hero');
  if (data.backdrop) {
    const banner = createElement('img','hero-still');
    banner.alt = '';
    banner.src = 'https://image.tmdb.org/t/p/w1280' + data.backdrop;
    banner.onerror = () => banner.remove();
    hero.append(banner);
  }
  const heading = createElement('div','title-heading');
  const date = data.release_date || data.first_air_date;
  const facts = [type === 'tv' ? 'Série' : 'Film'];
  if (date) facts.push(new Date(date+'T00:00:00').toLocaleDateString('fr-FR',{dateStyle:'long'}));
  if (data.minutes) facts.push(data.minutes+' min'+(type==='tv'?' / épisode':''));
  heading.append(createElement('div','title-facts',facts.join('   ·   ')),createElement('h1','',item.title));
  if (data.original && data.original !== item.title) heading.append(createElement('p','original',data.original));
  const tags = createElement('div','title-tags');
  if (data.score) tags.append(createElement('strong','',data.score.toLocaleString('fr',{minimumFractionDigits:1,maximumFractionDigits:1})+' / 10 TMDB'));
  for (const genre of data.genres) tags.append(createElement('span','',genre));
  heading.append(tags);
  if (data.trailer) addTrailer(heading,item.title,data.trailer);
  hero.append(picture(item.poster,item.title,'main-poster'),heading);
  const columns = createElement('div','title-columns');
  const summary = createElement('section','title-summary');
  summary.append(createElement('h2','','Synopsis'),createElement('p','',item.synopsis || 'Synopsis français indisponible.'));
  if (data.directors.length) {
    const credits = createElement('p','credits',data.directors.join(', '));
    credits.prepend(createElement('strong','',type==='tv'?'Création':'Réalisation'));
    summary.append(credits);
  }
  const source = createElement('a','source','Voir sur TMDB');
  source.href = 'https://www.themoviedb.org/'+data.media_type+'/'+data.id+'/watch?locale=FR';
  if (data.providers.length) {
    const offers = createElement('div','offers');
    summary.append(createElement('h2','','Streaming en France'),offers);
    for (const name of data.providers) {
      const offer = createElement('span','',name);
      const logo = data.logos?.[name];
      if (logo) {
        const image = createElement('img');
        image.alt = '';
        image.src = 'https://image.tmdb.org/t/p/w92'+logo;
        image.onerror = () => image.remove();
        offer.prepend(image);
      }
      offers.append(offer);
    }
    summary.append(createElement('small','','Par abonnement · JustWatch'));
  }
  summary.append(source);
  columns.append(summary);
  titleActions(item,columns);
  panel.append(hero,columns);
  if (data.cast.length) {
    const cast = createElement('div','cast-grid');
    panel.append(createElement('h2','','Distribution'),cast);
    for (const actor of data.cast) {
      const person = createElement('article');
      const photo = actor.photo && 'https://image.tmdb.org/t/p/w342'+actor.photo;
      person.append(picture(photo,actor.name,'portrait-frame'),createElement('strong','',actor.name));
      if (actor.role) person.append(createElement('small','',actor.role));
      cast.append(person);
    }
  }
  if (data.similar.length) {
    const grid = createElement('div','similar-grid');
    panel.append(createElement('h2','','Titres similaires'),grid);
    for (const row of data.similar) {
      const similar = fromTmdb(row);
      const link = createElement('a');
      link.href = titleUrl(similar);
      link.append(picture(similar.poster,similar.title,'poster-frame'),createElement('strong','',similar.title),
        createElement('small','',[similar.year,TYPE_LABELS[similar.type]].filter(Boolean).join(' · ')));
      grid.append(link);
    }
  }
}

function picture(url,name,style) {
  const box = createElement('div',style);
  const fallback = createElement('span','',name.slice(0,1));
  fallback.setAttribute('aria-hidden','true');
  if (!url) box.append(fallback);
  else {
    const image = createElement('img');
    image.alt = '';
    if (style !== 'main-poster') image.loading = 'lazy';
    image.onerror = () => image.replaceWith(fallback);
    image.src = url;
    box.append(image);
  }
  return box;
}

function addTrailer(heading,title,key) {
  const dialog = createElement('dialog','trailer-modal');
  const label = 'Bande-annonce de '+title;
  dialog.setAttribute('aria-label',label);
  const close = createElement('button','','Fermer ×');
  close.onclick = () => dialog.close();
  const play = createElement('button','trailer-play','Bande-annonce');
  play.onclick = () => {
    const video = createElement('iframe');
    video.title = label;
    video.allow = 'autoplay; fullscreen';
    video.referrerPolicy = 'strict-origin';
    video.src = 'https://www.youtube-nocookie.com/embed/'+key+'?autoplay=1';
    dialog.replaceChildren(close,video);
    dialog.showModal();
  };
  dialog.onclose = () => dialog.replaceChildren();
  heading.append(play,dialog);
}

function titleActions(item,columns) {
  let existing = items.find(entry=>sameTitle(entry,item));
  const form = createElement('form');
  form.innerHTML = `<h2>Ma bibliothèque</h2><label class="save-heart"><input type="checkbox" name="favorite"> Ajouter aux favoris</label>
    <label>Playlist<select name="playlistId"><option value="">Aucune playlist</option></select></label>
    <label>Ma note<select name="rating"><option value="">Sans note</option></select></label>
    <label class="review">Mon avis<textarea placeholder="Ton impression sur ce titre…" name="notes" rows="3" maxlength="4000"></textarea></label>
    <button class="save-title"></button><output role="status"></output>`;
  const fields = form.elements;
  for (const list of playlists) fields.playlistId.add(new Option(list.name,list.id));
  for (let i=1;i<=10;i++) fields.rating.add(new Option((i/2).toLocaleString('fr')+' / 5',i));
  fields.favorite.checked = !!existing?.favorite;
  fields.notes.value = existing?.notes || '';
  fields.rating.value = existing?.rating || '';
  fields.playlistId.value = existing?.playlistId || '';
  const button = form.querySelector('button');
  button.textContent = existing ? 'Enregistrer' : 'Ajouter à ma bibliothèque';
  form.onsubmit = async event => {
    event.preventDefault();
    button.disabled = true;
    const changes = {tmdbType:item.tmdbType, tmdbId:item.tmdbId, notes:fields.notes.value, favorite:fields.favorite.checked,
      rating:fields.rating.value, playlistId:fields.playlistId.value};
    if (existing) Object.assign(existing,changes);
    else {
      existing = newItem({...item,...changes});
      items.unshift(existing);
    }
    await persistItems();
    button.disabled = false;
    button.textContent = 'Enregistrer';
    form.querySelector('output').textContent = dirty || temporary ? 'Enregistrement impossible.' : 'Bibliothèque mise à jour.';
  };
  columns.append(form);
}

if (location.pathname === '/titre') displayTitle().catch(error=>{
  panel.textContent = error instanceof TypeError ? 'Connexion à TMDB impossible.' : error.message;
});
