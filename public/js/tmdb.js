'use strict';

function normalizePage(data, fallbackType, page) {
  if (!Array.isArray(data?.results)) throw new Error('Réponse TMDB invalide.');
  const unique = new Map();
  for (const row of data.results) {
    const type = row?.media_type || fallbackType;
    if (!row || row.adult || !['movie', 'tv'].includes(type) || !Number.isSafeInteger(row.id) || row.id < 1)
      continue;
    const name = type === 'movie' ? 'title' : 'name';
    if (typeof row[name] !== 'string' || !row[name].trim()) continue;
    const date = type === 'movie' ? 'release_date' : 'first_air_date';
    const item = fromTmdb({
      ...row,
      media_type: type,
      [name]: row[name].trim(),
      [date]: typeof row[date] === 'string' && /^\d{4}/.test(row[date]) ? row[date] : '',
      genre_ids: Array.isArray(row.genre_ids) ? row.genre_ids : [],
      origin_country: Array.isArray(row.origin_country) ? row.origin_country : [],
      poster_path:
        typeof row.poster_path === 'string' && /^\/[\w.-]+$/.test(row.poster_path) ? row.poster_path : null,
    });
    unique.set(type + '-' + item.tmdbId, item);
  }
  const pages = Number.isInteger(data.total_pages) ? Math.min(500, Math.max(1, data.total_pages)) : 1;
  return { page, pages, entries: [...unique.values()] };
}

async function tmdbPage({ query = '', type = 'movie', page = 1, token = '', signal }) {
  if (!['movie', 'tv'].includes(type) || !Number.isInteger(page) || page < 1 || page > 500)
    throw new Error('Page invalide.');
  const headers = { Accept: 'application/json' };
  let url;
  if (token) {
    const path = query ? 'search/multi' : 'discover/' + type;
    const params = new URLSearchParams({ language: 'fr-FR', include_adult: 'false', page });
    if (query) params.set('query', query);
    else params.set('sort_by', 'popularity.desc');
    headers.Authorization = 'Bearer ' + token;
    url = 'https://api.themoviedb.org/3/' + path + '?' + params;
  } else {
    const params = new URLSearchParams(
      query ? { action: 'search', q: query, page } : { action: 'discover', type, page },
    );
    url = tmdbEndpoint + '?' + params;
  }
  const response = await fetch(url, {
    headers,
    signal,
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
  });
  if (response.status === 401 || response.status === 403)
    throw new Error('Accès TMDB refusé. Vérifie ta clé ou ton jeton.');
  if (response.status === 429) throw new Error('Trop de requêtes. Réessaie dans une minute.');
  if (!response.ok) throw new Error('TMDB est momentanément indisponible.');
  const body = await response.json();
  return normalizePage(body, query ? '' : type, page);
}
