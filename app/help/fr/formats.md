---
title: Formats de fichiers en détail
summary: Ce que chaque format ouvert, importé et exporté par ModelCraft conserve, convertit et omet exactement.
keywords: formats, types de fichiers, modelcraft, json, 3dm, nurbs, skp, collada, dae, obj, mtl, gltf, glb, stl, step, stp, ap214, ap242, ply, alembic, abc, cache, fbx, 3mf, ifc, dwg, dxf, unités, axes, y vers le haut, z vers le haut, millimètres, limites
from: e2c4a69a
---

Le modèle de ModelCraft est en mètres, avec Z (bleu) vers le haut. Chaque format ci-dessous est converti vers ce repère ou depuis lui.

## ModelCraft (.modelcraft)

| Quoi | Détails |
|---|---|
| Ouvrir | {{ui:Ouvrir}} ({{key:Mod+O}}) ou déposer sur la vue. Les fichiers se terminant par `.json` sont aussi acceptés |
| Enregistrer | {{ui:Enregistrer}} ({{key:Mod+S}}), sous forme de téléchargement |
| Conserve | Tout : géométrie, faces et leurs couleurs, matériaux et textures importées, lampes, arêtes douces, groupes, composants, noms, guides, scènes, unités, et la dernière caméra et le dernier style |
| Omet | L'historique d'annulation |
| Limite | 200 Mo |

Un fichier enregistré par une version plus récente de ModelCraft que la vôtre est refusé : « Ce modèle a été enregistré par une version plus récente de ModelCraft (version de fichier …). Mettez à jour ModelCraft pour l'ouvrir. » Un fichier qui n'est pas un modèle ModelCraft indique « Ce fichier n'est pas un modèle ModelCraft (il n'est pas en JSON). » ou « Ce n'est pas un fichier ModelCraft que nous savons ouvrir : … ».

## USD (.usd, .usda, .usdc, .usdz)

Ouverture, importation, et {{ui:Enregistrer sous}} ou {{ui:Exporter}} › {{ui:USD (.usda, .usdc, .usdz)…}}. Un fichier USD enregistré par ModelCraft se rouvre sans rien perdre ; les fichiers USD d'autres logiciels s'ouvrent comme maillages, groupes, composants, lampes et caméras. Voir [Enregistrer, ouvrir et exporter en USD](topic:usd).

## Collada (.dae)

Import et export. Le meilleur format pour échanger des modèles avec d'autres modeleurs 3D.

- **Export :** Collada 1.4.1, Z vers le haut, mètres. Une géométrie par définition de groupe ou de composant ; les composants sont écrits une seule fois et placés par référence, de sorte qu'ils restent partagés. Les faces avec trous ou contours concaves sont découpées en triangles. Les couleurs deviennent des matériaux. Les arêtes libres sont écrites comme lignes. Les noms non valides dans le format sont ajustés, et le nom exact est conservé à côté.
- **Import :** les triangles, polygones (avec trous), éventails et bandes de triangles deviennent des faces ; les lignes deviennent des arêtes. Les transformations de nœuds, l'axe vertical du fichier et son unité sont appliqués. Un nœud placé à plusieurs endroits, ou une géométrie utilisée par plusieurs nœuds, arrive comme composant ; les autres nœuds arrivent comme groupes. Les couleurs de matériaux (diffuse) deviennent des couleurs de faces.
- **Non importé :** textures, skins et morphs, caméras, lumières, certains types de transformation (regard et cisaillement), et références à d'autres fichiers. La barre d'état les compte.
- **Perdu à l'export :** quelles arêtes sont douces. **À l'import,** les surfaces triangulées restent en triangles, avec les diagonales adoucies pour que les zones planes se lisent comme une seule surface.

## OBJ (.obj, .mtl)

Import et export.

