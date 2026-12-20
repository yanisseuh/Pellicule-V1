const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const fs = require('node:fs');
const catalog = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js/catalog.js'), 'utf8'), catalog);
const { sameTitle, findLocal, fromTmdb } = catalog;

test('Recherche avec accents, ponctuation ou alias anglais', () => {
  assert.equal(findLocal('dune deuxieme')[0].year, 2024);
  assert.equal(findLocal('GOOD WILL HUNTING')[0].title, 'Will Hunting');
  assert.equal(findLocal('introuvable').length, 0);
});
test('Un identifiant peut désigner un film et une série', () => {
  const movie = fromTmdb({ id: 42, media_type: 'movie', title: 'Test' });
  const series = fromTmdb({ id: 42, media_type: 'tv', name: 'Test' });
  assert.equal(sameTitle(movie, series), false);
  assert.equal(sameTitle(movie, { ...movie, title: 'Titre traduit' }), true);
});
test('Détection des doublons locaux et des nouvelles versions', () => {
  const first = findLocal('interstellar')[0];
  assert.ok(sameTitle(first, { ...first, year: '2014', title: 'INTERSTELLAR' }));
  assert.ok(!sameTitle(first, { ...first, year: '2025' }));
});
test('Dates de diffusion, animation japonaise et documentaires', () => {
  const tv = fromTmdb({
    id: 7,
    media_type: 'tv',
    name: 'Test',
    first_air_date: '2013-04-04',
    genre_ids: [16],
    origin_country: ['JP'],
  });
  assert.equal(tv.type, 'anime');
  assert.equal(tv.year, '2013');
  assert.equal(fromTmdb({ media_type: 'movie', title: 'Test', genre_ids: [99] }).type, 'documentary');
});

test('Les 14 affiches du catalogue sont intégrées et distinctes', () => {
  const paths = findLocal('').map(catalog.posterFor);
  assert.equal(new Set(paths).size, 14);
  for (const poster of paths) {
    assert.match(poster, /^images\/posters\/[a-z0-9]+\.jpg$/);
    const bytes = fs.readFileSync(path.join(__dirname, '../public', poster));
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
  }
});
test('Les anciennes fiches gardent leur note, leur statut et leur affiche personnalisée', () => {
  const item = {
    title: 'Dune : Deuxième partie',
    year: '2024',
    type: 'film',
    poster: '',
    rating: 9,
    status: 'watched',
  };
  const before = { ...item };
  assert.equal(catalog.posterFor(item), 'images/posters/dune2.jpg');
  assert.deepEqual(item, before);
  item.poster = 'https://example.org/mon-affiche.jpg';
  assert.equal(catalog.posterFor(item), item.poster);
});
test('Résolution des titres alternatifs et des années', () => {
  const old = { title: 'Spirited Away', type: 'anime', year: 2001 };
  assert.equal(catalog.posterFor(old), 'images/posters/chihiro.jpg');
  assert.ok(sameTitle(old, findLocal('Chihiro')[0]));
  assert.equal(catalog.posterFor({ title: 'Dune', year: 1984 }), '');
  assert.equal(catalog.posterFor({ title: 'Dune', year: 2021 }), 'images/posters/dune.jpg');
  assert.equal(catalog.posterFor({ title: 'Mon film indépendant' }), '');
});
test('Une URL indisponible utilise la copie locale puis le visuel de secours', () => {
  const image = {};
  let failed = false;
  catalog.loadPoster(image, { title: 'Severance', poster: 'https://example.org/photo.jpg' }, () => {
    failed = true;
  });
  image.onerror();
  assert.equal(image.src, 'images/posters/severance.jpg');
  image.onerror();
  assert.equal(failed, true);
});
