const { csrf, user } = window.pellicule;
let revision = Number(user?.revision);
let saving = false;
let dirty = false;

async function accountRequest(action, fields = {}) {
  const response = await fetch('index.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF': csrf },
    body: JSON.stringify({ action, ...fields }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

async function saveCollection() {
  dirty = true;
  if (saving) return;
  saving = true;
  const warning = document.querySelector('[data-storage-warning]');
  try {
    while (dirty) {
      dirty = false;
      const result = await accountRequest('save', { items, playlists, revision });
      revision = result.revision;
    }
    warning.hidden = true;
  } catch (error) {
    dirty = true;
    warning.hidden = false;
    warning.textContent = 'Non enregistré. ' + error.message;
  } finally {
    saving = false;
  }
}
window.addEventListener('beforeunload', (event) => {
  if (saving || dirty) {
    event.preventDefault();
    event.returnValue = true;
  }
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});

const accountMenu = document.createElement('div');
accountMenu.className = 'member-menu';
document.querySelector('.topbar').append(accountMenu);
if (!user) {
  accountMenu.innerHTML = '<a href="/connexion">Connexion</a>';
} else {
  accountMenu.innerHTML = '<details><summary></summary><div><a href="/profil">Mon profil</a><a href="/profil#settings">Paramètres</a><button>Déconnexion</button></div></details>';
  const summary = accountMenu.querySelector('summary');
  summary.textContent = user.avatar + ' ' + user.nickname;
  if (user.photo) {
    const photo = document.createElement('img');
    photo.alt = '';
    photo.onerror = () => summary.textContent = user.avatar + ' ' + user.nickname;
    photo.src = user.photo;
    summary.replaceChildren(photo, document.createTextNode(user.nickname));
  }
  document.addEventListener('click', event => {
    if (!accountMenu.contains(event.target)) summary.parentElement.open = false;
  });
  accountMenu.querySelector('button').onclick = async () => {
    if (saving || dirty) return alert('Sauvegarde en attente. Vérifie ta collection.');
    try {
      await accountRequest('logout');
      location.replace('/');
    } catch (error) {
      alert(error.message);
    }
  };
}
