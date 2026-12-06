---
title: Pas encore disponible
summary: Ce que cette version de ModelCraft ne fait pas encore, et ce qu'il faut faire aujourd'hui à la place.
keywords: manquant, pas encore, limitations, feuille de route, matériaux, textures, texte, calques, ajuster, découper, nuage, bureau
from: 632c654a
---

ModelCraft est une version précoce. Cette page liste ce qu'il ne fait pas encore, pour que vous ne le cherchiez pas, et la solution la plus proche aujourd'hui.

## Outils de dessin

| Pas encore | À la place, aujourd'hui |
|---|---|
| Dessin à main levée | Cliquez les points avec {{ui:Courbe}} |
| Modifier le nombre de segments d'un arc ou d'un cercle après l'avoir dessiné | Effacez-le et redessinez-le après avoir tapé `24s` |
| Choisir une police pour le [texte 3D](topic:text3d), ou modifier ses mots après l'avoir placé | Supprimez-le et ajoutez à nouveau le texte |
| Modifier un angle en tapant dans une cote angulaire, ou la taille d'un cylindre depuis la cote de son cercle | Faites tourner les arêtes avec {{ui:Rotation}} ; mettez le cylindre à l'échelle avec {{ui:Échelle}} |
| Cotes dans les fichiers de modèle exportés | Les cotes apparaissent dans les images, impressions et PDF de la vue ; les fichiers de modèle ne contiennent que la géométrie |
| Ajuster, Diviser et Coque extérieure | [Union, Soustraction et Intersection](topic:solids) sur des groupes fermés, ou [intersecter des faces](topic:intersect) puis effacer ce dont vous n'avez pas besoin |
| Choisir l'axe de rotation avec les touches fléchées | Cliquez le centre de {{ui:Rotation}} sur une face orientée dans le sens voulu pour l'axe |
| Verrouillages sur plus d'une référence à la fois | Verrouillez une direction avec une touche fléchée, puis accrochez-vous à un point |
| Redimensionner le long d'une pente, ou depuis une extrémité de cote qui n'est pas sur un coin | Placez la cote sur deux coins, le long d'une arête, ou le long du rouge, du vert ou du bleu |

## Animation

