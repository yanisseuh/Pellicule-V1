<?php
$view = match ($path) {
    '/watchlist.html' => 'watchlist.html',
    '/connexion','/inscription','/profil','/titre' => 'member.html',
    default => 'index.html'
};
$html = file_get_contents(rtrim($_SERVER['DOCUMENT_ROOT'], '/').'/'.$view);
if ($html === false) throw new RuntimeException();
$state = json_encode(['csrf'=>$_SESSION['csrf'],'user'=>$user],JSON_HEX_TAG|JSON_THROW_ON_ERROR);
$nonce = base64_encode(random_bytes(18));
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-$nonce'; img-src 'self' https: http: data:; style-src 'self' 'unsafe-inline'; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
echo str_replace('</head>', '<link rel="stylesheet" href="/css/member.css"></head>',
    str_replace('<head>', '<head><script nonce="'.$nonce.'">window.pellicule='.$state.'</script><script defer src="/js/account.js"></script>', $html));
