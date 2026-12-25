# La structure d’une carte OpenWorldFrance

Pour se **connecter**, une carte suit les règles de cette page. Ton code reste chez toi, dans ton dépôt.

> Aujourd’hui, le site ne charge pas encore ces fichiers tout seul : chaque carte est relue puis rattachée à la main. Cette structure fixe dès maintenant ce que le site attendra.

## En pratique

Il faut [Node.js](https://nodejs.org) 18 ou plus. Rien d’autre à installer.

```bash
git clone https://github.com/Open3DWorld/openworldfrance
cd openworldfrance
node outils/demarrer.mjs 34301 ../ma-carte    # le code INSEE de ta commune
```

Tu obtiens la fiche `openworld.json` et une première maquette (terrain et bâtiments de l’IGN), déjà dans le bon repère.

1. Remplace la maquette par ta carte, ou pars d’elle.
2. Complète `openworld.json`.
3. Vérifie : `node outils/verifier.mjs ../ma-carte`
4. Publie le dossier dans un dépôt public, puis envoie le lien avec [**Connecter ma carte**](https://github.com/Open3DWorld/openworldfrance/issues/new?template=connecter.yml).

Un exemple complet et conforme : [`format/exemple/`](../format/exemple).

## Les fichiers

```text
ta-carte/
├── openworld.json      la fiche de la carte, à la racine du dépôt
├── openworld/
│   ├── carte.glb       le modèle destiné à OpenWorldFrance
│   └── apercu.jpg      une image (conseillée)
└── …                   ton code, organisé comme tu veux
```

## openworld.json

La référence exacte est le schéma [`format/openworld.schema.json`](../format/openworld.schema.json).

| Champ | Contenu |
| --- | --- |
| `format`, `version` | `"openworld"`, `1` |
| `commune` | `nom` et `code_insee` |
| `carte` | `titre`, `auteur`, `code` (lien `https` vers le dépôt), `techno`, `style` (`realiste`, `low-poly` ou `autre`), `demo` et `apercu` facultatifs |
| `licences` | `code` et `modeles` |
| `origine` | `lat`, `lon` (WGS 84) et `altitude_m` du point (0, 0, 0) |
| `emprise` | `ouest`, `est`, `sud`, `nord` : limites en mètres depuis l’origine (ouest et sud négatifs, 2 500 au plus de chaque côté) |
| `modele` | chemin du `.glb` |
| `sources` | chaque source de données : `nom`, `licence` |
| `totem` | `nom` et `lien` vers [FranceTotem](https://github.com/Open3DWorld/FranceTotem) |
| `autorisation_affichage` | `true` |

## Le repère

- **1 unité = 1 mètre.**
- **X vers l’est, Y vers le haut, Z vers le sud.**
- Le point (0, 0, 0) correspond à `origine`.
- Le site montre aujourd’hui un carré de **700 m**, par défaut autour de la mairie.

Dans **Blender** : X = est, Y = nord, Z = haut. Exporte en *glTF Binary (.glb)*, option *+Y Up* cochée, sans compression.

## Le modèle 3D

| Règle | Limite |
| --- | --- |
| Format | glTF 2.0 binaire (`.glb`), textures intégrées |
| Poids | 15 Mo |
| Triangles | 500 000 |
| À éviter | fichiers extérieurs, Draco, Meshopt, KTX2, instanciation |

Ton moteur est libre (Three.js, Blender, Unreal, Godot, Unity…) tant qu’il sort un `.glb` conforme.

## Les données

Des lieux réels, à partir de données réelles : IGN (BD TOPO et RGE ALTI, Licence Ouverte 2.0), OpenStreetMap (ODbL), tes propres relevés et photos. Liste chaque source. N’utilise pas de données dont la licence interdit la redistribution, par exemple des maillages extraits de Google Maps.

## Le totem

Chaque carte vient avec le totem de sa commune, proposé sur [**FranceTotem**](https://github.com/Open3DWorld/FranceTotem). Une image suffit pour le proposer. Pour le poser en 3D sur la carte de France, il faut un `totem.glb` :

| Règle | Limite |
| --- | --- |
| Base | à y = 0 (un socle peut descendre à -0,5), centrée |
| Taille | 6,5 × 10 × 6,5 au plus (largeur × hauteur × profondeur, en unités de carte) |
| Triangles | 30 000 |
| Poids | 1 Mo |
| Couleurs | à plat (matériaux ou couleurs de sommets), sans texture |

```bash
node outils/verifier.mjs --totem totem.glb
```

Exemple : [les Trois Grâces de Montpellier](https://github.com/Open3DWorld/FranceTotem/tree/main/totems/34-montpellier).

## Les technologies du site

| | |
| --- | --- |
| Rendu 3D | [Three.js](https://github.com/mrdoob/three.js) r185 (WebGL) |
| Pages | HTML, CSS et modules JavaScript, sans framework |
| Communes | [geo.api.gouv.fr](https://geo.api.gouv.fr) |
| Villes en 3D | IGN : BD TOPO et RGE ALTI, lus en direct ([`js/geo.js`](../js/geo.js), [`js/ville.js`](../js/ville.js)) |
| Relief de la France | Terrain Tiles |
| Échange de modèles | glTF 2.0 (`.glb`) |

## Tes droits

Ta carte reste à toi, sous les licences que tu choisis (par exemple MIT ou AGPL pour le code, CC BY pour les modèles). Avec `autorisation_affichage: true`, tu autorises OpenWorldFrance à afficher sur son site ton modèle, ton image et les informations de la fiche, avec ton nom. Pour corriger ou retirer une carte : [ce formulaire](https://github.com/Open3DWorld/openworldfrance/issues/new?template=correction.yml).
