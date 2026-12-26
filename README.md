<div align="center">

<a href="https://openworldfrance.fr"><picture><source media="(prefers-color-scheme: dark)" srcset="logo/logo-relief-sombre.svg"><img src="logo/logo-relief.svg" alt="OpenWorldFrance" width="560"></picture></a>

# La carte de France en 3D, ville par ville.

**Recréer toute la France en 3D, ville par ville, avec celles et ceux qui y vivent.**

Une initiative visant à valoriser les territoires et à rendre la culture accessible à tous.

## [OpenWorldFrance.fr](https://openworldfrance.fr)

[Connecter ta carte](#connecter-ta-carte) · [La structure](docs/STRUCTURE.md) · [Les totems](https://github.com/Open3DWorld/FranceTotem)

<a href="https://openworldfrance.fr"><img src="docs/img/accueil.jpg" alt="La France en relief avec les premières villes" width="100%"></a>

</div>

## L’idée

Un peu partout, quelqu’un reconstruit sa ville en 3D : un quartier, un parc, un port, parfois un jeu entier. Chacun dans son coin.

OpenWorldFrance les rassemble sur **une seule carte**. Plus il y a de créateurs, plus la France prend forme. Et la tienne manque peut-être encore.

## L’objectif

Reconstruire tout le territoire français avec un réalisme fidèle : de véritables jumeaux numériques, bâtis à plusieurs, avec l’aide de l’intelligence artificielle. Pour la science, la culture, l’école et la vie locale. Les maquettes d’aujourd’hui ne sont qu’un début.

## Comment ça marche

**1. Trouve ta commune.** Ses bâtiments, son eau et ses parcs surgissent en 3D à partir des données de l’IGN.

**2. Prends-la.** Personne ne l’a encore construite ? La place de pionnier est libre.

**3. Montre-la.** Chaque ville a sa carte à partager.

<div align="center"><img src="docs/img/carte-sete.jpg" alt="Carte à partager de Sète : pionnier recherché" width="360"></div>

## Connecter ta carte

Tu as déjà ta carte ? Elle se relie aux autres si elle suit [**la structure**](docs/STRUCTURE.md) : une fiche `openworld.json`, un modèle `.glb` en mètres (X vers l’est, Y vers le haut, Z vers le sud), et le totem de ta commune.

```bash
node outils/demarrer.mjs 34301 ../ma-carte    # prépare la fiche et une maquette IGN
node outils/verifier.mjs ../ma-carte          # dit ce qu’il reste à corriger
```

Puis envoie le lien de ton dépôt avec [**Connecter ma carte**](https://github.com/Open3DWorld/openworldfrance/issues/new?template=connecter.yml).

## Le totem de ta commune

Un objet, un animal, un plat, une statue : ce qui fait dire « ça, c’est chez nous ». Il se propose sur [**FranceTotem**](https://github.com/Open3DWorld/FranceTotem), avec une image et, pour le poser sur la carte, un [modèle 3D](docs/STRUCTURE.md#le-totem).

## Les technologies

[Three.js](https://github.com/mrdoob/three.js) (WebGL), sans framework · données IGN (BD TOPO, RGE ALTI) lues en direct · [geo.api.gouv.fr](https://geo.api.gouv.fr) · glTF 2.0 (`.glb`) pour les modèles · [détail](docs/STRUCTURE.md#les-technologies-du-site)

## Les règles du jeu

- **Un lieu réel**, construit à partir de données réelles (IGN, OpenStreetMap…).
- **Ton style** : réaliste ou low-poly.
- **Plusieurs créateurs par commune** : personne ne bloque personne.
- **Ton travail reste à toi** : la carte le montre et te crédite.

## Participer

Tu construis ta ville, ou tu veux t’y mettre ? [**Ouvre une demande « Je prends ma ville »**](https://github.com/Open3DWorld/openworldfrance/issues/new?template=ma-ville.yml).

Ton projet apparaît déjà et tu veux le corriger ou le retirer ? [Dis-le ici](https://github.com/Open3DWorld/openworldfrance/issues/new?template=correction.yml).

## Où on en est

Le site est en ligne sur [OpenWorldFrance.fr](https://openworldfrance.fr), et son code est dans ce dépôt. Il montre la France en relief et génère n’importe quelle commune en 3D. Les avancées sont sur le [blog](https://openworldfrance.fr/blog/).

Les vidéos et images des créateurs cités ne sont pas dans le dépôt : elles leur appartiennent.

Contact : contact@openworldfrance.fr

Pas encore fait : afficher sur le site le modèle 3D de chaque carte connectée. Pour l’instant, les cartes sont rattachées à la main. Envisagé ensuite : un compte créateur avec GitHub.

## Crédits

Données © IGN (BD TOPO, Licence Ouverte) · Relief : Terrain Tiles · [Three.js](https://github.com/mrdoob/three.js) (MIT) · Police [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) (OFL).

## Licence

© 2026 Enzo Valvasori. [PolyForm Noncommercial 1.0.0](LICENSE) : tu peux utiliser, modifier et partager le projet pour un usage non commercial, en gardant la licence et la mention de copyright. Pour un usage commercial, demande-moi. Voir aussi [NOTICE](NOTICE) (éléments de tiers) et [CONTRIBUTING](CONTRIBUTING.md).

<div align="center">

Un projet d’**Enzo Valvasori**

</div>
