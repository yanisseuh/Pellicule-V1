# Pellicule

Une bibliothèque personnelle pour les films, séries, animés et documentaires.

## Premier essai

Décompresse le projet puis ouvre `index.html`. La page d’accueil présente trois films et une sélection de 14 titres avec leurs affiches. Les visuels du catalogue sont intégrés au projet. La recherche locale fonctionne sans clé et sans connexion.

1. Clique sur **Interstellar** sous l’image d’accueil, puis sur **Ajouter à ma bibliothèque** et **Voir dans ma bibliothèque**.
2. Clique sur le crayon de sa fiche. Choisis **Terminé**, donne une note sur 10 et enregistre.
3. Recharge la page. La note et le statut doivent rester visibles si le navigateur autorise le stockage local.
4. Retourne sur **Accueil** et clique sur **Tout voir** pour parcourir les 14 titres. Le raccourci `/` ouvre la recherche.
5. Pour ajouter un autre titre, ouvre **Ma bibliothèque**, **Ajouter un titre**, puis **Ajout manuel**. Tu peux préciser une URL d’affiche. Chaque fiche peut appartenir à une seule playlist.

Pour garder les données en commun entre les deux pages, lance de préférence **Live Server** dans le dossier `public` ou utilise le serveur PHP ci-dessous. Certains navigateurs isolent le stockage de chaque fichier ouvert par double-clic.

## Retrouver sa collection

Pellicule utilise les mêmes clés que le prototype, `pellicule.watchlist.v1` et `pellicule.playlists.v1`. Les données restent dans le navigateur, sans compte ni base distante.

Pour retrouver les données de Live Server, ouvre la nouvelle page avec le même navigateur, le même profil, le même protocole, le même hôte et le même port. Par exemple, si tu utilisais `http://127.0.0.1:5500/watchlist.html`, ouvre le dossier **public** dans VS Code puis lance Live Server sur **watchlist.html** à cette adresse. Le comportement des fichiers ouverts en double-cliquant dépend du navigateur.

Pour changer d'adresse ou de machine, ouvre les paramètres via la roue dentée et choisis **Exporter en JSON**. Sur la nouvelle adresse, choisis **Importer**. Une bibliothèque de démonstration intacte laisse sa place à la sauvegarde. Sinon, l'import ajoute les fiches manquantes et garde les fiches existantes en cas de doublon. Importe uniquement tes propres sauvegardes (5 Mo maximum). Les notes personnelles font partie de l'export.

## Bibliothèque et favoris

Le cœur sur l’affiche ajoute ou retire un favori. Le statut se change directement au bas de l’affiche. Clique sur l’affiche ou sur le crayon pour ouvrir la fiche et modifier une note, une playlist ou un commentaire. La suppression se fait depuis la fiche. Les filtres de statut et de type s’appliquent à la vue active. La bibliothèque affiche 24 cartes par page et charge les images à la demande.

## Connexion personnelle à TMDB

