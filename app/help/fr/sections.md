---
title: Plans de coupe : ouvrir le modèle en coupe
summary: Placer un plan de coupe pour voir à l'intérieur du modèle, le faire glisser, l'inverser ou désactiver la coupe.
keywords: coupe, plan de coupe, section, coupe transversale, découpe, vue en coupe, intérieur, plan d'étage, tranche, coupe transversale
from: 46935400
---

Un plan de coupe ouvre le modèle en coupe, pour que vous puissiez voir et travailler à l'intérieur : un plan d'étage d'une maison, l'intérieur d'un meuble. Le modèle n'est pas modifié ; la coupe n'est qu'une vue.

## En placer un

1. Cliquez sur {{ui:Coupe}} dans le groupe {{ui:Caméra}}.
2. Cliquez sur une face. Le plan se place sur cette face, avec quatre flèches qui pointent vers vous.

   Cliquez à l'écart de toute face pour un plan d'équerre avec la direction dans laquelle vous regardez le plus. Appuyez d'abord sur une touche fléchée pour le placer d'équerre avec le rouge ({{key:Right}}), le vert ({{key:Left}}) ou le bleu ({{key:Up}}) à la place.

Le côté vers lequel pointent les flèches est **coupé et retiré**. Un plan placé sur une face ne coupe encore rien : faites-le glisser dans le modèle.

## Le faire glisser, l'inverser, le désactiver

Cliquez sur le contour du plan pour le sélectionner. Dans {{ui:Infos sur l'entité}} :

- {{ui:Le long de ses flèches}} indique où il se trouve. Tapez une nouvelle distance et appuyez sur {{key:Enter}} pour le faire glisser dans le modèle ; taper `-1m` sur un plan placé sur une face avant le déplace de 1 m dans le modèle.
- {{ui:Inverser}} retourne les flèches, de sorte que l'autre côté soit coupé et retiré.
- {{ui:Active (coupe le modèle)}} : un seul plan coupe à la fois. Cochez la case d'un autre plan, ou placez-en un nouveau, et c'est celui-là qui coupe.
- Renommez-le dans {{ui:Nom}} ; supprimez-le avec {{key:Delete}} ou la {{ui:Gomme}}.

Lorsque le plan traverse un solide fermé, la coupe est remplie d'une couleur sombre. Une géométrie non fermée (une face seule, une boîte ouverte) est coupée mais pas remplie.

## Afficher et masquer

Dans {{ui:Vues}} :

- {{ui:Afficher les plans de coupe}} masque les contours et les flèches des plans (la coupe reste).
- {{ui:Afficher les coupes}} désactive la coupe et montre le modèle entier, sans supprimer les plans.

[La vue de présentation](topic:styles-shadows#presentation-view) masque aussi les contours.

## À savoir

- Ce qui est coupé et retiré ne peut pas être cliqué ni accroché, de sorte que vous pouvez dessiner sur ce que montre la coupe.
- Les plans de coupe, celui qui est actif et les deux interrupteurs sont enregistrés dans le fichier ModelCraft. Chaque modification constitue une étape d'annulation.
- Les exports contiennent toujours le modèle entier : une coupe est une vue, non une modification.
- Pour conserver la coupe sous forme de courbes, utilisez [Courbes de niveau](topic:contours-from-objects).
