CREATE TABLE IF NOT EXISTS profile_images (
    user_id INT UNSIGNED PRIMARY KEY,
    photo VARCHAR(1024) NOT NULL, banner VARCHAR(1024) NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS playlists (
    user_id INT UNSIGNED NOT NULL,
    id VARBINARY(255) NOT NULL,
    name TEXT NOT NULL,
    position INT UNSIGNED NOT NULL,
    metadata JSON NOT NULL,
    PRIMARY KEY (user_id,id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS user_media (
    user_id INT UNSIGNED NOT NULL,
    id VARBINARY(255) NOT NULL,
    title TEXT NOT NULL,
    type VARCHAR(20) NOT NULL,
    status ENUM('to-watch','watching','watched') NOT NULL,
    favorite BOOLEAN NOT NULL,
    rating TINYINT UNSIGNED NULL CHECK (rating BETWEEN 1 AND 10),
    playlist_id VARBINARY(255),
    position INT UNSIGNED NOT NULL,
    metadata JSON NOT NULL,
    PRIMARY KEY (user_id,id),
    INDEX (user_id,status), INDEX (user_id,favorite),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id,playlist_id) REFERENCES playlists(user_id,id)
);
CREATE TABLE IF NOT EXISTS migrated_collections (
    user_id INT UNSIGNED PRIMARY KEY,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
