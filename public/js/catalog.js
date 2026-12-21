'use strict';

const localCatalog = [
  {
    slug: 'interstellar',
    title: 'Interstellar',
    year: 2014,
    type: 'film',
    genre: 'Science-fiction',
    synopsis:
      'La Terre s’épuise. Cooper quitte sa fille Murph pour chercher une planète habitable, dans un voyage où quelques heures peuvent coûter des années.',
  },
  {
    slug: 'silent',
    title: 'A Silent Voice',
    year: 2016,
    type: 'anime',
    genre: 'Animation',
    synopsis:
      'Au lycée, Shoya retrouve Shoko, la camarade sourde qu’il harcelait à l’école primaire. Il a appris la langue des signes pour lui demander pardon.',
  },
  {
    slug: 'arcane',
    title: 'Arcane',
    year: 2021,
    type: 'series',
    genre: 'Animation',
    synopsis:
      'Deux sœurs grandissent dans les bas-fonds de Zaun. Quand une invention bouleverse la ville voisine de Piltover, elles se retrouvent dans des camps opposés.',
  },
  {
    slug: 'will',
    title: 'Will Hunting',
    year: 1997,
    type: 'film',
    genre: 'Drame',
    alias: 'Good Will Hunting',
    synopsis:
      'Un agent d’entretien résout en secret un problème de maths au MIT. Pour choisir ce qu’il veut faire de son talent, Will va devoir apprendre à faire confiance.',
  },
  {
    slug: 'summer',
    title: '(500) jours ensemble',
    year: 2009,
    type: 'film',
    genre: 'Comédie romantique',
    alias: '500 Days of Summer',
    synopsis:
      'Tom remonte le fil des 500 jours écoulés depuis sa rencontre avec Summer. Dans ses souvenirs, les moments heureux et les malentendus se répondent.',
  },
  {
    slug: 'charlie',
    title: 'Le Monde de Charlie',
    year: 2012,
    type: 'film',
    genre: 'Drame',
    alias: 'The Perks of Being a Wallflower',
    synopsis:
      'En entrant au lycée, Charlie se lie à Sam et Patrick. Entre concerts, cassettes et premiers amours, il trouve enfin une bande où il a sa place.',
  },
  {
    slug: 'lion',
    title: 'March Comes in Like a Lion',
    year: 2016,
    type: 'anime',
    genre: 'Animation',
    synopsis:
      'Rei vit seul à Tokyo et gagne sa vie en jouant au shōgi. Ses repas chez les trois sœurs Kawamoto changent peu à peu son quotidien.',
  },
  {
    slug: 'march',
    title: 'La Marche de l’empereur',
    year: 2005,
    type: 'documentary',
    genre: 'Nature',
    synopsis:
      'Chaque hiver, les manchots empereurs quittent l’océan et traversent la banquise. Au bout de la marche, les couples se relaient pour protéger leur œuf du froid.',
  },
  {
    slug: 'inception',
    title: 'Inception',
    year: 2010,
    type: 'film',
    genre: 'Science-fiction',
    synopsis:
      'Cobb dérobe des secrets dans les rêves de ses cibles. Pour rentrer chez lui, il accepte une mission inédite qui consiste à y implanter une idée.',
  },
  {
    slug: 'dune',
    title: 'Dune',
    year: 2021,
    type: 'film',
    genre: 'Science-fiction',
    synopsis:
      'Paul Atréides rejoint sa famille sur Arrakis, la seule planète où l’on trouve l’Épice. Le contrôle de cette ressource attire de puissants ennemis.',
  },
  {
    slug: 'dune2',
    title: 'Dune : Deuxième partie',
    year: 2024,
    type: 'film',
    genre: 'Science-fiction',
    synopsis:
      'Réfugié parmi les Fremen, Paul se rapproche de Chani. Alors que la guerre s’étend sur Arrakis, ses visions lui font redouter le prix de la victoire.',
  },
  {
    slug: 'severance',
    title: 'Severance',
    year: 2022,
    type: 'series',
    genre: 'Thriller',
    synopsis:
      'Chez Lumon, une opération sépare les souvenirs professionnels de la vie privée. Un jour, Mark croise un ancien collègue qu’il ne reconnaît pas.',
  },
  {
    slug: 'chihiro',
    title: 'Le Voyage de Chihiro',
    year: 2001,
    type: 'anime',
    genre: 'Animation',
    alias: 'Spirited Away',
    synopsis:
      'Chihiro traverse un tunnel avec ses parents et se retrouve dans un monde peuplé d’esprits. Pour les sauver, elle accepte de travailler dans un étrange établissement de bains.',
  },
  {
    slug: 'bear',
    title: 'The Bear',
    year: 2022,
    type: 'series',
    genre: 'Comédie dramatique',
    synopsis:
      'Après la mort de son frère, Carmy quitte les cuisines gastronomiques pour reprendre la sandwicherie familiale à Chicago. Sa première tâche est de gagner la confiance de l’équipe.',
  },
];

