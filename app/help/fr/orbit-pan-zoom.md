---
title: Orbite, panoramique et zoom
summary: Déplacer la caméra autour du modèle avec une souris, un pavé tactile, un écran tactile ou le clavier, et passer aux vues standard.
keywords: orbite, panoramique, zoom, appui prolongé, trois doigts, deux doigts, tapotement, naviguer, caméra, vue, faire pivoter la vue, pavé tactile, tactile, pincement, bouton du milieu, zoom étendue, perspective, parallèle, vue de dessus, iso
from: 076bb1ec
---

Vous pouvez déplacer la caméra à tout moment, même au milieu du tracé d'une ligne ou du poussage d'une face : l'outil attend là où il était.

## Avec une souris à trois boutons

| Pour | Faites ceci |
|---|---|
| Orbiter | Glissez avec le bouton du milieu (appuyez sur la molette) |
| Panoramique | Glissez avec le bouton droit, ou maintenez {{key:Shift}} et glissez avec le bouton du milieu. Appuyer ou relâcher {{key:Shift}} pendant un glissement permute entre orbite et panoramique |
| Zoom | Tournez la molette. Il zoome vers la face sous le pointeur, ou vers le point qui s'y trouve à la profondeur du centre de la vue |
| Voir tout le modèle | {{key:Shift+Z}} ou {{ui:Étendue}} |

L'orbite fait tourner la vue autour de la partie du modèle sous le pointeur, de sorte que ce point reste en place pendant que tout le reste tourne autour de lui. Au-dessus d'un espace vide, elle tourne autour du centre de la vue. Le panoramique garde le point que vous avez saisi sous le pointeur.

Pour toujours orbiter autour du centre de la vue, ou pour rendre l'orbite et le panoramique plus rapides ou plus lents, ouvrez {{ui:Paramètres}} ({{key:Mod+,}}), l'onglet {{ui:ModelCraft}}, **Orbite et panoramique**. Les vitesses s'appliquent à la souris, au pavé tactile, au tactile et aux touches fléchées.

Un clic droit sans glissement ne fait rien ; ModelCraft n'a pas de menu contextuel au clic droit.

## Sans bouton du milieu

Utilisez les outils de caméra de la barre d'outils, ou le clavier :

1. Appuyez sur {{key:O}} (ou cliquez sur {{ui:Orbite}}) et glissez avec le bouton gauche pour orbiter. Maintenez {{key:Shift}} pendant le glissement pour faire un panoramique.
2. Appuyez sur {{key:H}} (ou cliquez sur {{ui:Panoramique}}) et glissez pour faire un panoramique.
3. Appuyez sur {{key:Z}} (ou cliquez sur {{ui:Zoom}}) et glissez vers le haut pour zoomer, vers le bas pour dézoomer.
4. Appuyez sur {{key:Space}} pour revenir à {{ui:Sélectionner}}, ou appuyez sur la touche de l'outil voulu ensuite.

Les outils de caméra remplacent l'outil que vous utilisiez. Pour regarder autour de vous au milieu d'une opération sans la perdre, utilisez le clavier :

- Les touches fléchées font l'orbite.
- {{key:Shift}} avec les touches fléchées fait un panoramique.

Pendant qu'un outil de dessin est au milieu d'une opération (après son premier clic), les touches fléchées verrouillent des directions au lieu de faire l'orbite. Voir [Inférence et accrochage](topic:inference#lock-a-direction).

## Sur un pavé tactile

