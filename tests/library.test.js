const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function client(fetch) {
  const context = { fetch, URLSearchParams };
  const source = ['catalog', 'library-model', 'tmdb']
    .map((name) => fs.readFileSync(path.join(__dirname, '../public/js/' + name + '.js'), 'utf8'))
    .join('\n');
  vm.runInNewContext(source + '\nthis.TitleIndex=TitleIndex;', context);
  return context;
}

const { normalizePage, filteredLibrary, TitleIndex } = client();
const options = { page: 1, size: 24, status: 'all', type: 'all', query: '', sort: 'recent' };
const records = Array.from({ length: 10003 }, (_, index) => ({
  title: 'Film ' + index,
  tmdbId: index + 1,
  tmdbType: 'movie',
  type: 'film',
  createdAt: index,
  status: index % 2 === 0 ? 'to-watch' : 'watched',
  favorite: index % 4 === 0,
}));

test('10 003 titres, 24 cartes maximum par page, dernière page ajustée', () => {
  const first = filteredLibrary(records, options);
  assert.equal(first.entries.length, 24);
  assert.equal(first.entries[0].title, 'Film 10002');
  assert.equal(first.counts.all, 10003);
  const last = filteredLibrary(records, { ...options, page: 9999 });
  assert.equal(last.page, 417);
  assert.equal(last.entries.length, 19);
  assert.equal(last.entries.at(-1).title, 'Film 0');
});
test('Les filtres restent limités aux favoris', () => {
  const favorite = filteredLibrary(records, { ...options, favorites: true, status: 'watched' });
  assert.equal(favorite.counts.all, 2501);
  assert.equal(favorite.entries.length, 0);
  assert.equal(favorite.pages, 1);
});
test('Doublons, alias et distinction entre un film et une série', () => {
  const index = new TitleIndex(records);
  assert.equal(index.find({ title: 'Nouvelle traduction', tmdbId: 9999, tmdbType: 'movie' }), records[9998]);
  assert.ok(!index.has({ title: 'Film 0', type: 'series', tmdbId: 1, tmdbType: 'tv' }));
  index.add({ title: 'Le Voyage de Chihiro', year: 2001, type: 'anime' });
  assert.ok(index.has({ title: 'Spirited Away', year: 2001, type: 'anime' }));
});
test('Les pages de recherche excluent les personnes et les résultats illisibles', () => {
  const movie = { id: 10, title: 'Essai', media_type: 'movie', poster_path: 'https://example.org/oops' };
  const data = normalizePage(
    {
      total_pages: 900,
      results: [
        null,
        movie,
        movie,
        { id: 20, media_type: 'person' },
        { id: 5, media_type: 'movie', title: ' ' },
        { id: 10, media_type: 'tv', name: 'Test' },
      ],
    },
    '',
    1,
  );
  assert.equal(data.entries.length, 2);
  assert.equal(data.entries[0].poster, '');
  assert.equal(data.pages, 500);
  assert.throws(() => normalizePage({}, '', 1));
});
test('Recherche et découverte des séries, jeton uniquement en en-tête', async () => {
  const calls = [];
  const { tmdbPage } = client(async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ total_pages: 3, results: [{ name: 'Test', id: 1 }] }) };
  });
  const result = await tmdbPage({ page: 2, type: 'tv', token: 'test-only' });
  assert.equal(result.entries[0].type, 'series');
  assert.match(calls[0].url, /^https:\/\/api\.themoviedb\.org\/3\/discover\/tv\?/);
  assert.ok(!calls[0].url.includes('test-only'));
  assert.equal(calls[0].options.headers.Authorization, 'Bearer test-only');
  assert.equal(calls[0].options.redirect, 'error');
  await tmdbPage({ query: 'A & B', page: 3 });
  const url = new URL(calls[1].url, 'http://localhost/');
  assert.equal(url.searchParams.get('q'), 'A & B');
  assert.equal(url.searchParams.get('page'), '3');
  assert.equal(calls[1].options.headers.Authorization, undefined);
  await assert.rejects(tmdbPage({ page: 501 }), /Page invalide/);
});
test('Les erreurs de connexion et de débit sont distinguées', async () => {
  for (const [status, reason] of [
    [401, /refusé/],
    [429, /requêtes/],
    [503, /indisponible/],
  ]) {
    const { tmdbPage } = client(async () => ({ ok: false, status }));
    await assert.rejects(tmdbPage({}), reason);
  }
});