function normalizeText(text) {
  return String(text)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function findLocal(query) {
  return localCatalog.filter((item) =>
    normalizeText([item.title, item.alias, item.genre, item.year].join(' ')).includes(normalizeText(query)),
  );
}

function sameTitle(a, b) {
  if (a.tmdbId && b.tmdbId && a.tmdbType && b.tmdbType) {
    return a.tmdbType === b.tmdbType && Number(a.tmdbId) === Number(b.tmdbId);
  }
  const first = localMatch(a);
  if (first && first === localMatch(b) && a.type === b.type) return true;
  return (
    a.type === b.type &&
    String(a.year || '') === String(b.year || '') &&
    normalizeText(a.title) === normalizeText(b.title)
  );
}

const genreNames = {
  28:'Action',12:'Aventure',16:'Animation',35:'Comédie',80:'Crime',99:'Documentaire',
  18:'Drame',10751:'Familial',14:'Fantastique',36:'Histoire',27:'Horreur',10402:'Musique',
  9648:'Mystère',10749:'Romance',878:'Science-fiction',10770:'Téléfilm',53:'Thriller',
  10752:'Guerre',37:'Western',10759:'Action et aventure',10762:'Enfants',10763:'Actualités',
  10764:'Téléréalité',10765:'Science-fiction et fantastique',10766:'Soap',10767:'Talk-show',10768:'Guerre et politique'
};

function fromTmdb(result) {
  const tv = result.media_type === 'tv';
  const genres = result.genre_ids || [];
  const anime =
    genres.includes(16) && (result.original_language === 'ja' || result.origin_country?.includes('JP'));
  const type = genres.includes(99) ? 'documentary' : anime ? 'anime' : tv ? 'series' : 'film';
  const date = tv ? result.first_air_date : result.release_date;
  return {
    title: tv ? result.name : result.title,
    year: date?.slice(0, 4) || '',
    type,
    tmdbId: result.id,
    genre: genres.map(id=>genreNames[id]).filter(Boolean).join(', '),
    synopsis: result.overview || '',
    tmdbType: result.media_type,
    poster: result.poster_path ? 'https://image.tmdb.org/t/p/w500' + result.poster_path : '',
  };
}

// On résout le chemin à l'affichage pour garder les anciennes sauvegardes compatibles.
function localMatch(item) {
  const title = normalizeText(item.title);
  return localCatalog.find(
    (entry) =>
      (!item.year || Number(item.year) === entry.year) &&
      (normalizeText(entry.title) === title || (entry.alias && normalizeText(entry.alias) === title)),
  );
}

function posterFor(item) {
  if (/^https?:\/\//i.test(item.poster)) return item.poster;
  const entry = localMatch(item);
  return entry ? 'images/posters/' + entry.slug + '.jpg' : '';
}

function loadPoster(image, item, onFailure) {
  image.referrerPolicy = 'no-referrer';
  image.alt = '';
  image.onerror = () => {
    const backup = item.poster && posterFor({ ...item, poster: '' });
    image.onerror = onFailure;
    if (backup) image.src = backup;
    else onFailure();
  };
  image.src = posterFor(item);
}

// Vercel utilise une fonction Node ; le serveur PHP local reste compatible.
const tmdbEndpoint = globalThis.pellicule ? './tmdb.php' : typeof location !== 'undefined' && ['localhost','127.0.0.1','[::1]'].includes(location.hostname) ? './tmdb.php' : '/api/tmdb';

function titleUrl(item) {
  if (item.tmdbId && ['movie','tv'].includes(item.tmdbType)) {
    return '/titre?' + new URLSearchParams({type:item.tmdbType,id:item.tmdbId});
  }
  return '/titre?' + new URLSearchParams({q:item.title, year:item.year || '', type:item.type});
}

function titleLink(item) {
  const link = document.createElement('a');
  link.href = titleUrl(item);
  link.textContent = 'Fiche TMDB ↗';
  link.className = 'title-link';
  return link;
}