| Pas encore | À la place, aujourd'hui |
|---|---|
| Animer des faces, des arêtes, l'heure du soleil, le style ou ce qui est masqué | Faites de la pièce mobile un groupe ou un composant ; faites un rendu vidéo séparé pour une autre heure de la journée |
| Une caméra qui suit un tracé dessiné ou regarde un objet en mouvement | Placez davantage de clés de caméra le long du parcours ([Animer](topic:animate)) |
| Son dans les vidéos, et vidéos de haute qualité (tracé de chemin) sans WebGPU | Ajoutez le son dans un éditeur vidéo ; sans WebGPU, rendez la vidéo avec le moteur rapide ([Rendre la vidéo](topic:animation#render-the-video)) |
| Lampes animées (luminosité, diffusion, couleur) dans une vidéo rendue, un angle d'objectif animé sans clés de caméra dans une vidéo, animation de matériaux ou de réglages de rendu | Les lampes s'animent dans la vue ; pour une vidéo, ajoutez aussi des clés à la caméra pour un zoom ; rendez des vidéos séparées pour différents réglages de lampes ([Animer n'importe quelle propriété](topic:animate)) |
| Mise en miroir des poids ou des os d'un côté à l'autre, enveloppes d'os visibles, affichage des poids en ombrage point par point (ils s'affichent par face), voir le maillage posé pendant la peinture des poids | Peignez les deux côtés, ou faites une moitié et utilisez un modificateur Symétrie avant d'ajouter l'armature ; basculez entre Peindre les poids et Pose pour vérifier |
| Os lus depuis des fichiers glTF, FBX ou USD comme armature, et armatures écrites dans ces fichiers | Les modèles animés arrivent au repos avec les poids du fichier ; ajoutez les os dans l'ordre des articulations du fichier, puis {{ui:Utiliser les poids du fichier}} ([Animer](topic:animate)) |
| Déplacer une cible IK ou un pôle en la faisant glisser dans la vue, choisir l'espace d'une contrainte (local ou monde), étirer des chaînes IK, IK le long d'une courbe | Tapez le point de la cible, ou visez un objet et déplacez celui-ci ; gardez les chaînes à leurs longueurs |
| Tissus, fluides, corps mous, articulations et charnières entre corps rigides, collision avec la forme exacte d'un objet (seulement des boîtes et des sphères autour), simulation en direct pendant la lecture, une vitesse ou une rotation de départ (les corps démarrent au repos) | Précalculez les corps rigides et lisez les clés ; construisez une charnière avec des clés ; découpez une forme irrégulière en boîtes (groupes) |
| Exporter l'animation vers glTF ou d'autres fichiers de modèle | Faites un rendu vidéo ; le fichier `.modelcraft`, et un [fichier USD](topic:usd) enregistré par ModelCraft, la conservent pour ModelCraft |
| Saisir un commentaire ou un titre sur un problème en VR, notes vocales, déplacer à la main un plan de coupe en VR | Placez le problème en VR, puis ajoutez ses mots dans un logiciel BCF ; réglez un plan de coupe dans la vue avant d'entrer : voir [Examiner le modèle avec un casque VR](topic:vr-review) |
| Voir des personnes au bureau en VR (seules les personnes en VR s'affichent), enregistrer une promenade en VR | Demandez-leur de se joindre en VR, ou faites une [animation](topic:animation) de la promenade |

## Maillages

| Pas encore | À la place, aujourd'hui |
|---|---|
| Sculpture par niveaux (multirésolution), et {{ui:Détail}} qui retire les triangles devenus minuscules | [Sculpter](topic:sculpt) un maillage subdivisé ; {{ui:Remailler}} pour l'uniformiser à nouveau |
| Un remaillage en faces à quatre côtés qui suivent la forme | {{ui:Remailler}} (triangles réguliers), puis reconstruisez-le avec la [Retopologie](topic:mesh-edit#retopology) |
| Poids peints sur les sommets pour les modificateurs (Déplacer, Lisser et Enveloppe ajustée travaillent sur tout le maillage) | Appliquez le modificateur, puis sculptez ou modifiez les parties qui en ont besoin |
| Copier et coller des sommets, arêtes ou faces, une coupe au couteau qui se termine à l'intérieur d'une face, des arêtes filaires sans face | Dupliquez le maillage dans Modèle ; coupez au couteau d'arête à arête ; [Extruder](topic:mesh-edit#change-the-shape) les arêtes ouvertes en faces |

## Organisation et affichage

| Pas encore | À la place, aujourd'hui |
|---|---|
| Calques des plans de site DWG et DXF comme étiquettes | Le plan de site arrive en un seul groupe : décomposez-le et groupez les parties que vous voulez étiqueter |
| Plusieurs coupes à la fois, une boîte de coupe, ou le contour d'une coupe exporté comme dessin | Un [plan de coupe](topic:sections) à la fois ; exportez la vue en image |
| Affichage des arêtes douces en pointillés, ou adoucissement pendant le glissement d'un curseur | [Adoucir par angle](topic:soften) dans Infos sur l'entité, puis annulez pour essayer un autre angle |
| Une bibliothèque en ligne de modèles à rechercher, ou des composants avec des options à choisir (couleur, style) | La [bibliothèque de démarrage](topic:starter) ; importez des modèles Collada, OBJ ou glTF ; [étirez](topic:stretch) une copie à la taille voulue |
| Placer des plantes depuis la bibliothèque de plantes | [Disperser](topic:live-view#scatter-plants-rocks-and-people) des plantes dans la vue en direct, ou placez un arbre de la bibliothèque de démarrage |
| Copies indépendantes d'un groupe | Faites-en un composant, puis {{ui:Rendre unique}} (voir [Dépannage](topic:troubleshooting#editing-one-group-changed-another)) |

## Rendu

| Pas encore | À la place, aujourd'hui |
|---|---|
| Rendu dans la vue (l'espace de travail {{ui:Rendu}}), la file de rendu, et les options de caméra, d'image de ciel, de brouillard et de mélange de lumières sans WebGPU | {{ui:Calculer un rendu…}} en {{ui:Haute qualité (tracé de chemin)}} utilise là le tracé de chemin WebGL, sans ces options ([Calculer un rendu](topic:render#high-quality)) |
| Un autre logiciel dessinant l'image de rendu sans module de moteur de rendu (CadCraft n'exécute jamais un programme sous licence GNU GPL) ; caméras panoramiques ou stéréo et image de ciel via un autre logiciel ; le module d'extension Unreal Engine (les fichiers sont écrits, le module qui les ouvre n'est pas publié) | Nos propres moteurs Rapide et Tracé de chemin ; le moteur d'un module complémentaire ([dessiner l'image avec un autre logiciel](topic:render-other-program)) ; un dossier USD, glTF ou Unreal depuis la liste des moteurs pour l'emporter vers n'importe quel logiciel |
| Plantes et rochers dispersés dans {{ui:Calculer un rendu…}} | Ils s'affichent dans la [vue en direct](topic:live-view), ses panoramas, sa visionneuse et sa vidéo |

## Matériaux et couleurs

| Pas encore | À la place, aujourd'hui |
|---|---|
| Entrées autres que la couleur de base, la rugosité, le métal, l'opacité, la normale et l'émission variant sur une surface dans les images de haute qualité (elles utilisent leur moyenne) | [Créez des matériaux avec des nœuds](topic:shading) : reliez-les quand même, la vue les montre variables |
| Déplacement sur des faces pousser/tirer | Convertissez l'objet en maillage pour le déplacement |
| Partager vos propres matériaux vers la Bibliothèque depuis l'application, et cartes empaquetées (ARM/ORM) ou EXR dans un jeu de textures importé | Conservez-les dans le fichier ; importez les cartes séparées en PNG ou JPEG |
| Matériaux du fichier dans les sessions Live TeamWork (ils restent sur l'ordinateur qui les a créés) | Enregistrez le fichier et partagez-le |
| Décalques qui se courbent sur les surfaces courbes, décalques dans Annuler, ou peindre les textures de plusieurs faces à la fois au-delà d'une jointure | Placez de plus petits décalques sur chaque pièce ; peignez chaque côté d'une jointure séparément |
| Cuisson sur des faces pousser/tirer, cuisson de plusieurs objets dans une seule image, une cage que vous façonnez à la main, ou un éclairage cuit à partir des lampes | Convertissez en maillage et déployez-le ; cuisez chaque objet ; augmentez la distance de recherche ; faites un rendu d'image pour la lumière des lampes |
| Peindre la rugosité, le métal ou la hauteur, peindre avec des images (tampons) et peindre une texture plus grande que 512 × 512 | Peignez ici la couleur de base ; faites les autres cartes dans un éditeur d'images et importez-les comme jeu de textures |
| Textures dans les exports Collada, STL, PLY, 3MF, IFC, DWG et DXF, et graphes de nœuds des matériaux propres au fichier dans les modèles exportés | Ces formats reçoivent la couleur de chaque matériau ; glTF et OBJ conservent les textures importées ; exportez un matériau seul en [MaterialX](topic:shading#materialx) ; [USD](topic:usd) conserve tout le modèle pour ModelCraft |
| Textures dans les fichiers Collada | Elles sont comptées et omises à l'import ; les textures des fichiers `.skp` et `.glb` arrivent |

## Fichiers

| Pas encore | À la place, aujourd'hui |
|---|---|
| Enregistrer des fichiers SketchUp, et leur texte et leurs cotes | [Importer](topic:import-sketchup-files) conserve faces, couleurs et textures ; exportez en Collada (`.dae`) pour revenir vers SketchUp |
| Cotes et guides dans les exports DWG et DXF | Ajoutez-les dans le logiciel de CAO après l'export |
| Points, tableaux et multirepères depuis DWG et DXF | Ils sont comptés et omis ; le texte arrive en écriture monotrait, et non dans la police du dessin |
| Surfaces, maillages, tableaux et multirepères depuis DWG et DXF ; faces de solides 3D sur des surfaces balayées, lissées ou autres surfaces libres | Ils sont comptés et omis aussi (les solides 3D eux-mêmes arrivent). Exportez ces pièces depuis le logiciel de CAO en OBJ ou Collada et importez cela |
| Types, propriétés ou matériaux IFC | L'export IFC a des [niveaux](topic:formats#ifc-ifc) et des éléments génériques ; ajoutez le reste dans un logiciel BIM |
| Envoyer directement un modèle à BimCraft | Exportez {{ui:IFC pour BimCraft (.ifc)}} et ouvrez-le dans BimCraft |
| Lignes dans glTF et STL | Utilisez OBJ ou Collada pour les tracés linéaires |
| Matériaux glTF et FBX au-delà de la couleur de base (métal, rugosité, cartes de normales, verre, vernis, velours…) | Ils sont lus et listés ; ModelCraft conserve la couleur de base ou la texture. Recréez l'apparence dans l'[espace de travail Ombrage](topic:shading) |
| Os, animations et cibles de morphing glTF | Les modèles animés arrivent au repos ; animez dans la [chronologie](topic:animation) |
| Couleurs et noms des pièces d'un assemblage STEP | Les pièces arrivent en maillages à leur vraie taille ; [peignez](topic:paint) et nommez-les après l'import |
| Objets SubD, texte, cotes et lumières des fichiers `.3dm` | Voir [ce qui est omis](topic:import-3dm-files#what-is-left-out-and-said) ; transformez les SubD en maillages dans le logiciel qui a créé le fichier |
| Textures KTX2 et variantes de matériau dans glTF | Exportez avec des textures PNG ou JPEG ; la variante par défaut est utilisée |
| Écriture de l'instanciation glTF (EXT_mesh_gpu_instancing) | Les composants sont écrits une fois et placés plusieurs fois, ce que tous les visualiseurs lisent |
| Animation Alembic (chaque échantillon d'un cache), points et courbes Alembic, écriture Alembic | Le premier échantillon arrive ; animez dans la [chronologie](topic:animation) ; écrivez en glTF, USD ou OBJ |
| Cartes de relief et de normale dans les matériaux OBJ | Seule l'image de couleur (`map_Kd`) arrive |
| Animation et os FBX, textures FBX à l'export, fichiers FBX 6 | Les modèles animés arrivent au repos ; le FBX exporté porte des couleurs, non des images : exportez en glTF pour conserver les textures ; enregistrez les anciens fichiers en FBX 2011 ou plus récent |
| Skins, morphs, caméras, lumières, transformations de regard et de cisaillement Collada, références externes | Omis à l'import et comptés dans le message |
| Fichiers de sauvegarde | {{ui:Enregistrer sous}} ({{key:Mod+Shift+S}}) enregistre une autre copie. Après un plantage, ModelCraft vous propose votre travail non enregistré (« Récupérer votre travail ? ») |
| Enregistrement dans le cloud et synchronisation entre ordinateurs | Pas encore disponible. Enregistrez les fichiers sur votre ordinateur, et copiez-les où vous en avez besoin |

## Impression 3D

| Pas encore | À la place, aujourd'hui |
|---|---|
| Vrais supports de découpage (interfaces, radeau, motif exact des supports) | L'[aperçu des supports](topic:print-tools#supports-preview) indique où et combien ; l'aperçu de votre logiciel de découpage montre les vrais |
| Démêler une pièce qui se traverse elle-même, ou des arêtes où trois faces ou plus se rencontrent | [Réparer](topic:print-tools#repair) les liste avec leur emplacement ; utilisez [Intersecter les faces](topic:intersect) et effacez ce qui est à l'intérieur |
| Motifs de remplissage et un treillis à l'intérieur d'un creux | [Creuser](topic:print-tools#hollow) laisse la pièce vide ; votre logiciel de découpage ajoute le remplissage à une pièce pleine |
| Détails trop fins pour votre buse (autres que les parois) | [Épaisseur des parois](topic:print-tools#wall-thickness) trouve les parois minces ; l'aperçu des couches de votre logiciel montre le reste |

## Performances

L'annulation garde une copie du modèle pour chaque étape (un [maillage](topic:meshes) ne garde que ce qui a changé), de sorte que de très gros imports de géométrie pousser/tirer ralentissent chaque modification. Gardez les imports légers, et enregistrez puis rouvrez pour vider l'historique.

## Applications et plateformes

- **Bureau :** ModelCraft fonctionne dans le navigateur sur Mac, Windows et Linux, et dans CadCraft Studio, l'application de bureau regroupant les huit applications en une seule installation. Sur Android, CadCraft Studio s'installe depuis son APK sur getcadcraft.com/download. Il n'existe pas encore de version iPad ou iPhone.
- **Tactile :** voir [Orbite, panoramique et zoom](topic:orbit-pan-zoom) pour les gestes au doigt. La pression d'un stylet règle le pinceau dans [Sculpter](topic:sculpt) ; ailleurs, la pression et l'inclinaison du stylet ne sont pas utilisées.
- **Feuilles :** ModelCraft [imprime une vue par page](topic:export-model#print-the-view-or-save-it-as-a-pdf) ; il n'existe pas de mises en page de feuilles avec plusieurs vues ou un cartouche. Exportez en DWG/DXF compatible CadCraft pour des dessins à l'échelle.
