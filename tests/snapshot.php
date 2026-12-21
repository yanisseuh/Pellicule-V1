<?php
$db = new PDO("mysql:host=db;dbname=pellicule;charset=utf8mb4","pellicule",getenv("DB_PASSWORD"));
foreach (["users","profile_images","playlists","user_media","migrated_collections"] as $table) {
    $order = in_array($table,["playlists","user_media"]) ? "1,2" : "1";
    $hash = hash_init("sha256");
    foreach ($db->query("SELECT * FROM $table ORDER BY $order") as $row) {
        hash_update($hash,serialize($row));
    }
    echo hash_final($hash), PHP_EOL;
}
