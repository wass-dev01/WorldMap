# WorldMap — Globe 3D & Liquid Glass

Webapp globe 3D avec **vraie carte consultable** (rues, frontières, labels) et interface minimaliste en style **glassmorphism / liquid glass**.

## Fonctionnalités

- **Globe 3D** (MapLibre GL) : vraie carte avec rues, pays, labels — rotation, zoom, consultation
- **Recherche de lieux** (Nominatim) : clic → vol vers le lieu + marqueur
- **Apparences** : Sombre (CARTO), Satellite (Esri), Terrain (OpenTopoMap)
- **Ma position** : géolocalisation + marqueur vert
- **Barre du bas** : coordonnées et niveau de zoom en temps réel

## Lancer l’app

Un **serveur local** est nécessaire (chargement de modules ES et textures) :

```bash
npx serve .
```

Puis ouvrir `http://localhost:3000`.

## Structure

- `index.html` — structure UI liquid glass
- `styles.css` — glassmorphism (blur, bordures légères, coins arrondis)
- `app.js` — MapLibre GL (projection globe, styles CARTO/Esri/OpenTopoMap, recherche, géoloc)

Dépendances : MapLibre GL JS (CDN), tuiles CARTO / Esri / OpenTopoMap (gratuites).