- **Import :** déposez le `.obj` avec son `.mtl` et ses images de texture (ou importez le `.obj` seul : il arrive sans matériaux, et la barre d'état nomme le `.mtl` qu'il attendait). Lu en mètres, avec Y vers le haut. Chaque objet (`o`, sinon `g`) devient un [maillage](topic:meshes), ses faces sont conservées telles quelles (les quadrilatères restent des quadrilatères). Les coordonnées de texture, les normales et les couleurs par sommet sont conservées. L'image de couleur d'un matériau (`map_Kd`, PNG, JPEG ou WebP) arrive comme texture, avec ses options d'échelle et de décalage ; sinon sa couleur (`Kd`). Les arêtes où les normales du fichier se brisent sont vives ; sans normales, ce sont les groupes de lissage du fichier qui décident. Les autres cartes (relief, normale), points, lignes et courbes sont comptés et omis. OBJ n'a pas d'unité, donc un modèle fait en millimètres ou en pouces arrive à la mauvaise taille : mettez-le à l'échelle après l'import (voir [Tourner et mettre à l'échelle](topic:rotate-scale#fix-an-import-that-came-in-the-wrong-size)).
- **Export :** mètres, Y vers le haut, coordonnées du monde. Un objet par placement de groupe ; les composants sont écrits en entier à chaque placement. Les maillages conservent leurs faces, coordonnées de texture et normales ; les faces reliées par des [arêtes douces](topic:soften) reçoivent une normale par coin. Lorsque le modèle a des couleurs, un `.mtl` est téléchargé à côté du `.obj`. Lorsqu'il a des textures importées, le `.obj`, le `.mtl` et les images sont téléchargés ensemble dans un seul `.zip`.
- **Limite :** 2 millions de sommets ou de faces ; 64 Mo de texte.

## glTF (.glb, .gltf)

Import et export, glTF 2.0.

- **Import :** un `.glb`, ou un `.gltf` accompagné de ses fichiers `.bin` et de textures : déposez-les tous ensemble sur la vue (ou choisissez le `.glb`). Un `.gltf` seul indique le fichier qui lui manque : « Ce fichier .gltf a besoin de "…" : ouvrez la version .glb, ou déposez le .gltf avec ses fichiers. »
  - **Les maillages** arrivent comme [maillages](topic:meshes), un par maillage du fichier, avec les normales, coordonnées de texture et couleurs par sommet conservées. Les arêtes où les normales du fichier se brisent sont vives ; les autres sont douces. Un maillage utilisé à plusieurs endroits reste partagé.
  - **Les nœuds** deviennent des groupes, nommés comme dans le fichier. Les maillages instanciés (EXT_mesh_gpu_instancing) arrivent comme un seul maillage placé plusieurs fois.
  - **Matériaux :** une texture de couleur de base (PNG, JPEG ou WebP) arrive comme texture, placée selon les coordonnées de texture du fichier (avec une éventuelle transformation de texture), et elle est conservée à l'enregistrement ; sinon, la couleur de base. Le métal, la rugosité, les cartes de normales, le verre, le vernis, le velours et les autres extensions de matériau sont lus mais pas encore conservés : la barre d'état le signale.
  - **Lumières** (KHR_lights_punctual) : les lumières ponctuelles et projecteurs deviennent des [lampes](topic:lights). Les lumières directionnelles sont comptées : le soleil éclaire le modèle.
  - **Caméras** deviennent des [scènes](topic:scenes).
  - **Personnages animés** arrivent dans la pose de repos du fichier ; leurs os, animations et morph targets sont comptés et pas encore conservés.
  - **Fichiers compressés** (Draco, meshopt) et données quantifiées sont lus. Les décodeurs ne se chargent que pour un fichier qui en a besoin.
  - Les points et les lignes sont comptés et omis (un maillage contient des faces). Les textures KTX2 sont omises ; les faces gardent leur couleur.
- **Export** (`.glb`) : glTF 2.0 binaire, mètres, Y vers le haut. Un maillage par définition, de sorte que les composants restent partagés. Les maillages conservent leurs normales, coordonnées de texture et couleurs par sommet ; les faces reliées par des [arêtes douces](topic:soften) portent des normales lissées. Les couleurs et les matériaux deviennent des matériaux (un matériau sous forme de sa couleur) ; les textures importées sont écrites comme textures. Les lampes allumées deviennent des lumières ponctuelles et projecteurs (les lampes surfaciques n'ont pas d'équivalent glTF et sont omises) ; les scènes deviennent des caméras. Les arêtes libres sont omises.
- **Limite :** fichiers jusqu'à 300 Mo ; environ 130 millions de nombres de géométrie.

## STL (.stl)

Import et export.

- **Import :** binaire ou ASCII. Le STL n'a pas d'unité : il est lu en **millimètres**, comme les imprimantes et l'export propre à ModelCraft l'écrivent. Les coins situés au même point sont reliés, de sorte qu'une pièce fermée arrive comme un [maillage](topic:meshes) fermé. Les couleurs du fichier (conventions VisCAM / SolidView et Materialize) peignent les faces.
- **Export,** pour l'impression 3D : STL binaire, **millimètres**, Z vers le haut. Triangles uniquement : les groupes et les arêtes libres sont omis. Les faces peintes portent leur couleur selon la convention VisCAM / SolidView, que les autres logiciels ignorent s'ils ne la lisent pas. Exportez des solides fermés pour une impression propre.

## STEP (.step, .stp)

Import seul. Le STEP est ce qu'envoient les modeleurs de pièces et les fournisseurs : fichiers AP203, AP214 et AP242.

- **Import :** ModelCraft lit le fichier lui-même, dans la page, et transforme chaque solide en un [maillage](topic:meshes) fermé de triangles : les faces planes restent planes, les faces courbes (cylindres, cônes, sphères, tores, surfaces B-spline) deviennent beaucoup de petites faces planes, avec des arêtes douces à l'intérieur d'une même face courbe et des arêtes vives entre deux faces. Les fichiers STEP indiquent leur unité ; le modèle arrive à sa vraie taille. Un assemblage arrive avec chaque pièce à l'endroit où le fichier la place, chaque pièce étant son propre maillage dans un groupe nommé d'après le fichier. Les couleurs, les noms de pièces de l'arbre d'assemblage et les tolérances (PMI) ne sont pas lus.
- **Messages :** ce qui a été ignoré ou dessiné plus grossièrement est ajouté à la ligne d'état (« Remarques : … ») ; un fichier sans solide, un fichier endommagé ou un fichier au-delà des limites l'indique et n'ajoute rien.
- **Limite :** fichiers jusqu'à 300 Mo ; 400 000 faces et 8 millions de triangles.

## SolidCraft (.sc, .solidcraft)

Import seul. Un fichier de conception SolidCraft enregistre les solides finis de la conception à côté de sa liste d'opérations.

- **Import :** ModelCraft lit les solides enregistrés et fait de chaque corps son propre [maillage](topic:meshes), dans un groupe nommé d'après la conception, nommé et coloré comme dans la conception, placé comme la conception le place, en **millimètres**. Les faces planes restent planes, les faces courbes deviennent beaucoup de petites faces planes (à une faible distance de la face exacte), et un corps qui est fermé dans le fichier arrive fermé, de sorte qu'il passe {{ui:Vérifier pour l'impression 3D…}}. Une seule étape d'annulation.
- **Ce qui reste dans le fichier :** les dimensions et l'historique de conception n'arrivent pas, seules les formes arrivent. Pour modifier une dimension, ouvrez le fichier dans PartCraft.
- **Messages :** la ligne d'état indique combien de corps sont arrivés et combien sont fermés, et nomme ce qui a été laissé de côté : corps masqués, corps qui n'ont pas pu être lus, couleurs de faces (une couleur par corps arrive). Un fichier sans solides enregistrés, comme la forme texte `.solidcraft` simple, l'indique et n'ajoute rien.

## .3dm

Import seul. Les fichiers `.3dm` contiennent des modèles NURBS : polysurfaces, surfaces, maillages, courbes et blocs.

- **Import :** ModelCraft lit le fichier lui-même, dans la page. Les maillages arrivent tels quels ; chaque face d'une polysurface ou d'une extrusion vient du maillage de rendu enregistré dans le fichier, sinon ModelCraft la tessellise (plans, surfaces NURBS, surfaces de révolution, courbes extrudées, extrusions ; rognées par leurs arêtes, polysurfaces fermées comme maillages fermés). Les courbes deviennent des arêtes, les blocs deviennent des composants (blocs dans des blocs conservés), les calques deviennent des étiquettes (masquées lorsqu'elles sont désactivées), et la couleur de l'objet (la sienne, celle de son calque ou celle de son matériau) peint ses faces. Le fichier indique son unité ; le modèle arrive à sa vraie taille. Pas à pas : [Importer un modèle .3dm](topic:import-3dm-files).
- **Messages :** la ligne d'état indique combien de faces viennent de maillages enregistrés et combien ont été tessellisées, et nomme ce qui a été omis : points, nuages de points, texte, cotes, hachures, lumières, objets SubD, faces sur des types de surfaces pas encore lus, blocs liés.
- **Limite :** fichiers jusqu'à 300 Mo.

## PLY (.ply)

Import et export, pour les maillages avec couleurs (scans, impression 3D en couleur, autres modeleurs).

- **Import :** ASCII et binaire. Les faces deviennent un [maillage](topic:meshes) avec leurs normales, coordonnées de texture et couleurs par sommet conservées ; chaque face est peinte de la plus proche des 4 096 couleurs, pour que vous voyiez les couleurs tout de suite. Le PLY n'a pas de convention d'unité ni d'axe : les coordonnées arrivent telles quelles (mètres, Z vers le haut). Un PLY qui ne contient que des points est un nuage de points : ouvrez-le dans BimCraft ou CivilCraft.
- **Export :** PLY binaire avec positions, normales et couleurs (et coordonnées de texture lorsque le modèle en a), en mètres, Z vers le haut.

## FBX (.fbx)

Import et export. Les fichiers FBX 7 (à partir de 2011), binaires ou ASCII, sont lus par le lecteur propre à ModelCraft ; l'export écrit du FBX 7.4 binaire.

- Les maillages arrivent comme [maillages](topic:meshes) avec leurs normales, coordonnées de texture (chaque jeu UV) et couleurs par sommet ; un maillage utilisé par plusieurs objets reste partagé. Les objets deviennent des groupes avec leurs transformations (pivots, décalages et pré-rotations inclus).
- Matériaux : la texture diffuse, intégrée au fichier ou image déposée avec le `.fbx`, arrive comme texture (les images TGA sont conservées en PNG) ; sinon, la couleur diffuse. Les autres réglages de matériau attendent le nouveau modèle de matériau.
- L'axe vertical et l'unité du fichier sont appliqués : tout arrive en Z vers le haut, en mètres.
- Les lumières ponctuelles et projecteurs deviennent des [lampes](topic:lights) (une intensité FBX de 100 correspond à la lampe par défaut de ModelCraft, 800 lumens : les intensités FBX n'ont pas d'unité). Les caméras deviennent des [scènes](topic:scenes).
- Les personnages animés arrivent au repos ; les os et les animations sont comptés et pas encore conservés. Les lumières directionnelles et surfaciques, ainsi que les géométries autres que des maillages (NURBS, courbes), sont comptées et omises.
- Les fichiers FBX 6 et plus anciens sont refusés : enregistrez-les de nouveau en FBX 2011 ou plus récent.
- **Export :** {{ui:Exporter}} › {{ui:FBX avec couleurs (.fbx)}} écrit un seul fichier FBX 7.4 binaire avec les maillages, leurs normales et coordonnées de texture, un matériau par peinture avec sa couleur de base, les noms des groupes et des composants comme objets nommés, et l'imbrication du modèle sous forme d'arbre du fichier. Un composant placé plusieurs fois reste un seul maillage partagé. Le fichier est dans l'unité propre du modèle (l'unité est écrite dans le fichier, de sorte qu'un logiciel qui la convertit obtient la vraie taille) et Y vers le haut ; le fichier l'indique dans ses réglages. Les placements masqués et les faces masquées sont omis. Les images (textures) ne sont pas écrites : une face peinte avec une image porte la couleur moyenne de l'image ; exportez en glTF pour conserver les images. La couleur de base est écrite en valeurs linéaires, comme ModelCraft les relit ; si un autre logiciel affiche une couleur un peu différemment, vérifiez une couleur là-bas la première fois.

## Alembic (.abc)

Import seul : caches de géométrie issus de logiciels d'animation et d'effets.

- Les maillages (polygones et maillages de subdivision) arrivent comme [maillages](topic:meshes), avec leurs coordonnées de texture et normales ; les transformations deviennent des groupes. L'Alembic est Y vers le haut et est tourné en Z vers le haut ; mètres.
- Un cache avec de nombreux échantillons (une animation) arrive à son premier échantillon ; la barre d'état indique combien il en a.
- Les points, courbes, surfaces NURBS, caméras et lumières sont comptés et omis. Les fichiers au vieux format HDF5 sont refusés : enregistrez-les de nouveau en fichier Alembic Ogawa.

{{ui:Vérifier pour l'impression 3D (STL ou 3MF)…}} vérifie d'abord la forme et écrit la sélection, ou tout ce qui est affiché. Voir [Préparer un modèle pour l'impression 3D](topic:print-3d).

## 3MF (.3mf)

Export seul, depuis {{ui:Vérifier pour l'impression 3D (STL ou 3MF)…}}. 3MF de base : un maillage en **millimètres**, Z vers le haut, avec ses couleurs sous forme de matériaux. La plupart des logiciels de découpage le lisent, et contrairement au STL il indique son unité. Les éléments masqués sont omis. Voir [Préparer un modèle pour l'impression 3D](topic:print-3d).

## Export DWG et DXF (.dwg, .dxf)

Pour les logiciels de CAO. Le modèle est écrit dans sa propre unité : pouces pour les modèles en pieds et pouces, sinon millimètres, centimètres ou mètres (la barre d'état l'indique).

- **Faces :** elles deviennent des faces 3D (triangles). Les lignes à l'intérieur d'une face et les arêtes douces sont écrites invisibles, de sorte que les faces ressemblent à celles de ModelCraft.
- **Arêtes libres :** elles deviennent des lignes.
- **Groupes et composants :** ils deviennent des blocs : un composant est écrit une seule fois et placé autant de fois qu'il est utilisé, copies tournées et symétriques comprises. Un groupe qui a été étiré après avoir été tourné (de sorte qu'il est incliné) est écrit en place à la place.
- **Couleurs :** le DWG conserve exactement la couleur de chaque face ; le DXF utilise la plus proche des 255 couleurs standard de CAO.
- **Versions :** le DWG est écrit en AutoCAD 2004 (AC1018), que les logiciels de CAO à partir de 2004 ouvrent. Le DXF est en R12 (AC1009), la version que tous les logiciels de CAO lisent ; le R12 n'a pas de champ d'unité, donc indiquez au logiciel de CAO quelle unité utiliser.
- **Non écrits :** guides, cotes, scènes et caméra.

## IFC (.ifc)

Export seul, pour BimCraft et les autres logiciels BIM. IFC4 avec un projet, un site, un bâtiment et ses niveaux. Chaque groupe ou composant de premier niveau devient un proxy d'élément de bâtiment avec son nom ; les fermés sont écrits comme formes solides (brep facettés), les ouverts comme modèles de surface ; les trous dans les faces sont conservés. La géométrie libre de premier niveau devient un élément appelé « Géométrie libre ». Pas de types, de propriétés ni de matériaux.

**Niveaux :** {{ui:Exporter}} › {{ui:Niveaux IFC…}} les liste, chacun avec un nom et une cote ({{ui:Ajouter un étage}}, ou {{ui:Deviner depuis le modèle}}, qui crée un niveau pour chaque hauteur sur laquelle se posent vos groupes de premier niveau). À l'export, chaque groupe ou composant est placé sur le niveau au niveau de son point le plus bas ou en dessous, et garde sa place. Sans niveaux, tout va sur un seul niveau, « Niveau 1», à 0. Les niveaux sont enregistrés dans le fichier ModelCraft.

## DWG (.dwg) et DXF (.dxf)

Import sous forme de lignes au sol (hachures et faces 3D comme faces) ; export comme décrit ci-dessus. Voir [Modéliser sur un plan de site](topic:site-plan).

- **Lecture :** lignes, polylignes (avec arcs), polylignes 3D, cercles, arcs, et références de blocs y compris les réseaux, depuis l'espace objet. Les objets invisibles (comme les états masqués d'un bloc dynamique) sont omis. Les courbes deviennent 48 morceaux droits par tour complet.
- **Lecture depuis 0.4 :** splines et ellipses (comme arêtes), texte, texte multiligne et valeurs d'attributs (comme arêtes en écriture monotrait), hachures (faces avec trous), faces 3D et remplissages de solides (faces), et cotes (dessinées à partir des blocs de cotes du dessin).
- **Lecture depuis 0.7 :** solides 3D, régions et corps (leurs données ACIS, DWG et DXF de toutes versions), chacun dans son propre groupe, les fermés comme solides. Les faces sur des surfaces autres que plans, cylindres, cônes, sphères, tores et surfaces spline simples sont omises et listées.
- **Non lus :** points, tableaux, multirepères, images, et tout ce qui est dans l'espace papier.
- **Unités :** prises du dessin lorsqu'il les indique. Sinon, ModelCraft demande.
- **DXF** doit être en ASCII. Le DXF binaire est refusé.
- **Fichiers DWG** de AutoCAD R13 jusqu'au format actuel (AutoCAD 2018 et plus récent ; AC1012 à AC1032) sont lus par le lecteur DWG propre à ModelCraft, dans la page ; il fait partie de ModelCraft, il fonctionne donc hors ligne chaque fois que ModelCraft fonctionne. Les anciennes versions (R12 et antérieures) et les fichiers très endommagés ne peuvent pas être lus ; enregistrez-les en DXF.
- **Limites :** les coordonnées à plus de 10 000 km de l'origine, ou plus de 2 millions de morceaux de ligne, sont refusées.

## Fichiers SKP

{{ui:Importer}} (ou déposer le fichier sur la vue) lit les fichiers SketchUp avec le lecteur propre à ModelCraft, dans la page : rien n'est envoyé, et cela fonctionne hors ligne chaque fois que ModelCraft fonctionne. Testé avec des fichiers de SketchUp 3, 6, 7, 2014, 2017, 2018, 2020, 2025 et 2026 ; les autres versions devraient aussi s'ouvrir, mais n'ont pas encore été essayées. Le modèle arrive sous forme d'un seul groupe nommé d'après le fichier. Un {{key:Mod+Z}} le retire de nouveau. Pas à pas : [Importer un modèle SKP](topic:import-sketchup-files).

- **Conservé :** faces avec leurs trous, groupes (comme groupes) et composants (comme composants, partagés), leurs noms et placements, couleurs, étiquettes sur les groupes et composants, arêtes qui ne font partie d'aucune face, et arêtes douces et lissées, de sorte que les surfaces courbes restent lisses.
- **Couleurs :** le matériau propre d'une face donne sa couleur. Un matériau peint sur un groupe ou un composant devient la peinture de ce placement, de sorte que les faces intérieures sans couleur propre la prennent, comme dans SketchUp ; un composant peint en deux couleurs reste un seul composant.
- **Étiquettes** sur les groupes et composants deviennent des étiquettes ModelCraft, affichées ou masquées comme elles l'étaient. Les étiquettes sur les faces et arêtes libres ne sont pas conservées (ModelCraft n'étiquette que les groupes et composants) ; la barre d'état les compte.
- **Les éléments masqués arrivent masqués** (faces, arêtes, groupes, composants, et faces et arêtes sur une étiquette masquée), de sorte que vous voyez ce que SketchUp montrait ; {{ui:Tout afficher}} les rend visibles.
- **Textures :** une face peinte avec un matériau texturé garde sa texture, placée comme dans le fichier, et le fichier ModelCraft conserve l'image. Une texture sur un groupe ou un composant entier, une texture absente du fichier, ou une image que les navigateurs ne peuvent pas afficher (comme un fichier Photoshop) ne conserve que la couleur du matériau.
- **Omis, et compté dans la barre d'état :** les images placées dans le modèle. Le texte, les cotes, les guides, les plans de coupe, les scènes et les styles ne sont pas lus.
- **Unités :** les fichiers SketchUp sont en pouces à l'intérieur ; ModelCraft les convertit, de sorte que les tailles sont correctes dans toute unité.
- **Enregistrer un `.skp`** n'est pas disponible. Pour rapporter un modèle vers SketchUp, exportez en Collada (`.dae`).

## Non pris en charge

ModelCraft ne peut pas ouvrir les fichiers 3DS ou IFC, ni enregistrer les fichiers 3DS, STEP, `.3dm` ou SketchUp (`.skp`).
