<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/src/Tmdb.php';

function check(bool $ok, string $test): void
{
    if (!$ok) {
        throw new RuntimeException($test);
    }
    echo "OK - $test\n";
}

$movie = ['id' => 1, 'media_type' => 'movie', 'title' => 'Test', 'poster_path' => '/test.jpg'];
$tv = ['id' => 1, 'media_type' => 'tv', 'name' => 'Série', 'poster_path' => 'invalid'];
$data = filterResults([['media_type' => 'person'], null, [], $movie, $tv]);
check(count($data) === 2 && $data[1]['name'] === 'Série', 'Films et séries uniquement');
check($data[0]['poster_path'] === '/test.jpg' && $data[1]['poster_path'] === null, 'Affiches');
check(count(filterResults(array_fill(0, 15, $movie))) === 1, 'Une seule fiche par type et identifiant');
$rows = array_map(fn ($n) => ['title' => 'Film ' . $n, 'id' => $n], range(1, 20));
$page = catalogPage(['results' => $rows, 'total_pages' => 999], 'movie', 2);
check(count($page['results']) === 20, 'Conservation des 20 titres reçus');
check($page['page'] === 2 && $page['total_pages'] === 500, 'Pagination et limite TMDB');
check(requestPage('1') === 1 && requestPage(500) === 500, 'Bornes acceptées');
check(requestPage('501') === 0 && requestPage('-1') === 0 && requestPage([]) === 0, 'Pages invalides');
check(count(filterResults([['id' => 3, 'title' => 'Test', 'adult' => true]], 'movie')) === 0, 'Exclusion adulte');

$path = tempnam(sys_get_temp_dir(), 'pellicule-test-');
try {
    for ($i = 0; $i < 30; $i++) {
        if (!allowSearch($path, 100)) {
            throw new RuntimeException('Limite trop basse');
        }
    }
    check(!allowSearch($path, 159), 'Limite de 30 requêtes en une minute');
    check(allowSearch($path, 160), 'Réouverture après une minute');
} finally {
    unlink($path);
}
