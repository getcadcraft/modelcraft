---
title: Modificateurs sur un maillage, un groupe ou un composant
summary: Mettre à l'échelle, symétriser, réseauter, lisser, biseauter, découper et plier un maillage sans le modifier ; répéter ou mettre à l'échelle un groupe ou un composant avec la même pile ; rendre l'effet définitif quand vous êtes prêt.
keywords: modificateur, modificateurs, pile, groupe, composant, échelle, cuire, modifier la source, non destructif, symétrie, réseau, réseau radial, subdivision, surface de subdivision, lisser, biseau, épaissir, booléen, découper, déplacer, bruit, souder, décimer, simplifier, treillis, cage, déformation par courbe, plier, enveloppe, déformer, torsion, conicité, étirement, appliquer
from: 5ce97d5a
---

Un **modificateur** change ce que montre un maillage sans modifier le maillage lui-même. Symétrisez une moitié de pièce et ne modélisez que cette moitié ; arrondissez une boîte avec une surface de subdivision et continuez à modifier la boîte. Les modificateurs se placent dans une **pile** et agissent dans l'ordre, du haut vers le bas. Ce que vous voyez, exportez, imprimez et rendez est le maillage avec tous les modificateurs activés.

## Ajouter un modificateur

1. Sélectionnez un maillage. Dans l'espace de travail Modèle, sa section **Modificateurs** se trouve dans {{ui:Infos sur l'entité}} ; dans l'espace de travail Maillage, elle est dans le panneau de droite.
2. Choisissez-en un dans {{ui:Ajouter un modificateur…}}. Il va en bas de la pile.
3. Modifiez ses réglages sous son nom. Les longueurs acceptent les mêmes valeurs que la zone de valeur : `600mm`, `2'6"` et `(6m)/4` fonctionnent tous.

Chaque modification est une étape d'annulation : {{key:Mod+Z}} la retire.

## Les boutons de chaque modificateur

- La case active ou désactive le modificateur.
- Le bouton écran affiche ou masque son effet dans la vue (il reste dans la pile).
- Le bouton caméra affiche ou masque son effet dans les images et vidéos rendues, de sorte qu'un modificateur peut servir uniquement aux rendus (ou uniquement à la vue).
- Les flèches le déplacent vers le haut ou vers le bas de la pile. L'ordre compte : symétrie puis subdivision donne une couture lisse, subdivision puis symétrie non.
- {{ui:Appliquer}} rend la forme partie du maillage : les modificateurs au-dessus de celui-ci, et celui-ci, sont appliqués au maillage lui-même et quittent la pile. C'est une seule étape d'annulation.
- La croix le retire.

## Les modificateurs

| Modificateur | Ce qu'il fait |
| --- | --- |
| Échelle | Met à l'échelle autour de l'origine de l'objet, avec un facteur pour le rouge, le vert et le bleu. Aussi sur un groupe ou un composant. |
| Symétrie | Ajoute une copie symétrique par rapport au rouge, au vert ou au bleu, passant par l'origine du maillage, et joint les moitiés là où elles se rencontrent. |
| Réseau | Copie en ligne (un pas de sa propre taille multiplié par les nombres que vous donnez, plus un pas fixe), autour d'un axe, ou le long d'une courbe du modèle. Un groupe ou un composant suit la ligne. |
| Surface de subdivision | Lisse le maillage par subdivision de Catmull-Clark. Les arêtes vives restent pliées. Les rendus peuvent utiliser plus de niveaux que la vue. |
| Biseau | Arrondit chaque arête plus vive que l'angle que vous donnez. |
| Solidifier | Donne une épaisseur à une surface et referme le bord. |
| Booléen | Retire, joint ou garde le chevauchement avec un autre objet du modèle. Les deux doivent être des solides fermés. |
| Déplacer | Déplace la surface vers l'intérieur ou l'extérieur par un bruit lisse. La même graine donne les mêmes bosses à chaque fois. |
| Souder | Joint les sommets plus proches qu'une distance donnée. |
| Décimer | Conserve une part des triangles, en retirant ceux qui modifient le moins la forme. |
| Lisser | Détend les sommets vers leurs voisins. |
| Treillis | Plie le maillage avec une cage : déplacez les points de la cage et le maillage suit. |
| Déformation par courbe | Plie le maillage le long d'une courbe du modèle, selon le rouge, le vert ou le bleu. |
| Enveloppe ajustée | Déplace chaque sommet sur le point le plus proche d'un autre objet. |
| Déformer | Tord, plie, effile ou étire le maillage le long du rouge, du vert ou du bleu, par un angle ou un facteur que vous tapez. Voir plus bas. |