Le plus simple : ouvrez {{ui:Paramètres}} ({{key:Mod+,}}), l'onglet {{ui:ModelCraft}}, et réglez Défilement sur **Pavé tactile** (ou laissez-le sur « Déduire automatiquement »). Ensuite, balayez avec deux doigts pour faire l'orbite, maintenez {{key:Shift}} et balayez pour faire un panoramique, et pincez pour zoomer — sans boutons de caméra. Voir [Paramètres de ModelCraft](topic:settings#scrolling-mouse-wheel-or-trackpad).

Avec Défilement réglé sur **Molette de souris** :

:::mac
- **Zoom :** défilez avec deux doigts, ou pincez. Les deux zooment vers le pointeur.
- **Panoramique :** appuyez avec deux doigts (un clic secondaire) et gardez les doigts posés pendant que vous glissez. Activez « Clic secondaire » dans **Réglages système**, puis **Trackpad**, si le clic à deux doigts ne fait rien.
- **Orbite :** appuyez sur {{key:O}} et glissez avec un doigt, ou utilisez les touches fléchées.
- Maintenir {{key:Ctrl}} en cliquant peut ne pas compter comme un clic droit dans ModelCraft, selon le navigateur : cela peut agir comme un clic avec {{key:Ctrl}} maintenu. Utilisez l'appui à deux doigts pour le panoramique.
:::

:::windows linux
- **Zoom :** défilez avec deux doigts. Le pincement zoome aussi lorsque le pilote du pavé l'envoie comme un défilement avec {{key:Ctrl}}.
- **Panoramique :** glissez avec le bouton droit (sur beaucoup de pavés, appuyez sur le coin inférieur droit et glissez), ou appuyez sur {{key:H}} et glissez.
- **Orbite :** appuyez sur {{key:O}} et glissez, ou utilisez les touches fléchées.
:::

Avec la molette de souris, le défilement à deux doigts zoome ; il ne fait pas de panoramique. C'est l'inverse de nombreuses pages web, et c'est ainsi que se comporte la molette dans la plupart des modeleurs 3D.

:::tip
{{key:Space}} sélectionne l'outil {{ui:Sélectionner}} dans ModelCraft. Maintenir {{key:Space}} et glisser ne fait pas de panoramique, contrairement à certaines autres applications.
:::

## Sur un écran tactile

:::touch
- **Un doigt** utilise l'outil courant : **tapotez** pour cliquer, **appuyez et glissez** pour dessiner ou déplacer.
- Pendant qu'un doigt utilise un outil de dessin, une **loupe** s'affiche au-dessus, montrant ce qui se trouve sous le doigt, de sorte que vous voyez l'extrémité, le milieu ou l'arête sur laquelle il s'accroche avant de relever.
- **Maintenez immobile** une demi-seconde pour terminer ce que fait l'outil, comme le fait {{key:Enter}} : une courbe, une chaîne de lignes. Sans rien en cours, maintenez immobile puis glissez le même doigt pour **orbiter** jusqu'à le relever.
- **Deux doigts** glissés ensemble font un **panoramique** ; **pincez** pour zoomer. Les deux fonctionnent dans un seul geste.
- **Trois doigts** glissés ensemble font l'**orbite**.
- Pour les inverser (deux doigts pour l'orbite, trois pour le panoramique), ouvrez {{ui:Paramètres}}, l'onglet {{ui:ModelCraft}}, Écran tactile.
- Poser un second doigt **annule** ce que le premier avait commencé (un rectangle à moitié tracé, un pousser/tirer en cours). Relevez les doigts et recommencez.
- Une petite barre en bas de la vue propose **Terminé** ({{key:Enter}}), **Annuler** ({{key:Esc}}) et **Annuler**, pour le cas où il n'y a pas de clavier.
- L'accrochage et la sélection vont un peu plus loin qu'avec une souris, et les boutons sont plus gros, pour qu'un doigt puisse les toucher.
:::

:::mouse
Sur un écran tactile, un doigt utilise l'outil courant (tapotez pour cliquer, maintenez immobile pour terminer, ou maintenez immobile puis glissez pour orbiter), deux doigts font le panoramique et le pincement zoome, trois doigts font l'orbite, et une petite barre propose Terminé, Annuler et Annuler.
:::

## Vues standard

1. Cliquez sur {{ui:Vues}} dans le groupe {{ui:Caméra}} de la barre d'outils.
2. Choisissez {{ui:Iso}}, {{ui:Dessus}}, {{ui:Face}}, {{ui:Droite}}, {{ui:Arrière}}, {{ui:Gauche}} ou {{ui:Dessous}}.

La vue se tourne dans cette direction et cadre tout le modèle. {{ui:Face}} regarde vers le nord, le long de l'axe vert ; {{ui:Dessus}} regarde verticalement vers le bas, nord en haut.

Le cube de vue en haut à droite de la vue fait la même chose en un clic, ainsi que les arêtes et les coins, un anneau de boussole pour tourner le modèle et un bouton d'accueil. Voir [Le cube de vue](topic:view-cube).

## Perspective et projection parallèle

Choisissez {{ui:Vues}}, puis {{ui:Perspective}}. Une coche indique que la perspective est active. Lorsqu'elle est désactivée, la vue est une projection parallèle (orthogonale) : les lignes parallèles du modèle restent parallèles à l'écran, ce que vous voulez pour les élévations depuis {{ui:Face}} ou {{ui:Droite}}. La barre d'état affiche « Perspective. » ou « Projection parallèle. »

Chaque scène se souvient si elle était en perspective. Voir [Enregistrer des vues comme scènes](topic:scenes).

## Grille du sol, axes et plateau tournant

Trois autres interrupteurs se trouvent dans le menu {{ui:Vues}}. Ils changent la façon dont vous regardez le modèle ; aucun n'est enregistré dans le fichier.

- {{ui:Grille du sol}} dessine une grille de lignes sur le sol des axes de dessin (le plan rouge-vert), les deux lignes passant par l'origine étant dessinées plus fortes. Les lignes sont espacées de 1, 2 ou 5 fois une puissance de dix, choisie pour qu'une dizaine tiennent à travers le modèle, et la grille dépasse le modèle de tous les côtés. Si vous avez déplacé les axes ([Déplacer et tourner les axes de dessin](topic:axes)), la grille les suit.
- {{ui:Axes}} affiche ou masque les lignes des axes rouge, vert et bleu. Ils sont affichés au départ, et une vue de présentation les masque de toute façon.
- {{ui:Plateau tournant}} fait tourner lentement la vue (15 degrés par seconde) autour du milieu de la vue, comme une pièce sur un plateau tournant, et garde la distance et la hauteur. Touchez la vue ou appuyez sur une touche, et elle s'arrête là où elle est.
