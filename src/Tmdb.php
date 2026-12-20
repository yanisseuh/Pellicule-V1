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
