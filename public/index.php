<?php
declare(strict_types=1);
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (PHP_SAPI === 'cli-server' && !in_array($path,['/','/index.php','/index.html','/watchlist.html','/connexion','/inscription','/profil','/titre'],true)) return false;
require __DIR__.'/../src/Models/Account.php';
require __DIR__.'/../src/Controllers/SessionController.php';

ini_set('display_errors','0');
ini_set('session.use_only_cookies','1');
ini_set('session.use_strict_mode','1');
session_set_cookie_params(['httponly'=>true,'secure'=>(bool)getenv('COOKIE_SECURE'),'samesite'=>'Lax']);
session_start();
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
$_SESSION['csrf'] ??= bin2hex(random_bytes(32));
try {
    if ($_SERVER['REQUEST_METHOD'] === 'POST') handleRequest();
    $user = isset($_SESSION['id']) ? (new Account)->read($_SESSION['id']) : null;
    if ($path === '/profil' && !$user) {
        header('Location: /connexion');
        exit;
    }
    require __DIR__.'/../src/Views/page.php';
} catch (Throwable $e) {
    error_log(get_class($e).' '.$e->getCode());
    fail(503,'Service indisponible. Vérifie la connexion à la base.');
}