1. Récupère ton **API Read Access Token** dans les [réglages API de TMDB](https://www.themoviedb.org/settings/api).
2. Depuis **Ma bibliothèque** ou **Favoris**, ouvre la roue dentée. Colle ton jeton dans le champ **Jeton de lecture TMDB**, puis clique sur **Connecter**. Le site vérifie la connexion avec une requête de découverte de films.
3. Ferme les réglages et clique sur **Ajouter un titre** ou **Ajouter un favori**. Parcours les films et séries populaires ou recherche un titre. Le bouton **Suivant** permet de parcourir les pages disponibles.
4. Clique sur une affiche pour enregistrer le titre. L’ajout aux favoris réutilise la fiche si elle existe déjà.

Ce mode fonctionne avec un navigateur qui autorise la connexion HTTPS à TMDB. Le jeton est utilisé en mémoire sur la page de la bibliothèque, uniquement pour les appels vers TMDB. Il disparaît lorsque tu quittes cette page ou la recharges. Il ne fait partie ni des exports ni des données locales. La page d’accueil conserve son fonctionnement et ses visuels. Ne partage jamais ta clé ou ton jeton dans une capture, un message ou un dépôt.

Le catalogue se met à jour à chaque ouverture et à chaque recherche. Les titres disponibles sont chargés page par page selon les résultats de TMDB. Les films et séries sont distingués par leur type et leur identifiant TMDB. Une recherche peut contenir des personnes, qui sont écartées. Si une page n’affiche aucun titre, vérifie la suivante. TMDB accepte au maximum 500 pages par requête. Affine ta recherche pour retrouver un titre précis. En cas d’indisponibilité, le catalogue local et l’ajout manuel restent accessibles. Le nombre de titres enregistrés dépend de l’espace disponible dans le navigateur. Exporte régulièrement ta collection.

## Connexion permanente avec Docker

La configuration du serveur s’applique à tous les visiteurs de ton installation. Utilise soit une clé API v3 dans `TMDB_API_KEY`, soit un jeton de lecture dans `TMDB_READ_TOKEN`. Le jeton a priorité si les deux variables sont renseignées. Live Server ne lance pas PHP.

Dans PowerShell, à la racine du dossier et avec Docker Desktop démarré, crée ton fichier de configuration une seule fois.

```powershell
Copy-Item .env.example .env
```

Ouvre `.env` et renseigne uniquement la ligne correspondant à ton identifiant, après le signe égal. Garde ce fichier privé, hors de `public/` et de GitHub. Lance ensuite le serveur.

```powershell
docker compose up --build
```

Ouvre [Pellicule](http://127.0.0.1:8082/). Pour arrêter le serveur, lance `docker compose down` dans un second terminal à la racine du projet. Après modification de la clé, relance `docker compose up --build --force-recreate`.

## Variante avec PHP installé

PHP 8.1 ou plus récent et l'extension cURL sont nécessaires pour TMDB. Configure la variable d'environnement du processus PHP, puis exécute la commande suivante à la racine.

```sh
php -S 127.0.0.1:8082 -t public
```

PHP seul ne charge pas automatiquement le fichier `.env`. Avec ces deux méthodes, [le diagnostic du relais](http://127.0.0.1:8082/tmdb.php?action=status) indique si une clé est présente et si cURL est chargé. Une recherche réelle permet ensuite de vérifier la validité de la clé. Sans configuration, Pellicule utilise le catalogue local.

## Organisation

- `public/index.html`, `public/css/home.css` et `public/js/home.js` composent l’accueil, le carrousel et les fiches.
- `public/watchlist.html` contient la bibliothèque et les formulaires.
- `public/css/navigation.css` définit le menu commun.
- `public/css/style.css` gère les thèmes visuels des affiches, les cartes et la mise en page mobile.
- `public/js/catalog.js` normalise les titres et adapte les résultats de TMDB.
- `public/js/app.js` gère les filtres, les playlists et la modification des fiches.
- `public/js/collection.js` partage le stockage et les ajouts entre les pages.
- `public/js/search.js` gère la recherche sur l’accueil.
- `public/css/library.css` définit le style de la bibliothèque et des favoris.
- `public/js/library-model.js` gère la pagination, les compteurs filtrés et la détection des doublons.
- `public/js/library-search.js` gère le sélecteur de titres et les réglages TMDB.
- `public/js/tmdb.js` adapte les réponses de l’API et choisit entre le relais PHP et la connexion personnelle.
- `public/tmdb.php` traite les requêtes de recherche. Seul le dossier public doit être servi par PHP.
- `src/Tmdb.php` filtre les réponses et limite la recherche à 30 requêtes par minute par adresse IP sur une instance.

## Vérifications

Avec Node.js 20 ou plus récent et PHP, les tests suivants fonctionnent sans clé et sans dépendances supplémentaires.

```sh
node --test tests/catalog.test.js tests/library.test.js
php tests/tmdb.php
```

La collection reste locale. La synchronisation MySQL et les comptes utilisateurs sont des évolutions prévues.

## Crédits

Les polices DM Sans, DM Mono et Space Grotesk sont intégrées avec leurs licences dans `public/fonts/`. Les 14 affiches locales proviennent de MetaHub et de TMDB. Les trois fonds d’accueil proviennent de MetaHub. Les liens source figurent dans [CREDITS.md](CREDITS.md). Les visuels restent la propriété de leurs ayants droit. Le site utilise une affiche de secours en CSS si aucun visuel ne peut être chargé. Lorsque la recherche distante est active, les données et les affiches proviennent de TMDB.

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Documentation TMDB

[Authentification](https://developer.themoviedb.org/docs/authentication-application) · [Découvrir les films](https://developer.themoviedb.org/reference/discover-movie) · [Découvrir les séries](https://developer.themoviedb.org/reference/discover-tv) · [Recherche](https://developer.themoviedb.org/reference/search-multi) · [Limites et erreurs](https://developer.themoviedb.org/docs/errors)

## Déploiement Vercel

Importer le dépôt avec le preset Other et le dossier racine `./`. Le fichier `vercel.json` sert le dossier `public` et le navigateur appelle la fonction Node `api/tmdb.js` en production. Configurer `TMDB_API_KEY` (clé v3) dans les variables Production puis redéployer. Tester `/api/tmdb?action=status` puis `/api/tmdb?action=discover&type=movie&page=1`. Le serveur PHP reste disponible pour le développement local. Le relais Vercel utilise un cache partagé de courte durée ; il ne possède pas de limite distribuée par IP. Pour une diffusion importante, ajouter une protection de débit côté plateforme.
