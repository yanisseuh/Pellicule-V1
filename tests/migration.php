<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli' || getenv('PELLICULE_TEST') !== '1') exit(1);
require __DIR__.'/../src/Models/Account.php';

$db = new PDO('mysql:host=db;dbname=pellicule;charset=utf8mb4','pellicule',getenv('DB_PASSWORD'));
$model = new Account();
$legacy = ['items'=>[], 'playlists'=>[['id'=>'list','name'=>'Soirée']]];
foreach (range(1,125) as $n) {
    $legacy['items'][] = ['id'=>"film-$n",'title'=>"Film $n",'status'=>'watched','type'=>'film',
        'rating'=>9,'notes'=>'Été 🎬','playlistId'=>'list','favorite'=>true];
}
$insert = $db->prepare('INSERT INTO users (email,nickname,password_hash,bio,collection) VALUES (?,?,?,?,?)');
$insert->execute([bin2hex(random_bytes(12)).'@example.org','Ancien','!','',json_encode($legacy)]);
$id = (int)$db->lastInsertId();
$before = $model->read($id);
if ($before['collection'] != $legacy) throw new RuntimeException('Lecture historique');
$model->save($id,$before['collection'],0);
$model->migrate();
$after = $model->read($id);
if ($after['collection'] != $legacy || $after['revision'] !== 1) throw new RuntimeException('Conversion');
$model->save($id,['items'=>[],'playlists'=>[]],1);
if ($model->read($id)['collection']['items']) throw new RuntimeException('Réapparition de titres');
$backup = $db->prepare('SELECT collection FROM users WHERE id=?');
$backup->execute([$id]);
if (json_decode($backup->fetchColumn(),true) != $legacy) throw new RuntimeException('Sauvegarde originale');
echo "Migration de 125 titres, sauvegarde et collection vide OK\n";