## Déformer : torsion, flexion, conicité, étirement

Choisissez {{ui:Déformer (torsion, flexion, conicité, étirement)}}, puis un **Type** et un **Axe**, et tapez l'angle ou le facteur. Le maillage garde sa propre forme jusqu'à ce que vous appuyiez sur {{ui:Appliquer}}.

- **Torsion** fait tourner chaque tranche autour de l'axe d'une part de l'angle, de rien au départ jusqu'à l'angle entier à la fin. 90 sur le bleu fait tourner le haut d'un quart de tour par rapport au bas ; la hauteur ne change pas.
- **Flexion** courbe l'axe en un arc de cercle de l'angle tapé, vers le premier des deux autres axes (pour le bleu, c'est le rouge ; pour le rouge, le vert ; pour le vert, le bleu), et conserve la longueur le long du milieu. 180 sur une longue barre tourne les extrémités l'une vers l'autre.
- **Conicité** met la section à l'échelle, de 1 au départ jusqu'au **Facteur** à la fin : 0,5 rend l'extrémité deux fois moins large et moins profonde ; 1 ne change rien.
- **Étirement** allonge l'axe du facteur et l'amincit en travers pour que le volume reste le même : 0,5 le rend 1,5 fois plus haut ; 0 ne change rien.
- **Commence à** et **Finit à** (de 0 à 1 le long de l'axe) limitent la zone d'action. La partie avant reste telle quelle ; la partie après est entraînée sans autre modification.
- **Laisser … intact** conserve l'un des deux autres axes à sa valeur d'origine.

Torsion, conicité et étirement agissent autour de l'axe propre de l'objet passant par son origine, comme {{ui:Échelle}}. L'angle va de −3600 à 3600 degrés. Un maillage sans longueur le long de l'axe s'affiche tel quel, avec une note. La déformation n'est pas proposée sur un groupe ou un composant (ceux-ci n'acceptent qu'Échelle et Réseau).

Pas encore essayé : l'animation des réglages, les maillages très denses, le tactile. Une copie de ModelCraft antérieure à ce modificateur retire une Déformation d'un fichier qu'elle ouvre.

## Sur un groupe ou un composant

Un groupe ou un composant peut aussi garder une recette : l'abat-jour d'une lampe peut être une **Échelle** et un **Réseau** d'un seul abat-jour, et changer un nombre change la lampe.

1. Sélectionnez un groupe ou un composant. Dans {{ui:Infos sur l'entité}}, sa section **Modificateurs** affiche la pile (vide au départ).
2. Choisissez {{ui:Échelle}} ou {{ui:Réseau}} dans {{ui:Ajouter un modificateur…}}. Le groupe devient un composant qui est **l'original, placé par la pile**. L'original est conservé : modifiez-le et chaque copie suit aussitôt.
3. Échelle prend un facteur pour le rouge, le vert et le bleu (`1, 1, 2` double la hauteur). Réseau prend le nombre de copies, un pas en part de la taille du résultat jusqu'ici, et un pas supplémentaire en longueurs.

La pile s'exécute du haut vers le bas sur les axes propres de l'original, autour de son origine : l'ordre compte, donc un Réseau de trois copies espacées de 3 m, puis une Échelle de 2 sur le rouge, place les copies à 6 m d'intervalle ; une Échelle d'abord puis le Réseau les garde à 3 m. La case à cocher, les flèches et la croix fonctionnent comme sur un maillage ; les boutons écran et caméra d'un modificateur, et Appliquer sur un modificateur, ne fonctionnent pas, parce qu'une pile sur un groupe forme un seul ensemble.

- {{ui:Modifier la source}} ouvre l'original sur place. Les changements apparaissent dans chaque copie ; le fermer vous ramène où vous étiez.
- {{ui:Précalculer les modificateurs}} rend le résultat simple arêtes et faces, et retire la pile, en une seule étape d'annulation. Les copies qui se chevauchent restent des géométries séparées : Précalculer n'est pas une union.
- Les copies du composant partagent la recette ; {{ui:Rendre unique}} les sépare (l'original reste partagé).
- La pile est enregistrée dans le fichier, emportée par copie et collage et par annulation, et {{ui:Purger les inutilisés}} conserve l'original. Un logiciel qui ne connaît pas les modificateurs affiche quand même les copies.
- Jusqu'au Précalcul, le résultat ne peut pas être modifié en entrant, décomposé, redimensionné ou étiré : il serait reconstruit au prochain changement. Chaque commande le signale.
- Les limites sont de 32 modificateurs et de 1 000 copies. Un composant conçu pour s'étirer ({{ui:Étirement}}) et une pile ne peuvent pas encore partager une définition.

## Surface de subdivision

La subdivision lisse un maillage par Catmull-Clark : chaque face devient des faces à quatre côtés, et chaque niveau en fait quatre fois plus. Une boîte à deux ou trois niveaux apparaît déjà comme une forme arrondie, et vous continuez à modifier la boîte.

- **Niveaux dans la vue** règle le degré de lissage.
- **Niveaux dans les rendus** règle le lissage des images et vidéos rendues ; les rendus peuvent utiliser plus de niveaux que la vue.
- **Rendus sur la vraie surface lisse** place les points d'un maillage rendu sur la surface limite vers laquelle tendent les niveaux, de sorte que deux niveaux rendent aussi lisse que beaucoup.
- **Plis** gardent les arêtes vives : dans l'espace de travail Maillage, sélectionnez des arêtes et utilisez {{ui:Pli}} (1 reste vif, 0,5 arrondit un peu, 0 est lisse). Voir [Modifier un maillage](topic:mesh-edit).
- **Abaisser le niveau de vue sur un gros maillage :** lorsque les niveaux demandés donneraient plus de faces que ce que gère bien la vue de cet ordinateur, la vue affiche un niveau inférieur et indique lequel. {{ui:Appliquer}} utilise toujours tous les niveaux. Le nombre de faces dépend de la classe de votre machine dans {{ui:Paramètres}} › Rendu › {{ui:Votre machine}}.
- Les bords ouverts gardent leurs coins et restent sur la ligne de leurs arêtes.

## Plier avec une cage de treillis

1. Ajoutez un modificateur {{ui:Treillis}} et appuyez sur {{ui:Ajouter une cage de treillis autour du maillage}}. Une cage de 3 × 3 × 3 points apparaît autour du maillage, dessinée en fil.
2. Ouvrez la cage dans l'espace de travail Maillage (double-cliquez dessus) et déplacez ses points. Le maillage suit en douceur.

:::tip
Une cage est un maillage comme les autres : masquez-la avec son étiquette lorsque vous avez fini.
:::

## Gros maillages

Les petites piles sont calculées immédiatement. Une grande est calculée en arrière-plan sur tous les cœurs de votre ordinateur : la vue continue d'afficher le dernier résultat jusqu'à ce que le nouveau soit prêt. Les booléens chargent le modeleur de solides la première fois ; la vue l'indique un instant.

## Ce que les modificateurs ne font pas encore

- Les poids par sommet (une atténuation peinte sur le maillage) pour Déplacer, Lisser et Enveloppe ajustée.
- Les modificateurs autres qu'Échelle et Réseau linéaire sur la géométrie pousser/tirer (groupes et composants) : transformez-la d'abord en maillage ({{ui:Convertir en maillage}}). Symétrie, Réseau courbe ou radial, Flexion et Conicité sur les groupes viendront plus tard.
