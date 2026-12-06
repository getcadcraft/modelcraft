---
title: Diviser une arête ou une courbe en parties égales
summary: Découper une ligne en morceaux égaux, ou donner à un arc ou à un cercle un nouveau nombre de segments, avec l'outil Diviser.
keywords: diviser, diviser une arête, parties égales, segments égaux, découper une arête, segments, subdiviser, subdiviser les arêtes, segments d'arc, segments de cercle, points le long d'une ligne
from: d98282af
---

{{ui:Diviser}} découpe une arête en morceaux égaux, avec un angle à chaque coupe. Utilisez les angles pour l'accrochage, pour démarrer des lignes ou pour pousser et tirer des parties d'une face.

## Diviser une arête

1. Cliquez sur {{ui:Diviser}} dans la barre d'outils, ou sélectionnez une arête et cliquez sur {{ui:Diviser…}} dans {{ui:Infos sur l'entité}}.
2. Pointez l'arête. Des repères indiquent où seront les coupes : au milieu de l'arête, cela fait deux parties ; rapprochez-vous d'une extrémité pour en avoir davantage.
3. Cliquez pour la diviser selon les parties affichées. Ou tapez un nombre, par exemple `5` (ou `5s`, ou `/5`), puis appuyez sur {{key:Enter}} : la division se fait immédiatement.

Les morceaux restent sélectionnés, et l'opération constitue une seule étape d'annulation. Une face à laquelle appartient l'arête garde sa forme et gagne les nouveaux angles.

## Diviser un arc ou un cercle

Pointez n'importe quel segment d'un arc ou d'un cercle : il est divisé dans son ensemble.

- Un arc ou un cercle dont aucun autre élément n'utilise les angles, posé à plat sur sa face, est **redessiné avec ce nombre de segments** sur le véritable arc. Ses extrémités restent en place, et il reste une seule courbe, de sorte que vous pouvez le sélectionner d'un seul clic et modifier son rayon dans {{ui:Infos sur l'entité}}. Un cercle à 24 côtés divisé en 8 devient un octogone.
- Toute autre courbe (le bord d'un cylindre tiré, une courbe tracée avec {{ui:Courbe}}, un arc dont des lignes sont reliées aux angles) reçoit de nouveaux angles à longueurs égales le long de la courbe, et rien ne bouge.

## Avec les touches du modeleur

L'outil est le même avec les touches du modeleur (Paramètres › ModelCraft › Touches, ou le style Modeleur), où il se trouve dans le menu {{ui:Maillage}} sous le nom {{ui:Subdiviser les arêtes}}.

## À savoir

- Les nombres saisis vont de 2 à 1000 ; le déplacement du pointeur donne jusqu'à 100.
- Une courbe tracée avec {{ui:Courbe}} garde ses points : après {{ui:Modifier les points}}, elle est retracée à partir d'eux et les nouveaux angles disparaissent.

Pour couper un anneau entier de faces au lieu d'une seule arête, voir [Ajouter une bande d'arêtes avec Couper une boucle](topic:loop-cut). Voir aussi [Dessiner des faces avec des lignes, des rectangles, des cercles et des arcs](topic:draw-faces) et [Saisir des dimensions exactes dans la zone de valeur](topic:value-box).
