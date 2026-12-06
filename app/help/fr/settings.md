---
title: Paramètres de ModelCraft
summary: Choisissez le style de touches que vous connaissez, faites orbiter et faire un panoramique à un pavé tactile sans les boutons de caméra, et activez ou désactivez l'accrochage et les collisions entre solides.
keywords: paramètres, préférences, contrôles, style de touches, jeu de touches, raccourcis, blender, pavé tactile, touchpad, défilement, orbite, pincement, accrochage, snap, collision, chevauchement, intersection, traverser, rechercher des paramètres, trouver un réglage
from: 5e7b5211
---

Ouvrez {{ui:Paramètres}} avec l'engrenage dans la barre d'application ou avec {{key:Mod+,}}. Le premier onglet, {{ui:ModelCraft}}, contient les réglages propres à cette application ; {{ui:Général}} contient ceux que partagent toutes les applications CadCraft (thème, barre d'outils, panneaux). Les réglages de ModelCraft n'existent que dans l'application : vous les modifiez ici, et ce navigateur les mémorise.

## Contrôles : quelles touches et quels boutons de souris

Deux styles de touches. Changez-les ici, avec {{ui:Touches : pousser/tirer}} / {{ui:Touches : modeleur}} en bas à droite de la vue, ou à la fin du menu {{ui:Plus}} de la barre d'outils :

- **Style pousser-tirer** (le départ ; les lettres des modeleurs pousser-tirer comme SketchUp) : une lettre choisit un outil — {{key:L}} ligne, {{key:R}} rectangle, {{key:P}} pousser/tirer, {{key:M}} déplacer, {{key:Q}} rotation, {{key:S}} échelle, {{key:G}} créer un composant. Voir [Raccourcis clavier et actions de la souris](topic:keyboard).
- **Style modeleur** (les touches des modeleurs de maillages comme Blender) : sélectionnez d'abord, puis agissez tout de suite sur la sélection. {{key:G}} la déplace, {{key:R}} la fait tourner et {{key:S}} la met à l'échelle depuis l'emplacement du pointeur — sans premier clic. Pendant le déplacement, {{key:X}}, {{key:Y}} ou {{key:Z}} verrouillent l'axe rouge, vert ou bleu ; un nombre tapé fixe la distance (ou les degrés, ou le facteur), et un clic ou {{key:Enter}} la pose ; {{key:Esc}} ou un clic droit la remet en place. Vous revenez ensuite à {{ui:Sélectionner}}.

Le style de touches est le même choix que le style de menu : le style de touches modeleur est le style de menu {{ui:Modeleur}}, et choisir l'un choisit l'autre. Voir [Menus, touches et souris](topic:menus-keys-and-mouse). La liste complète du modeleur se trouve dans [Raccourcis clavier et actions de la souris](topic:keyboard#modeler-keys). Les info-bulles de la barre d'outils et de la carte de démarrage suivent le style choisi.

## Défilement : molette de souris ou pavé tactile

- **Déduire automatiquement** (le départ) : ModelCraft observe le défilement. Un défilement latéral ou fin, comme celui d'un pavé tactile, fait l'orbite ; les crans complets de molette font un zoom.
- **Molette de souris** : le défilement zoome toujours vers le pointeur.
- **Pavé tactile** : balayez avec deux doigts pour faire l'orbite, maintenez {{key:Shift}} et balayez pour faire un panoramique, pincez pour zoomer. Vous n'avez jamais besoin des boutons {{ui:Orbite}}, {{ui:Panoramique}} ou {{ui:Zoom}}.

Un pincement zoome dans tous les cas. Si « Déduire automatiquement » se trompe pour votre souris ou votre pavé, choisissez celui que vous avez.

:::tip
En style modeleur, vous pouvez aussi faire l'orbite en maintenant {{key:Alt}} et en glissant, et le panoramique avec {{key:Alt+Shift}} et un glissement — pratique sur un portable sans bouton du milieu.
:::

## Accrochage

**Accrocher aux points, arêtes et axes** (activé au départ) attire le pointeur vers les extrémités, les milieux, les arêtes, les guides et les axes rouge, vert et bleu — voir [Inférence](topic:inference). Désactivez-le lorsque vous voulez placer quelque chose librement près d'autres géométries sans qu'il saute. Les faces, le sol et les verrouillages d'axes fonctionnent toujours avec l'accrochage désactivé.

Le bouton {{ui:Accrochage}} en bas à droite de la vue fait la même chose pour le travail de cette session (il est aussi enregistré). En style modeleur, {{key:Shift+Tab}} le bascule.

## Les solides s'arrêtent au contact

**Arrêter les solides au contact** (activé au départ) empêche un mur d'être traversé par un autre mur. Avec {{ui:Déplacer}} (et {{key:G}}, et coller-puis-déplacer avec {{key:Mod+D}}), la sélection glisse jusqu'à l'autre solide et s'arrête à son contact ; avec {{ui:Pousser/tirer}}, une face s'arrête là où elle rencontre un autre solide. Reposer sur quelque chose et glisser le long de celui-ci reste permis — seul le fait de pénétrer à l'intérieur est arrêté. Les choses qui se chevauchent déjà au départ peuvent tout de même être séparées.

Pour traverser délibérément, cliquez sur {{ui:Collision}} en bas à droite (ou désactivez le réglage), effectuez le déplacement, puis cliquez à nouveau dessus.

:::note
Les collisions sont vérifiées pour les déplacements et le pousser/tirer. {{ui:Rotation}} et {{ui:Échelle}} ne les vérifient pas encore, et la géométrie libre qui touche se soude toujours comme avant : gardez les éléments distincts dans des [groupes](topic:groups-components) pour qu'ils restent séparés.
:::

## Plateau d'imprimante 3D

La taille du plateau de votre imprimante : {{ui:Non défini}} (le départ), 180 × 180 × 180, 220 × 220 × 250, 256 × 256 × 256 ou 300 × 300 × 400 mm, ou {{ui:Enter your own}}. Avec {{ui:Enter your own}}, indiquez la largeur, la profondeur et la hauteur du volume de fabrication de votre imprimante en millimètres, chacune de 10 à 5000. [Vérifier pour l'impression 3D](topic:print-3d) indique alors lorsqu'un modèle est plus grand que le plateau ; avec {{ui:Non défini}}, la taille n'est pas vérifiée.

## Orbite et panoramique

**Orbiter autour de ce qui est sous le curseur** (activé au départ) : l'orbite tourne autour de la partie du modèle sous le pointeur, et le panoramique garde ce point sous le pointeur ; au-dessus d'un espace vide, les deux utilisent le centre de la vue. Désactivez-le pour toujours orbiter autour du centre de la vue. **Vitesse d'orbite** et **Vitesse de panoramique** vont de 0,25× à 3× (1× est le départ) et s'appliquent à la souris, au pavé tactile, au tactile et aux touches fléchées. Voir [Orbite, panoramique et zoom](topic:orbit-pan-zoom).

## Curseur

Le réticule et la boîte de visée dans la vue 3D : **Petit**, **Moyen** (le départ), **Grand** ou **Plein écran** (les lignes vont d'un bord à l'autre, pour vérifier ce qui est aligné). Une boîte de visée plus grande capte aussi depuis un peu plus loin. Avec l'outil {{ui:Sélectionner}}, vous voyez les lignes et la boîte ; pendant qu'un outil choisit un objet, la boîte seule ; pendant qu'il prend des points, les lignes seules. Les outils d'orbite, de panoramique et de zoom, un glissement de caméra et le pinceau de sculpture montrent le pointeur ordinaire.

**Décalage du réticule pour les doigts** (désactivé au départ) : sur un écran tactile, un doigt déplace un réticule décalé par rapport à lui, de sorte que le doigt ne couvre pas le point. Appuyez sur **Clic** (maintenez pour glisser) ou tapotez avec un second doigt pour choisir. Un appui prolongé ou {{key:Enter}} termine ce que fait l'outil. Vous pouvez choisir le côté et la distance.

## Indicateur de coin

Ce qui s'affiche dans le coin de la vue 3D : **Cube de vue** (le départ ; en haut à droite — cliquez sur une face, une arête ou un coin pour regarder de là, faites-le glisser pour orbiter, faites glisser son anneau de boussole pour tourner le modèle), **Icône des axes** (un petit repère X, Y, Z en bas à gauche qui tourne avec la vue : X rouge, Y vert, Z bleu) ou **Aucun**. Voir [Le cube de vue](topic:view-cube).

## Rechercher dans les paramètres

Tapez dans la zone **Rechercher dans les paramètres** en haut de {{ui:Paramètres}} (ou appuyez sur {{key:Ctrl+F}} pendant que Paramètres est ouvert) pour trouver un réglage sans savoir dans quel onglet ou quelle section il se trouve. La recherche examine le nom du réglage, son texte d'aide et le nom de la section où il se trouve, dans les deux onglets. Chaque mot que vous tapez restreint la liste ; une section dont le nom correspond affiche tout ce qu'elle contient. Pendant la recherche, la liste des sections s'efface et chaque correspondance est montrée à la suite, avec les parties repliées qui contiennent une correspondance dépliées. Si rien ne correspond, Paramètres affiche « Aucun paramètre ne correspond ». Appuyez sur {{key:Esc}} pour vider la zone (appuyez à nouveau pour fermer Paramètres), ou choisissez un onglet pour revenir à la vue normale.
