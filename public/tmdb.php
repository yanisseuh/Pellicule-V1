<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/src/Tmdb.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    header('Allow: GET');
    respond(405, ['error' => 'Méthode non autorisée.']);
}

$apiKey = trim((string) getenv('TMDB_API_KEY'));
$token = trim((string) getenv('TMDB_READ_TOKEN'));
$action = $_GET['action'] ?? 'search';
$configured = ($apiKey !== '' || $token !== '') && function_exists('curl_init');

if ($action === 'status') {
    respond(200, ['configured' => $configured]);
}
if (!in_array($action, ['search', 'discover', 'detail'], true)) {
    respond(400, ['error' => 'Action inconnue.']);
}
if (!$configured) {
    respond(503, ['error' => 'TMDB n’est pas configuré sur le serveur.']);
}

$page = requestPage($_GET['page'] ?? 1);
if (!$page) {
    respond(422, ['error' => 'Page invalide.']);
}
$params = ['language' => 'fr-FR', 'page' => $page, 'include_adult' => 'false'];
$type = '';
if ($action === 'detail') {
    $type = $_GET['type'] ?? '';
    $id = filter_var($_GET['id'] ?? '', FILTER_VALIDATE_INT);
    if (!in_array($type,['movie','tv'],true) || $id < 1) respond(422,['error'=>'Titre invalide.']);
    $path = $type.'/'.$id;
    $params = ['language'=>'fr-FR','append_to_response'=>'credits,videos,watch/providers,similar'];
} elseif ($action === 'discover') {
    $type = $_GET['type'] ?? 'movie';
    if (!in_array($type, ['movie', 'tv'], true)) {
        respond(422, ['error' => 'Type invalide.']);
    }
    $path = 'discover/' . $type;
    $params['sort_by'] = 'popularity.desc';
} else {
    $query = is_string($_GET['q'] ?? null) ? trim($_GET['q']) : '';
    if (!preg_match('/\A.{1,80}\z/us', $query)) {
        respond(422, ['error' => 'La recherche doit contenir entre 1 et 80 caractères.']);
    }
    $path = 'search/multi';
    $params['query'] = $query;
}

$cache = sys_get_temp_dir().'/pellicule-cache-'.hash('sha256','v2:'.$path.http_build_query($params));
if (is_file($cache) && filemtime($cache)>time()-900) {
    $hit = json_decode((string)@file_get_contents($cache),true);
    if (is_array($hit)) respond(200,$hit);
}
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rateFile = sys_get_temp_dir() . '/pellicule-tmdb-' . hash('sha256', $ip);
try {
    if (!allowSearch($rateFile, time())) {
        header('Retry-After: 60');
        respond(429, ['error' => 'Trop de recherches. Réessaie dans une minute.']);
    }
} catch (RuntimeException $exception) {
    respond(503, ['error' => 'Recherche temporairement indisponible.']);
}

$headers = ['Accept: application/json'];
if ($token !== '') {
    $headers[] = 'Authorization: Bearer ' . $token;
} else {
    $params['api_key'] = $apiKey;
}
$url = 'https://api.themoviedb.org/3/' . $path . '?' . http_build_query($params);
$curl = curl_init($url);
curl_setopt_array($curl, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 4,
    CURLOPT_TIMEOUT => 10,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_HTTPHEADER => $headers,
    CURLOPT_USERAGENT => 'Pellicule/1.0',
]);

$responseBody = curl_exec($curl);
$statusCode = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);

if ($statusCode === 429) {
    header('Retry-After: 60');
    respond(429, ['error' => 'TMDB limite les requêtes. Réessaie dans une minute.']);
}

if ($responseBody === false || $statusCode < 200 || $statusCode >= 300) {
    error_log('Pellicule TMDB HTTP ' . $statusCode);
    if ($statusCode === 401 || $statusCode === 403) {
        respond(401, ['error' => 'TMDB a refusé la clé ou le jeton du serveur.']);
    }
    respond(502, ['error' => 'TMDB est momentanément indisponible.']);
}

$decoded = json_decode($responseBody, true);
if (!is_array($decoded) || ($action !== 'detail' && !is_array($decoded['results'] ?? null))) {
    respond(502, ['error' => 'Réponse TMDB invalide.']);
}

$payload = $action === 'detail' ? titleDetails($decoded,$type) : catalogPage($decoded,$type,$page);
if (!$payload) respond(404,['error'=>'Titre indisponible.']);
@file_put_contents($cache,json_encode($payload),LOCK_EX);
if (random_int(1,100) === 1) {
    foreach (glob(sys_get_temp_dir().'/pellicule-cache-*') ?: [] as $file) {
        if (@filemtime($file)<time()-900) @unlink($file);
    }
}
respond(200,$payload);
