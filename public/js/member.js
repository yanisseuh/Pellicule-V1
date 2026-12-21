'use strict';
const panel = document.querySelector('#member');
function passwordInput(label, name, autocomplete = 'new-password') {
  return `<label>${label}<input required type="password" name="${name}" minlength="10" maxlength="72" autocomplete="${autocomplete}"></label>`;
}

function bindForm(form, action) {
  const output = document.createElement('output');
  output.setAttribute('role','alert');
  form.append(output);
  const toggle = form.querySelector('[type=checkbox]');
  if (toggle) {
    const inputs = form.querySelectorAll('[type=password]');
    toggle.onchange = () => inputs.forEach(input => input.type = toggle.checked ? 'text' : 'password');
  }
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    output.textContent = 'En cours…';
    try {
      await accountRequest(action, Object.fromEntries(new FormData(form)));
      location.replace(action === 'profile' || action === 'password' ? '/profil' : '/watchlist.html');
    } catch (error) {
      output.textContent = error instanceof TypeError ? 'Serveur inaccessible. Réessaie.' : error.message;
      button.disabled = false;
    }
  };
}

function auth(register) {
  if (user) return location.replace('/profil');
  const title = register ? 'Créer un compte' : 'Connexion';
  document.title = title + ' · Pellicule';
  panel.className = 'auth-panel';
  panel.innerHTML = `<h1>${title}</h1>
    <p>Retrouve tes films et tes séries sur tous tes appareils. Ta liste invitée reste sur ce navigateur.</p>
    <form>
      ${register ? '<label>Pseudo<input name="nickname" autocomplete="nickname" maxlength="30" required></label>' : ''}
      <label>Adresse e-mail<input name="email" type="email" autocomplete="username" maxlength="254" required></label>
      ${passwordInput('Mot de passe', 'password', register ? 'new-password' : 'current-password')}
      ${register ? '<small>10 caractères minimum, 72 octets maximum.</small>' + passwordInput('Confirmer le mot de passe','confirmation') : ''}
      <label><input type="checkbox"> Afficher le mot de passe</label>
      <button>${title}</button>
    </form>
    <a href="${register ? '/connexion' : '/inscription'}">${register ? 'Déjà inscrit ? Se connecter' : 'Créer un compte'}</a>
    <a href="/">Continuer en invité</a>`;
  bindForm(panel.querySelector('form'), register ? 'register' : 'login');
}

function render() { location.reload(); }
if (['/connexion','/inscription'].includes(location.pathname)) auth(location.pathname === '/inscription');

function profile() {
  document.title = 'Mon profil · Pellicule';
  panel.innerHTML = `
    <img class="banner" alt="">
    <div class="portrait"></div><h1></h1><p class="bio"></p><small></small>
    <div class="stats"></div>
    <h2>Mes favoris</h2><div class="highlights"></div>
    <h2>Derniers titres terminés</h2><div class="recent"></div>
    <h2 id="settings">Paramètres du compte</h2>
    <div class="preferences">
      <form id="profile">
        <label>Pseudo<input name="nickname" maxlength="30" required></label>
        <label>Biographie<textarea name="bio" rows="4" maxlength="800"></textarea></label>
        <label>Avatar par défaut<select name="avatar">${['🎬','🍿','🌙','📽️','🪐','🎧'].map(icon=>'<option>'+icon+'</option>').join('')}</select></label>
        <label>Photo de profil<input name="photo" type="url" placeholder="https://…" maxlength="1024"></label>
        <label>Bannière<input name="banner" type="url" placeholder="https://…" maxlength="1024"></label>
        <button>Enregistrer le profil</button>
      </form>
      <form id="password">
        ${passwordInput('Mot de passe actuel','current','current-password')}
        ${passwordInput('Nouveau mot de passe','password')}
        ${passwordInput('Confirmer le mot de passe','confirmation')}
        <label><input type="checkbox"> Afficher les mots de passe</label>
        <button>Modifier le mot de passe</button>
      </form>
    </div>`;
  panel.querySelector('.banner').src = user.banner || '/images/scenes/dune2.webp';
  const portrait = panel.querySelector('.portrait');
  portrait.textContent = user.avatar;
  if (user.photo) {
    const photo = createElement('img');
    photo.alt = '';
    photo.onload = () => portrait.replaceChildren(photo);
    photo.src = user.photo;
  }
  panel.querySelector('h1').textContent = user.nickname;
  panel.querySelector('.bio').textContent = user.bio;
  panel.querySelector('small').textContent = 'Membre depuis le ' + new Date(user.created_at.split(' ')[0]).toLocaleDateString('fr-FR');
  const watched = items.filter(item => item.status === 'watched');
  const tv = watched.filter(item => item.tmdbType === 'tv' || item.type === 'series' || localMatch(item)?.slug === 'lion');
  const otherCount = watched.filter(item => item.type === 'other' && !item.tmdbType).length;
  const favorites = items.filter(item => item.favorite);
  const rated = items.filter(item => +item.rating);
  const average = rated.length ? (rated.reduce((sum,item) => sum + Number(item.rating),0)/rated.length/2).toFixed(1)+' / 5' : '—';
  const stats = {'Films vus':watched.length-tv.length-otherCount,'Séries vues':tv.length,'Favoris':favorites.length,
    'À regarder':items.filter(item=>item.status==='to-watch').length,'Note moyenne':average};
  for (const [label,value] of Object.entries(stats)) {
    const stat = createElement('div','',label);
    stat.prepend(createElement('strong','',value));
    panel.querySelector('.stats').append(stat);
  }
  function display(list, selector) {
    const area = panel.querySelector(selector);
    if (!list.length) area.textContent = 'Aucun titre pour le moment.';
    for (const item of list.slice(0,6)) {
      const link = createElement('a','',item.title);
      link.href = '/watchlist.html?film=' + encodeURIComponent(item.id);
      if (posterFor(item)) {
        const image = createElement('img');
        image.loading = 'lazy';
        loadPoster(image,item,()=>image.remove());
        link.prepend(image);
      }
      area.append(link);
    }
  }
  display(favorites,'.highlights');
  display(watched.sort((a,b)=>(b.watchedAt || b.createdAt)-(a.watchedAt || a.createdAt)),'.recent');
  const form = panel.querySelector('#profile');
  for (const field of form.elements) if (field.name) field.value = user[field.name] || '';
  bindForm(form,'profile');
  bindForm(panel.querySelector('#password'),'password');
  if (location.hash === '#settings') document.querySelector('#settings').scrollIntoView();
}
if (location.pathname === '/profil' && user) profile();
