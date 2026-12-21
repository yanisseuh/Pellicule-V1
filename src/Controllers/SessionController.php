<?php
function respondJson(array $result): never
{
    header('Content-Type: application/json');
    echo json_encode($result);
    exit;
}

function fail(int $code, string $message): never
{
    http_response_code($code);
    respondJson(['error'=>$message]);
}

function handleRequest(): never
{
    if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF'] ?? '')) fail(403,'Session expirée. Recharge la page.');
    if (($_SERVER['CONTENT_LENGTH'] ?? 0) > 4000000) fail(413,'Collection trop volumineuse (4 Mo maximum).');
    $data = json_decode(file_get_contents('php://input'),true,20);
    if (!is_array($data)) fail(422,'Requête invalide.');
    foreach ($data as $key=>$value) {
        if (!in_array($key,['items','playlists','revision'],true) && !is_string($value))
            fail(422,'Champ invalide.');
    }
    $action = $data['action'] ?? '';
    if ($action === 'logout') {
        $_SESSION = [];
        setcookie(session_name(), '', time()-3600, '/');
        session_destroy();
        respondJson([]);
    }
    $model = new Account();
    if (in_array($action,['register','login'],true)) {
        $email = strtolower(trim((string)($data['email'] ?? '')));
        $pass = $data['password'] ?? '';
        if (!filter_var($email,FILTER_VALIDATE_EMAIL) || strlen($email)>254 ||
            !is_string($pass) || strlen($pass)<10 || strlen($pass)>72 || str_contains($pass,chr(0)))
            fail(422,'Vérifie ton adresse et ton mot de passe (10 à 72 octets).');
        $nickname = trim((string)($data['nickname'] ?? ''));
        if ($action === 'register') {
            if (!$nickname || strlen($nickname)>120) fail(422,'Choisis un pseudo plus court ou non vide.');
            if ($pass !== ($data['confirmation'] ?? null)) fail(422,'Les mots de passe diffèrent.');
        }
        if ($action === 'register' && !preg_match('/^.{10,}$/us',$pass))
            fail(422,'Utilise au moins 10 caractères.');
        $id = $model->authenticate($email,$pass,$action==='register',$nickname);
        session_regenerate_id(true);
        $_SESSION = ['id'=>$id];
        respondJson([]);
    }
    $id = $_SESSION['id'] ?? null;
    if (!$id) fail(401,'Connexion requise.');
    if ($action === 'password') {
        $pass = $data['password'] ?? '';
        if (!is_string($pass) || !preg_match('/^.{10,}$/us',$pass) || strlen($pass)>72 || str_contains($pass,chr(0))
            || $pass !== ($data['confirmation'] ?? null)) fail(422,'Vérifie les deux mots de passe (10 à 72 octets).');
        $model->changePassword($id,(string)($data['current'] ?? ''),$pass);
        respondJson([]);
    }
    if ($action === 'profile') {
        $name = trim((string)($data['nickname'] ?? ''));
        $bio = trim((string)($data['bio'] ?? ''));
        $avatar = $data['avatar'] ?? '';
        if (!$name || strlen($name)>120 || strlen($bio)>800 ||
            !in_array($avatar,['🎬','🍿','🌙','📽️','🪐','🎧'],true)) fail(422,'Profil invalide.');
        $photo = $data['photo'] ?? '';
        $banner = $data['banner'] ?? '';
        foreach ([$photo,$banner] as $url) {
            if ($url !== '' && (!is_string($url) || strlen($url)>1024 || !str_starts_with($url,'https://')
                || !filter_var($url,FILTER_VALIDATE_URL))) fail(422,'Utilise une image accessible en HTTPS.');
        }
        $model->profile($id,$name,$bio,$avatar,$photo,$banner);
        respondJson([]);
    }
    if ($action === 'save' && is_int($data['revision'] ?? null)) {
        $collection = [];
        foreach (['playlists','items'] as $key) {
            $list = $data[$key] ?? null;
            if (!is_array($list) || !array_is_list($list)) fail(422,'Liste invalide.');
            $ids = [];
            foreach ($list as $row) {
                if (!is_array($row)) fail(422,'Fiche invalide.');
                foreach ($row as $value) if (is_array($value)) fail(422,'Champ invalide.');
                $label = $row[$key==='items'?'title':'name'] ?? '';
                if (!is_string($row['id'] ?? null) || !$row['id'] || isset($ids[$row['id']]) ||
                    !is_string($label) || !trim($label)) fail(422,'Titre ou identifiant invalide.');
                if (strlen($row['id'])>255 || strlen($label)>65535) fail(422,'Titre ou identifiant trop long.');
                $ids[$row['id']] = true;
                if ($key === 'items') {
                    $rating = $row['rating'] ?? '';
                    if ($rating !== '' && (is_bool($rating) || !preg_match('/^(10|[1-9])$/D',(string)$rating))) fail(422,'Note invalide.');
                    if (!is_bool($row['favorite'] ?? false)) fail(422,'Favori invalide.');
                    foreach (['genre','year','notes','poster','playlistId','synopsis','tmdbType'] as $field) {
                        if (isset($row[$field]) && !is_string($row[$field]) && !($field==='year' && is_int($row[$field])))
                            fail(422,'Métadonnées invalides.');
                    }
                    if (!empty($row['playlistId']) && !isset($playlistIds[$row['playlistId']])) fail(422,'Playlist inconnue.');
                    if (!empty($row['poster']) && !preg_match('~^https?://~i',$row['poster'])) fail(422,'Affiche invalide.');
                }
                if ($key==='items' && (!in_array($row['status'] ?? '',['watching','watched','to-watch'],true)
                    || !in_array($row['type'] ?? '',['film','anime','series','documentary','other'],true)))
                    fail(422,'Type ou statut invalide.');
            }
            if ($key === 'playlists') $playlistIds = $ids;
            $collection[$key] = $list;
        }
        $model->save($id,$collection,$data['revision']);
        respondJson(['revision'=>$data['revision']+1]);
    }
    fail(400,'Action inconnue.');
}
