
# 🎬 Pellicule

> Ton cinéma, à ta façon.

Pellicule est une application web de découverte et de gestion de films et séries. Elle permet aux utilisateurs d'explorer un catalogue cinématographique, de constituer leur bibliothèque personnelle et de retrouver leurs œuvres favorites.

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![TMDB](https://img.shields.io/badge/TMDB-01B4E4?style=for-the-badge)

## Lancer la version avec comptes

Docker Desktop doit être démarré. Depuis le dossier qui contient compose.yaml, dans Git Bash, crée ton fichier de configuration au premier lancement.

```bash
cp -n .env.example .env
```

Ouvre .env dans VS Code. Donne à DB_PASSWORD une valeur aléatoire unique de 32 lettres et chiffres ou plus avant le premier démarrage. Renseigne TMDB_API_KEY avec ta clé v3 ou TMDB_READ_TOKEN avec le jeton de lecture. Le catalogue local fonctionne sans clé. Ne publie jamais .env.

```bash
docker compose up --build -d
docker compose ps
```

Ouvre [l’accueil](http://localhost:8082/). Le bouton **Connexion** donne accès à [l’inscription](http://localhost:8082/inscription). Après connexion, le menu du pseudo mène au profil, aux paramètres et à la déconnexion. Les modifications de `public/` et `src/` apparaissent après actualisation. Reconstruis l’image si tu modifies Apache ou le Dockerfile.

### Utilisation

- En invité, le navigateur conserve une collection indépendante dans localStorage.
- Dans la bibliothèque, le crayon modifie le statut, la note, l’avis et la playlist. Un titre appartient à une seule playlist à la fois. Les notes entières sur 10 sont affichées par demi-étoiles sur 5.
- Depuis une recherche, ouvre **Fiche TMDB**. L’adresse associe le type à l’identifiant, par exemple [Interstellar](http://localhost:8082/titre?type=movie&id=157336). Les détails, la vidéo et les offres françaises dépendent des données disponibles. Les offres par abonnement proviennent de JustWatch via TMDB.
- Dans le profil, renseigne des liens HTTPS pour la photo et la bannière. Le navigateur charge les images directement. L’historique affiche les derniers titres terminés, avec la date d’ajout comme approximation pour les anciennes fiches.

Exporte ta collection depuis les réglages de ton ancien site. Connecte-toi sur la nouvelle version, ouvre les réglages et importe le JSON. Les titres existants sont conservés. Les anciennes fiches sans synopsis utilisent le catalogue local si possible.

Les comptes enregistrent leur collection sur le serveur à chaque modification. Recharge la page sur un autre appareil pour voir les changements. Si deux sessions changent la même version, la seconde écriture est refusée. Exporte les changements locaux avant de recharger et vérifie manuellement les fiches en conflit.

Arrête avec `docker compose down`. Le volume MySQL reste en place. L'option -v efface les données. `database/init.sql` initialise les volumes neufs. À chaque démarrage, `src/migrate.php` applique les créations de tables manquantes de `src/schema.sql`, sans supprimer de table.

### Stockage et sécurité

Le contrôleur utilise l’identifiant de la session PHP et vérifie le jeton CSRF pour chaque écriture. Les mots de passe sont hachés avec `password_hash`. Les requêtes préparées PDO isolent les valeurs des instructions SQL. La clé TMDB reste côté serveur.

Les comptes existants utilisent leur ancienne collection jusqu’à la première sauvegarde réussie. La transaction contrôle la révision, enregistre les playlists et les titres dans `playlists` et `user_media`, puis marque le compte dans `migrated_collections`. La colonne historique `users.collection` reste intacte et ne reflète plus les changements ultérieurs. Sauvegarde le volume complet avant un changement de version. Les champs secondaires de chaque fiche restent en JSON. Les images du profil sont référencées dans `profile_images`.

La sauvegarde envoie encore toute la collection, avec une limite de 4 Mo. Le serveur regroupe les insertions par lots de 100. Le catalogue TMDB est paginé et les réponses PHP sont mises en cache pendant 15 minutes.

### Hébergement

La configuration fournie écoute uniquement sur l'ordinateur local. Pour utiliser plusieurs appareils, déploie le même projet sur un serveur PHP avec MySQL persistant et HTTPS. Avec Docker, utilise un proxy HTTPS devant le port 8082 et passe COOKIE_SECURE à 1. Configure la transmission fiable de l'adresse cliente pour la limitation des tentatives. Prévois des sauvegardes du volume. Les comptes ne proposent pas encore de récupération de mot de passe ni de vérification par e-mail.

GitHub Pages et la configuration Vercel statique conservent le mode invité. Les comptes utilisent PHP, avec public/ comme seule racine web. Apache redirige les pages HTML vers public/index.php via apache.conf. Le contrôleur traite les actions du compte, le modèle utilise PDO et la vue injecte la session dans les pages existantes. La collection JSON est limitée à 4 Mo par requête.

### Vérifications

Au démarrage du service de test, `tests/migration.php` vérifie la conversion de 125 titres et la conservation de la copie historique. Le scénario Chromium utilise un projet Compose distinct et une base MySQL temporaire en mémoire. Il nécessite Docker Compose récent pour `!reset`, un accès Internet et TMDB configuré. Depuis la racine du projet, exécute les commandes suivantes.

```bash
docker compose -p pellicule-check -f compose.yaml -f compose.test.yaml run --build --rm browser
docker compose -p pellicule-check -f compose.yaml -f compose.test.yaml exec -T pellicule php /var/www/tests/tmdb.php
docker compose -p pellicule-check -f compose.yaml -f compose.test.yaml down
```

Sous PowerShell, `./tests/restart.ps1` redémarre les deux services locaux et compare les empreintes des tables applicatives. Exécute ce test sans écriture concurrente.

Autres tests disponibles

- `node --test tests/*.js` pour le catalogue et les filtres.
- `php tests/tmdb.php` pour le relais PHP.
- `python tests/accounts.py` avec requests installé, sur une instance locale de test uniquement. Le script crée un compte et vérifie deux sessions concurrentes.

## 🌐 Démonstration

[Essayer la démo en mode invité](https://pellicule-gamma.vercel.app). Pour tester les comptes, les profils et les fiches détaillées TMDB, lance la version Docker décrite plus haut.

## 📸 Aperçu de l'application

### Page d'accueil

Une interface immersive dédiée à la découverte cinématographique.

![Page d'accueil](screenshots/accueil.png)

### Fiche détaillée TMDB

La fiche rassemble le synopsis, la distribution, les plateformes françaises et les titres similaires. La carte « Ma bibliothèque » permet de noter le titre et de rédiger un avis.

![Fiche de Severance sur ordinateur](screenshots/severance-1440.jpg)

[Voir la fiche sur mobile](screenshots/severance-390.jpg)

### Bibliothèque personnelle

Un espace permettant d'organiser et de retrouver ses films et séries.

![Bibliothèque personnelle](screenshots/biblioth%C3%A8que.png)

### Favoris

Un espace dédié aux œuvres préférées de l'utilisateur.

![Favoris](screenshots/favoris.png)


## Présentation du projet

Pellicule est un projet personnel réalisé dans le cadre de ma formation Développeur Web et Web Mobile (DWWM) à l'ADRAR.

L'objectif est de proposer une expérience cinématographique moderne, intuitive et personnalisée, en combinant une identité visuelle immersive avec les données fournies par l'API The Movie Database (TMDB).

## Fonctionnalités

- Page d'accueil immersive
- Découverte de films et séries
- Recherche dynamique via l'API TMDB
- Affichage des affiches et informations cinématographiques
- Bibliothèque personnelle
- Gestion des favoris
- Pagination dynamique du catalogue
- Sauvegarde locale en invité ou sur MySQL avec un compte
- Interface responsive adaptée aux ordinateurs et mobiles

## Technologies utilisées

| Technologie | Utilisation |
|---|---|
| HTML5 | Structure des pages |
| CSS3 | Design et responsive design |
| JavaScript | Interactivité et logique applicative |
| PHP 8.4 et MySQL 8.4 | Comptes, profils et collections |
| Node.js | Relais TMDB sur Vercel |
| API TMDB | Données cinématographiques |
| Vercel | Hébergement et déploiement |
| Git et GitHub | Gestion des versions |

## Architecture

Le projet repose sur une séparation entre l'interface utilisateur et la récupération des données externes.

- `public/css/` : feuilles de style
- `public/js/` : logique applicative
- `public/images/` : ressources graphiques
- `api/tmdb.js` : communication serveur avec TMDB
- `tests/` : tests du projet
- `vercel.json` : configuration du déploiement

## Intégration de l'API TMDB

Pellicule utilise l'API The Movie Database pour récupérer les informations relatives aux films et séries.

Les requêtes transitent par le relais PHP ou la fonction Vercel afin de ne pas exposer directement la clé API dans le navigateur.

Le serveur lit `TMDB_API_KEY` ou `TMDB_READ_TOKEN`.

## Objectifs pédagogiques

- Développer une application web complète
- Concevoir une interface moderne et responsive
- Manipuler des données dynamiques
- Intégrer une API REST externe
- Sécuriser les clés API
- Organiser et structurer un projet web
- Déployer une application en production
- Utiliser Git et GitHub

## Évolutions envisagées

- Récupération du mot de passe par e-mail
- Sauvegarde différentielle des grandes collections
- Recommandations personnalisées
- Historique de plusieurs visionnages du même titre

## Auteur

**Yanisseuh_**

Étudiant en développement web et web mobile.

- [Profil GitHub](https://github.com/yanisseuh)
- [Pellicule](https://pellicule-gamma.vercel.app)

## Remerciements

Les données et affiches cinématographiques sont fournies par The Movie Database (TMDB).
