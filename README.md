
# 🎬 Pellicule

> Ton cinéma, à ta façon.

Pellicule est une application web de découverte et de gestion de films et séries. Elle permet aux utilisateurs d'explorer un catalogue cinématographique, de constituer leur bibliothèque personnelle et de retrouver leurs œuvres favorites.

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![TMDB](https://img.shields.io/badge/TMDB-01B4E4?style=for-the-badge)

## 🌐 Démonstration

[Accéder à Pellicule](https://pellicule-gamma.vercel.app)


## 📸 Aperçu de l'application

### Page d'accueil

Une interface immersive dédiée à la découverte cinématographique.

![Page d'accueil](screenshots/accueil.png)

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
- Sauvegarde locale des données utilisateur
- Interface responsive adaptée aux ordinateurs et mobiles

## Technologies utilisées

| Technologie | Utilisation |
|---|---|
| HTML5 | Structure des pages |
| CSS3 | Design et responsive design |
| JavaScript | Interactivité et logique applicative |
| Node.js | Fonction serveur |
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

Les requêtes transitent par une fonction serveur hébergée sur Vercel afin de ne pas exposer directement la clé API dans le navigateur.

La clé est stockée dans une variable d'environnement :

`TMDB_API_KEY`

## Installation

Cloner le dépôt :

```bash
git clone https://github.com/yanisseuh/Pellicule.git
cd Pellicule
```

Pour utiliser l'intégration TMDB, configurer la variable d'environnement `TMDB_API_KEY` dans un environnement compatible avec les fonctions serveur Vercel.

## Déploiement

Le projet est hébergé sur Vercel et connecté à GitHub.

Les modifications envoyées sur la branche principale peuvent être automatiquement déployées en production.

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

- Authentification des utilisateurs
- Base de données distante
- Synchronisation de la bibliothèque entre appareils
- Recommandations personnalisées
- Statistiques de visionnage
- Amélioration des filtres de recherche

## Auteur

**Yanisseuh_**

Étudiant en développement web et web mobile.

- [Profil GitHub](https://github.com/yanisseuh)
- [Pellicule](https://pellicule-gamma.vercel.app)

## Remerciements

Les données et affiches cinématographiques sont fournies par The Movie Database (TMDB).

