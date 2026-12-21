<?php
declare(strict_types=1);

function allowSearch(string $path, int $now): bool
{
    $file = @fopen($path, 'c+');
    if (!$file) {
        throw new RuntimeException();
    }

    try {
        if (!flock($file, LOCK_EX)) {
            throw new RuntimeException();
        }
        $history = json_decode((string) stream_get_contents($file), true);
        $recent = array_filter(is_array($history) ? $history : [],
            static fn ($time) => is_int($time) && $time > $now - 60);
        if (count($recent) >= 30) {
            return false;
        }
        $recent[] = $now;
        $json = json_encode(array_values($recent), JSON_THROW_ON_ERROR);
        if (!rewind($file) || !ftruncate($file, 0) || fwrite($file, $json) !== strlen($json) || !fflush($file)) {
            throw new RuntimeException();
        }
        return true;
    } finally {
        fclose($file);
    }
}


function requestPage(mixed $value): int
{
    if (!is_string($value) && !is_int($value)) {
        return 0;
    }
    return filter_var($value, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1, 'max_range' => 500]
    ]) ?: 0;
}

function filterResults(array $raw, string $fallbackType = ''): array
{
    $results = [];
    foreach ($raw as $row) {
        if (!is_array($row) || ($row['adult'] ?? false)) {
            continue;
        }
        $type = $row['media_type'] ?? $fallbackType;
        $id = $row['id'] ?? null;
        if (!in_array($type, ['movie', 'tv'], true) || !is_int($id) || $id < 1) {
            continue;
        }
        $key = $type === 'movie' ? 'title' : 'name';
        if (!is_string($row[$key] ?? null) || trim($row[$key]) === '') {
            continue;
        }
        $date = $type === 'movie' ? 'release_date' : 'first_air_date';
        $poster = $row['poster_path'] ?? '';
        $results[$type . '-' . $id] = [
            'id' => $id,
            'media_type' => $type,
            $key => trim($row[$key]),
            $date => is_string($row[$date] ?? null) ? $row[$date] : '',
            'overview' => is_string($row['overview'] ?? null) ? $row['overview'] : '',
            'poster_path' => is_string($poster) && preg_match('~^/[a-zA-Z0-9._-]+$~D', $poster) ? $poster : null,
            'genre_ids' => is_array($row['genre_ids'] ?? null) ? $row['genre_ids'] : [],
            'original_language' => $row['original_language'] ?? '',
            'origin_country' => is_array($row['origin_country'] ?? null) ? $row['origin_country'] : [],
        ];
    }
    return array_values($results);
}

function catalogPage(array $data, string $type, int $page): array
{
    return [
        'page' => $page,
        'total_pages' => max(1, min(500, (int) ($data['total_pages'] ?? 1))),
        'results' => filterResults($data['results'], $type),
    ];
}

function titleDetails(array $row, string $type): array
{
    $row['genre_ids'] = array_column($row['genres'] ?? [],'id');
    $title = filterResults([$row],$type)[0] ?? null;
    if (!$title) return [];
    $directors = array_filter($row['credits']['crew'] ?? [],fn($person)=>$person['job']==='Director');
    $trailers = array_filter($row['videos']['results'] ?? [],fn($clip)=>
        $clip['site']==='YouTube' && $clip['type']==='Trailer' && preg_match('/^[\w-]{11}$/D',$clip['key']));
    $offers = $row['watch/providers']['results']['FR'] ?? [];
    return $title + [
        'original'=>$row['original_title'] ?? $row['original_name'] ?? '',
        'backdrop'=>$row['backdrop_path'] ?? null,
        'minutes'=>$row['runtime'] ?? $row['episode_run_time'][0] ?? null,
        'score'=>$row['vote_average'] ?? 0,
        'genres'=>array_column($row['genres'] ?? [],'name'),
        'directors'=>array_column($type==='tv' ? ($row['created_by'] ?? []) : $directors,'name'),
        'cast'=>array_map(fn($person)=>['name'=>$person['name'],'photo'=>$person['profile_path'] ?? null,
            'role'=>$person['character'] ?? ''],
            array_slice($row['credits']['cast'] ?? [],0,8)),
        'trailer'=>array_values($trailers)[0]['key'] ?? null,
        'logos'=>array_column($offers['flatrate'] ?? [],'logo_path','provider_name'),
        'providers'=>array_column($offers['flatrate'] ?? [],'provider_name'),
        'similar'=>array_slice(filterResults($row['similar']['results'] ?? [],$type),0,6)
    ];
}
