<?php
final class Account
{
    private PDO $db;

    public function __construct()
    {
        $host = getenv('DB_HOST') ?: '127.0.0.1';
        $this->db = new PDO("mysql:host=$host;dbname=pellicule;charset=utf8mb4",
            'pellicule', getenv('DB_PASSWORD'), [PDO::ATTR_EMULATE_PREPARES => false]);
    }

    private function query(string $sql, array $params): PDOStatement
    {
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt;
    }

    public function authenticate(string $email, string $password, bool $register, string $nickname): int
    {
        $ip = hash('sha256', $_SERVER['REMOTE_ADDR']);
        $this->db->exec('DELETE FROM attempts WHERE started < NOW() - INTERVAL 10 MINUTE');
        $this->query('INSERT INTO attempts VALUES (?,1,NOW()) ON DUPLICATE KEY UPDATE failures=failures+1', [$ip]);
        if ($this->query('SELECT failures FROM attempts WHERE address=?', [$ip])->fetchColumn() > 15)
            fail(429, 'Trop de tentatives. Réessaie dans dix minutes.');
        if ($register) {
            try {
                $this->query('INSERT INTO users(email,password_hash,nickname,bio,avatar,collection) VALUES (?,?,?,?,?,?)',
                    [$email,password_hash($password,PASSWORD_DEFAULT),$nickname,'','🎬','{"items":[],"playlists":[]}']);
                return (int)$this->db->lastInsertId();
            } catch (PDOException $e) {
                if ($e->getCode() !== '23000') throw $e;
                fail(409, 'Adresse déjà utilisée.');
            }
        }
        $user = $this->query('SELECT id,password_hash FROM users WHERE email=?', [$email])->fetch();
        if (!$user || !password_verify($password,$user['password_hash'])) fail(401,'Identifiants incorrects.');
        $this->query('DELETE FROM attempts WHERE address=?', [$ip]);
        return (int)$user['id'];
    }

    public function migrate(): void
    {
        $this->db->exec(file_get_contents(__DIR__.'/../schema.sql'));
    }

    public function changePassword(int $id, string $current, string $password): void
    {
        $hash = $this->query('SELECT password_hash FROM users WHERE id=?', [$id])->fetchColumn();
        if (!password_verify($current,$hash)) fail(403,'Mot de passe actuel incorrect.');
        $result = $this->query('UPDATE users SET password_hash=? WHERE id=? AND password_hash=?',
            [password_hash($password,PASSWORD_DEFAULT),$id,$hash]);
        if (!$result->rowCount()) fail(409,'Mot de passe déjà modifié. Reconnecte-toi.');
        session_regenerate_id(true);
    }

    public function read(int $id): array
    {
        $this->db->beginTransaction();
        $row = $this->query('SELECT created_at,nickname,bio,avatar,revision,photo,banner,
                IF(m.user_id IS NULL,collection,NULL) AS collection
            FROM users LEFT JOIN profile_images p ON p.user_id=id
            LEFT JOIN migrated_collections m ON m.user_id=id WHERE id=?', [$id])->fetch(PDO::FETCH_ASSOC);
        if (!$row) fail(401,'Reconnecte-toi.');
        if (!in_array($row['avatar'],['🎬','🍿','🌙','📽️','🪐','🎧'],true)) $row['avatar'] = '🎬';
        if ($row['collection'] === null) {
            $row['collection'] = ['items'=>[], 'playlists'=>[]];
            $lists = $this->query('SELECT id,name,metadata FROM playlists WHERE user_id=? ORDER BY position',[$id]);
            foreach ($lists->fetchAll(PDO::FETCH_ASSOC) as $list) {
                $row['collection']['playlists'][] = ['id'=>$list['id'],'name'=>$list['name']] + json_decode($list['metadata'],true);
            }
            $titles = $this->query('SELECT id,title,type,status,favorite,rating,playlist_id,metadata
                FROM user_media WHERE user_id=? ORDER BY position',[$id]);
            while ($item = $titles->fetch(PDO::FETCH_ASSOC)) {
                $metadata = json_decode($item['metadata'],true);
                unset($item['metadata']);
                $item['favorite'] = (bool)$item['favorite'];
                if ($item['rating'] === null) unset($item['rating']);
                if ($item['playlist_id'] !== null) $item['playlistId'] = $item['playlist_id'];
                unset($item['playlist_id']);
                $row['collection']['items'][] = $item + $metadata;
            }
        } else {
            $row['collection'] = json_decode($row['collection'],true,512,JSON_THROW_ON_ERROR);
        }
        $this->db->commit();
        return $row;
    }

    public function profile(int $id, string $name, string $bio, string $avatar, string $photo, string $banner): void
    {
        $this->db->beginTransaction();
        $this->query('INSERT INTO profile_images VALUES (?,?,?) ON DUPLICATE KEY UPDATE photo=?,banner=?',
            [$id,$photo,$banner,$photo,$banner]);
        $this->query('UPDATE users SET nickname=?,bio=?,avatar=? WHERE id=?', [$name,$bio,$avatar,$id]);
        $this->db->commit();
    }

    private function insertRows(string $sql, array $rows): void
    {
        if (!$rows) return;
        $tuple = '('.implode(',',array_fill(0,count($rows[0]),'?')).')';
        foreach (array_chunk($rows,100) as $batch) {
            $values = implode(',',array_fill(0,count($batch),$tuple));
            $this->query($sql.' VALUES '.$values,array_merge(...$batch));
        }
    }

    public function save(int $id, array $collection, int $version): void
    {
        $this->db->beginTransaction();
        $result = $this->query('UPDATE users SET revision=revision+1 WHERE id=? AND revision=?',[$id,$version]);
        if (!$result->rowCount()) {
            $this->db->rollBack();
            fail(409,'Collection modifiée ailleurs. Exporte tes changements avant de recharger.');
        }
        $this->query('DELETE FROM user_media WHERE user_id=?',[$id]);
        $this->query('DELETE FROM playlists WHERE user_id=?',[$id]);
        $lists = [];
        foreach ($collection['playlists'] as $position=>$list) {
            $metadata = array_diff_key($list,array_flip(['id','name']));
            $lists[] = [$id,$list['id'],$list['name'],$position,json_encode($metadata,JSON_THROW_ON_ERROR)];
        }
        $this->insertRows('INSERT INTO playlists (user_id,id,name,position,metadata)',$lists);
        $titles = [];
        $columns = array_flip(['id','title','type','status','favorite','rating','playlistId']);
        foreach ($collection['items'] as $position=>$item) {
            $metadata = array_diff_key($item,$columns);
            $titles[] = [$id,$item['id'],$item['title'],$item['type'],$item['status'],
                (int)($item['favorite'] ?? false), ($item['rating'] ?? '') ?: null,
                ($item['playlistId'] ?? '') ?: null,$position,json_encode($metadata,JSON_THROW_ON_ERROR)];
        }
        $this->insertRows('INSERT INTO user_media
            (user_id,id,title,type,status,favorite,rating,playlist_id,position,metadata)',$titles);
        $this->query('INSERT IGNORE INTO migrated_collections VALUES (?)',[$id]);
        $this->db->commit();
    }
}
