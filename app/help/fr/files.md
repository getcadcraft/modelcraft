---
title: Ouvrir, enregistrer, importer et exporter
summary: Le fichier ModelCraft, ce que vous pouvez importer et envoyer, où vont les fichiers, et ce qui change hors ligne et entre navigateurs.
keywords: taille du fichier, gros fichier, carte des tailles, ce qui alourdit le fichier, ouvrir, enregistrer, importer, exporter, fichier, 3dm, skp, récupérer, enregistrement automatique, récents, bureau, ouvrir dans 3d, transfert, télécharger, fichier modelcraft, dae, collada, obj, gltf, glb, stl, step, stp, ifc, dwg, dxf, formats, hors ligne, enregistrer sous
from: 942d09b3
---

ModelCraft lit et écrit des fichiers sur votre ordinateur. Rien n'est envoyé : un fichier que vous ouvrez est lu dans votre navigateur, et un fichier que vous enregistrez est un téléchargement. Voir [Où vont vos fichiers](common:your-files).

## Formats en un coup d'œil

| Format | Ouvrir | Importer | Exporter | Usage |
|---|---|---|---|---|
| ModelCraft (`.modelcraft`) | oui | non | {{ui:Enregistrer}} | Votre fichier de travail. Tout est conservé. |
| USD (`.usd`, `.usda`, `.usdc`, `.usdz`) | oui | oui | {{ui:Enregistrer sous}}, {{ui:Exporter}} | Logiciels de rendu et d'assemblage de scènes. Le USD propre à ModelCraft conserve tout. Voir [Enregistrer, ouvrir et exporter en USD](topic:usd). |
| SketchUp (`.skp`) | non | oui | non | Importer des modèles SketchUp. Conserve les groupes, les composants, les couleurs, les textures sur les faces, les étiquettes et les arêtes douces. Voir [Importer un modèle SKP](topic:import-sketchup-files). |
| Collada (`.dae`) | non | oui | oui | Échanger des modèles avec d'autres modeleurs 3D. Conserve les groupes, les composants et les couleurs. |
| OBJ (`.obj`) | non | oui | oui | Logiciels de rendu et de visualisation. |
| glTF (`.glb`, `.gltf`) | non | oui | `.glb` seulement | Visionneuses web, moteurs de jeu, RA. |
| STL (`.stl`) | non | oui | oui | Impression 3D (en millimètres). |
| PLY (`.ply`) | non | oui | oui | Maillages avec couleurs : scans, impression couleur. |
| FBX (`.fbx`) | non | oui | oui | Modèles provenant de logiciels d'animation et de jeu, ou destinés à ces logiciels (lecture : FBX 2011 et plus récent ; écriture : FBX 7.4 binaire). |
| Alembic (`.abc`) | non | oui | non | Caches de géométrie, à leur premier échantillon. |
| STEP (`.step`, `.stp`) | non | oui | non | Pièces venant de modeleurs de pièces et de fournisseurs, sous forme de maillages fermés à leur vraie taille. Voir [Formats de fichiers](topic:formats). |
| SolidCraft (`.sc`, `.solidcraft`) | non | oui | non | Les solides enregistrés d'une conception, chaque corps sous sa propre forme, fermé lorsque le corps est fermé, prêt pour l'étape d'impression. Dimensions et historique restent dans le fichier : ouvrez-le dans PartCraft pour les modifier. Voir [Formats de fichiers](topic:formats). |
| `.3dm` | non | oui | non | Modèles NURBS : polysurfaces, maillages, courbes, blocs et calques, sous forme de maillages, d'arêtes, de composants et d'étiquettes. Voir [Importer un modèle .3dm](topic:import-3dm-files). |
| 3MF (`.3mf`) | non | non | oui | Impression 3D, avec couleurs (en millimètres). Depuis {{ui:Vérifier pour l'impression 3D (STL ou 3MF)…}} : voir [Préparer un modèle pour l'impression 3D](topic:print-3d). |
| IFC (`.ifc`) | non | non | oui | Logiciels BIM, et BimCraft. |
| DWG (`.dwg`) | non | oui | oui | Un plan de site ou un plan d'étage sur lequel modéliser ; envoi du modèle vers un logiciel de CAO. |
| DXF (`.dxf`) | non | oui | oui | Identique, pour tout logiciel de CAO. |

[Formats de fichiers en détail](topic:formats) indique exactement ce que chaque format conserve et omet.

## Le fichier ModelCraft

{{ui:Fermer}} dans le groupe {{ui:Fichier}} ferme le modèle ouvert et laisse un modèle vide, en demandant d'abord s'il y a des modifications non enregistrées.

Un fichier `.modelcraft` conserve tout le modèle : la géométrie, les groupes, les composants, les guides, les scènes, les unités, ainsi que la caméra et le style que vous utilisiez à l'enregistrement. Il ne conserve pas l'historique d'annulation.

### Ouvrir un modèle

1. Cliquez sur {{ui:Ouvrir}} dans le groupe {{ui:Fichier}}, ou appuyez sur {{key:Mod+O}}.
2. Si le modèle affiché a des modifications non enregistrées, ModelCraft demande : « Ce modèle contient des modifications non enregistrées. Enregistrer une copie d'abord ? » Choisissez {{ui:Enregistrer une copie}}, {{ui:Abandonner les modifications}} ou {{ui:Annuler}}.
3. Choisissez le fichier `.modelcraft`.

Le modèle s'ouvre dans les unités où il a été enregistré, avec la caméra d'enregistrement. Vous pouvez aussi déposer un fichier `.modelcraft` sur la vue 3D, ou cliquer sur un fichier de la liste des récents sur la carte de démarrage (navigateurs capables de rouvrir un fichier, et l'application de bureau).

:::desktop
Dans l'application de bureau, un double-clic sur un fichier `.modelcraft` l'ouvre dans ModelCraft, et **Ouvrir avec** sur un fichier Collada, OBJ, glTF, DWG ou DXF l'ouvre aussi (il est importé dans un nouveau modèle).
:::

### Enregistrer un modèle

Cliquez sur {{ui:Enregistrer}} ou appuyez sur {{key:Mod+S}}. Le navigateur télécharge `<nom>.modelcraft`, où le nom est celui du fichier ouvert, ou « Sans titre » pour un nouveau modèle.

:::desktop
Dans l'application de bureau, {{ui:Enregistrer}} écrit le fichier ouvert à sa place. Un nouveau modèle demande où l'enregistrer.
:::

- {{ui:Enregistrer sous}} ({{key:Mod+Shift+S}}) enregistre une copie en fichier `.modelcraft` ou en [USD](topic:usd) ; lorsque le navigateur le permet, il demande le nom et l'emplacement. Sinon, renommez le fichier téléchargé : le prochain enregistrement après l'ouverture du fichier renommé utilise le nouveau nom.
- Chaque enregistrement est un nouveau téléchargement. Selon les réglages du navigateur, il va directement dans votre dossier de téléchargements ou demande où enregistrer. Si un fichier portant ce nom existe déjà, la plupart des navigateurs ajoutent un numéro, comme `Sans titre (1).modelcraft`.

:::chromium
Pour choisir le dossier à chaque fois, ouvrez les paramètres du navigateur, recherchez « téléchargements » et activez « Demander où enregistrer chaque fichier avant de le télécharger ».
:::

:::firefox
Pour choisir le dossier à chaque fois, ouvrez **Paramètres**, puis **Général**, et sous « Téléchargements » choisissez « Toujours demander où enregistrer les fichiers ».
:::

:::safari
Pour changer l'emplacement des téléchargements, ouvrez **Safari**, puis **Réglages**, puis **Général**, et réglez « Emplacement des fichiers téléchargés ».
:::

### Commencer un nouveau modèle

Cliquez sur {{ui:Nouveau}}. S'il y a des modifications non enregistrées, ModelCraft demande d'abord. Un nouveau modèle commence vide, dans l'unité de votre région (pieds et pouces aux États-Unis, millimètres ailleurs), sans scènes.

### Si le navigateur se ferme avant l'enregistrement

ModelCraft garde une copie du travail non enregistré dans votre navigateur quelques secondes après chaque modification. La copie est écrite en arrière-plan, de sorte qu'un gros modèle ne vous ralentit pas. Si l'onglet ou le navigateur se ferme avant l'enregistrement, la prochaine ouverture de ModelCraft demande « Récupérer votre travail ? ». La récupération ouvre le modèle tel qu'il était, sans être enregistré dans un fichier : enregistrez-le pour le garder. Voir [Récupérer votre travail](common:recover).

### Depuis CadCraft : Ouvrir dans ModelCraft

Dans l'application de dessin CadCraft, **Affichage**, puis **Plus**, puis **Ouvrir dans ModelCraft** transmet le dessin ouvert à ModelCraft dans un nouvel onglet, sous forme de DWG. Il arrive comme un DWG importé : des lignes au sol, dans un groupe, prêtes à être modélisées. Rien n'est envoyé ; le fichier passe par le stockage propre à votre navigateur.

### Ce qui alourdit le fichier

Un grand modèle est lent à enregistrer, et il est utile de savoir pourquoi. **Infos sur le modèle**, puis **Taille**, dessine le fichier sous forme de boîtes : plus la boîte est grande, plus elle occupe de place dans le fichier enregistré. Les images, les composants, les groupes, les maillages, les matériaux, les scènes et la géométrie libre de premier niveau reçoivent chacun une couleur, et une légende se trouve sous la carte.  Un composant placé cinquante fois est une seule boîte, marquée « placé 50 fois », car le fichier ne le conserve qu'une fois.

- **Cliquez sur une boîte** pour la sélectionner. Pour un groupe ou un composant, ses placements sont aussi sélectionnés dans le modèle et affichés dans l'{{ui:Arborescence}}. La fenêtre Taille ne bloque pas le modèle tant que cet onglet est ouvert, de sorte que vous pouvez continuer à travailler à côté.
- **Double-cliquez sur une boîte**, ou appuyez sur {{key:Enter}}, pour entrer dedans et voir ses parties. La ligne au-dessus de la carte indique où vous êtes ; cliquez sur une étape précédente, ou appuyez sur {{key:Backspace}}, pour en sortir.
- **Les touches fléchées** se déplacent d'une boîte à l'autre. Chaque boîte a un nom lu à voix haute, avec sa taille et sa part dans l'élément qui la contient.
- **Plus grands éléments** liste les vingt plus gros éléments avec le nom, le type, la taille et la part. Cliquez sur un en-tête pour trier par taille, nom ou type ; cliquez sur une ligne pour marquer sa boîte sur la carte.
- **Où utilisé** sélectionne les placements du groupe ou du composant choisi. **Purger les inutilisés** supprime les groupes et composants qui ne sont placés nulle part ; **Annuler** les rétablit.

Les tailles sont celles du texte qu'écrit Enregistrer, qui n'est pas compressé ; le total est donc la taille du fichier enregistré (la section Fichier affiche le même nombre). Les très petites parties, de moins de 0,2 % de la boîte qui les contient, sont regroupées dans une seule boîte **Autres**. ModelCraft ne permet pas encore de réduire la taille d'une image ; une grande image ne peut donc pas être réduite ici : remplacez-la par une plus petite.

## Importer

Importer ajoute un fichier au modèle ouvert ; il ne le remplace pas.

1. Cliquez sur {{ui:Importer}} dans le groupe {{ui:Fichier}}, ou déposez le fichier sur la vue 3D.
2. Choisissez un fichier SketchUp, Collada, OBJ, glTF, FBX, PLY, STL, Alembic, STEP, `.3dm`, USD, DWG ou DXF.

   Le fichier arrive sous la forme d'**un seul groupe**, sélectionné, et la vue fait un zoom pour le montrer. La barre d'état indique ce qui est arrivé et liste ce qui n'a pas pu être importé, par exemple « Non importé : 2 texture ».

3. Pour travailler directement sur sa géométrie, double-cliquez sur le groupe pour le modifier de l'intérieur, ou cliquez sur {{ui:Décomposer}}.

Quelques points à savoir :

- **Taille et sens vertical :** les fichiers Collada indiquent leur unité et leur axe vertical, et ModelCraft les convertit. glTF est toujours en mètres. Les fichiers OBJ ne portent aucune unité : ModelCraft les lit en mètres, avec Y vers le haut. Si un OBJ arrive 1000 fois trop grand ou trop petit, utilisez [Échelle](topic:rotate-scale) avec un facteur tel que `0.001` ou `1000`.
- **DWG et DXF** arrivent sous forme de lignes (arêtes) au sol, et non de faces. Si le dessin n'indique pas son unité, une boîte de dialogue intitulée « Unités du dessin » demande ce que vaut une unité du dessin. Voir [Modéliser sur un plan de site](topic:site-plan).
- **Limites :** les fichiers de plus de 300 Mo sont refusés à l'import, et ceux de plus de 200 Mo à l'ouverture. Les fichiers de plus de 2 millions de sommets ou de faces sont refusés comme trop gros. Un OBJ de plus de 64 Mo est refusé avant d'être lu. Les fichiers texte (Collada, OBJ, STL ASCII, USD texte) sont lus par morceaux, d'environ 4 Mo, de sorte qu'aucun bloc de texte ne contient le fichier entier ; un OBJ de 16 Mo a utilisé environ 0,5 Go de mémoire pendant son ouverture lors de notre test.

## Exporter

1. Cliquez sur {{ui:Exporter}} dans le groupe {{ui:Fichier}}.
2. Choisissez un format : {{ui:glTF binaire (.glb)}}, {{ui:Collada (.dae)}}, {{ui:OBJ (.obj)}}, {{ui:STL pour l'impression (.stl, millimètres)}}, {{ui:PLY avec couleurs (.ply)}}, {{ui:USD (.usda, .usdc, .usdz)…}}, {{ui:IFC pour BimCraft (.ifc)}}, {{ui:DWG pour la CAO (.dwg, 2004)}} ou {{ui:DXF pour la CAO (.dxf, R12)}}.

Le navigateur télécharge le fichier, nommé comme le modèle. Tout le modèle est exporté, pas seulement la sélection. Les fichiers glTF, Collada et OBJ sont écrits en arrière-plan, de sorte que ModelCraft continue de fonctionner pendant l'export d'un gros modèle ; le téléchargement démarre lorsque le fichier est prêt. Un modèle vide n'est pas exporté : « Le modèle est vide : dessinez d'abord quelque chose. » Voir [Exporter un modèle vers d'autres logiciels](topic:export-model).

## En ligne et hors ligne

Tout dans ModelCraft fonctionne sur votre ordinateur : modéliser, ouvrir, enregistrer, importer et exporter fonctionnent sans connexion une fois l'application chargée.

Pour ouvrir ModelCraft sans aucune connexion, enregistrez-le pour un usage hors ligne pendant que vous êtes en ligne :

1. Cliquez sur {{ui:Enregistrer pour le hors ligne}} dans la barre d'application en haut.
2. Le bouton compte à mesure qu'il enregistre (« Enregistrement 40 sur 212 »). ModelCraft enregistre ses propres fichiers (dont son lecteur DWG), cette aide et la bibliothèque 3D, ce qui peut prendre un certain temps.
3. Lorsque le bouton affiche {{ui:Prêt hors ligne}}, ModelCraft s'ouvre depuis la même adresse sans connexion, et l'import DWG fonctionne aussi hors ligne.

Cliquez ensuite sur {{ui:Prêt hors ligne}} pour {{ui:Enregistrer à nouveau (obtenir la version la plus récente)}} ou {{ui:Supprimer la copie hors ligne}}. Si le bouton affiche {{ui:Enregistrement impossible}}, certains fichiers n'ont pas été téléchargés : vérifiez la connexion et cliquez pour réessayer. {{ui:Hors ligne indisponible}} signifie que cette fenêtre de navigateur ne peut pas garder de copie (fenêtres privées et certains ordinateurs gérés). Voir [Travailler hors ligne](common:offline).

Le stockage dans le cloud n'est pas encore disponible. Chaque modèle reste à l'endroit où vous l'enregistrez.

:::offline
Vous êtes hors ligne. Vous pouvez continuer à modéliser et à enregistrer. Sauf si la barre d'application affiche {{ui:Prêt hors ligne}}, ne rechargez pas cet onglet tant que vous n'êtes pas de nouveau en ligne.
:::

## Application de bureau

:::desktop
Vous utilisez ModelCraft dans CadCraft Studio, l'application de bureau regroupant les huit applications. Les fichiers s'ouvrent et s'enregistrent où vous le choisissez.
:::

## Points de restauration, Rétablir le fichier enregistré et Répéter

- {{ui:Enregistrer un point de restauration...}} (menu Édition) conserve une copie nommée du modèle entier dans le fichier ouvert. {{ui:Points de restauration...}} les liste avec la date, l'heure et son fuseau horaire ; {{ui:Restaurer}} en remet un en place en une seule étape, de sorte que {{ui:Annuler}} revient à l'endroit où vous étiez. Vous pouvez renommer ou supprimer un point. Un fichier contient jusqu'à 20 points et environ 6 Mo au total ; lorsqu'un nouveau point ne tient pas, on vous le signale et rien n'est supprimé. Les points sont enregistrés avec le fichier (enregistrez-le pour les conserver) et ne font pas partie de l'annulation ni des exports.
- {{ui:Rétablir le fichier enregistré}} remet le modèle tel qu'il était à votre dernier enregistrement ou à votre dernière ouverture. C'est aussi une étape unique, de sorte que {{ui:Annuler}} rétablit vos modifications. Un modèle jamais enregistré n'a rien vers quoi revenir. Cela restaure le modèle ; la vue et les réglages restent tels quels.
- {{ui:Répéter la dernière commande}} (menu Édition, Ctrl+Maj+Y) relance la dernière commande de la barre d'outils ou d'un menu. {{ui:Annuler}}, {{ui:Rétablir}}, {{ui:Tout sélectionner}}, {{ui:Annuler}} et les commandes de restauration ne sont pas répétées.

:::web
ModelCraft fonctionne dans le navigateur sur Mac, Windows et Linux, et dans CadCraft Studio, l'application de bureau regroupant les huit applications en une seule installation, à partir de getcadcraft.com/download.
:::
