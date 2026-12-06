---
title: Supports, épaisseur des parois, creusement et réparation
summary: Voir où une impression a besoin de supports et en quelle quantité environ, trouver les parois trop fines pour être imprimées, creuser une pièce à une épaisseur de paroi avec des trous d'évacuation, et réparer un maillage en listant chaque correction.
keywords: impression 3d, nervure de support, support détachable, impression inclinée, impression sur la tranche, supports, aperçu des supports, surplomb, supports en colonnes, supports en arbre, épaisseur des parois, parois fines, trop fin, buse, creuser, coque, trou d'évacuation, résine, réparer, réparation, réparer le maillage, non variété, faces retournées, trous, petites coques, auto-intersection, chevauchement, joindre
from: f9845e00
---

Quatre outils pour préparer un modèle à une imprimante 3D. Ouvrez {{ui:Exporter}} › {{ui:Vérifier pour l'impression 3D (STL ou 3MF)…}} ; la ligne **Outils d'impression** de la boîte de dialogue donne accès à {{ui:Aperçu des supports}}, {{ui:Épaisseur des parois}}, {{ui:Évidement}} et {{ui:Réparation}}. Chacun s'ouvre comme une carte au-dessus de la vue ; {{ui:Fermer}} (la croix) la ferme et retire ses repères. Une seule carte est affichée à la fois.

Chaque outil travaille sur ce qui sera imprimé : la sélection, ou tout ce qui est affiché si rien n'est sélectionné. {{ui:Évidement}} et {{ui:Réparation}} ont besoin d'un groupe, d'un composant ou d'un maillage sélectionné, car ils le modifient.

## Aperçu des supports

Les faces qui penchent vers l'extérieur de plus que l'**angle de surplomb** par rapport à la verticale sont colorées en rouge, et des supports simples sont tracés à partir d'elles (orange) jusqu'au plateau, ou jusqu'à la partie du modèle située en dessous.

- **Angle de surplomb** : 45° est ce que la plupart des imprimantes réalisent sans support. Augmentez-le pour une imprimante qui pontage bien.
- **Colonnes** : une colonne droite tous les 3 mm sous chaque surplomb. L'estimation les compte comme un motif de support de 15 %.
- **Arbre** : les points voisins se réunissent en un seul tronc sous leur milieu ; aucune branche ne penche de plus de 45°. Les arbres prennent généralement moins de matière, et touchent le plateau en moins d'endroits.

La carte indique quelle surface a besoin de supports, combien de points de support il y a et environ combien de matière ils prennent. Les supports qui reposent sur le modèle (et non sur le plateau) sont comptés : ils laissent des marques là. Avec un plateau d'imprimante choisi dans {{ui:Paramètres}}, le plateau est dessiné sous le modèle.

:::note
C'est un aperçu, pas un logiciel de découpage : votre logiciel décide des vrais supports. Sur un très grand surplomb, les points de support sont plus espacés pour que l'aperçu reste rapide ; la carte l'indique.
:::

## Nervure de support

Une pièce qui penche, comme un panneau plat imprimé debout sur son long bord et incliné de 30° vers l'arrière, peut s'imprimer sans les supports du logiciel si une paroi mince se dresse dessous. La **nervure de support** est cette paroi : elle se dresse sur le plateau, s'arrête à un petit **écart** sous la pièce, et ne touche la pièce qu'en une rangée de petites dents, de sorte qu'elle se détache après l'impression.

Sélectionnez un solide et choisissez {{ui:Solides}} › {{ui:Nervure de support…}} (ou recherchez support, nervure, détachable, incliné ou pencher). La ligne de la fenêtre donne la longueur de la nervure, sa hauteur maximale, son volume et le nombre de dents, et elle est recalculée à chaque modification.

- **Direction** : le long du côté le plus long de la pièce vue d'en haut, ou selon X ou Y. Pour un panneau penché, choisissez la direction perpendiculaire à l'inclinaison : le haut de la paroi suit alors la pente de la face.
- **Décalage** : déplace la nervure latéralement depuis le milieu. **Nervures** et **Espacement** en font plusieurs, réparties régulièrement autour du décalage.
- **Épaisseur** et **Pied** : la paroi est fine pour qu'elle se casse ; le pied est une bande plus large et basse sur le plateau pour que la paroi tienne debout pendant l'impression.
- **Écart** et **Dents** : la paroi s'arrête à un écart sous la pièce ; une dent tous les quelques millimètres comble cet écart et pénètre de 0,05 mm dans la pièce. Si la nervure accroche trop fort, agrandissez l'écart ou espacez les dents plus ou moins. Si elle se détache, réduisez l'écart ou ajoutez des dents.
- **Poser sur le plan du sol** : désactivé, le plateau est le point le plus bas du solide ; activé, les nervures descendent jusqu'au plan du sol.

La nervure est refusée lorsque la pièce repose déjà sur le plateau le long de la ligne, lorsque plus d'un élément est sélectionné, ou lorsque la sélection n'est pas un solide fermé.

:::note
Les valeurs sont des points de départ : réglez-les sur votre imprimante. La nervure est un solide à part, dans un nouveau groupe à côté de la pièce ; imprimez-la avec la pièce. Elle ne suit pas la pièce si vous la déplacez ou la tournez plus tard : refaites-la. La pièce elle-même n'est pas modifiée.
:::

## Épaisseur des parois

Chaque face est mesurée en ligne droite à travers le solide jusqu'à l'autre côté. Les parois sous l'**épaisseur minimale de paroi autorisée** sont rouges, et celles sous une fois et demie cette valeur sont orange : elles s'impriment, mais peuvent sortir fragiles.

Les zones minces sont listées, de la plus fine à la plus épaisse, avec leur épaisseur et leur taille. {{ui:Afficher}} tourne la caméra vers elle.

Une imprimante ne peut pas faire une paroi plus fine que deux largeurs de buse environ : 0,8 mm pour la buse courante de 0,4 mm (le départ). Les imprimantes à résine font moins bien ; consultez le guide de votre imprimante.

Sur un très grand modèle, seules certaines faces lancent un rayon, et les autres prennent l'épaisseur de leurs voisines ; la carte indique combien ont été mesurées.

## Évidement

Creuser garde l'extérieur tel quel et retire l'intérieur, en laissant des parois aussi épaisses que vous le demandez. Les impressions en résine consomment moins de résine et tirent moins sur le plateau de fabrication ; les impressions en filament consomment moins de plastique qu'un remplissage.

1. Sélectionnez le groupe, le composant ou le maillage, puis ouvrez {{ui:Évidement}}.
2. Réglez l'**épaisseur** (2 mm pour commencer) et la largeur des **trous d'évacuation**.
3. Pour une impression en résine, cliquez sur {{ui:Placer un trou d'évacuation}}, puis cliquez sur l'extérieur du modèle à l'endroit voulu : bas, près du plateau de fabrication, pour que la résine liquide puisse s'écouler. Placez-en autant qu'il faut ; chacun apparaît comme un cercle bleu et est listé avec {{ui:Retirer}}.
4. {{ui:Aperçu}} indique la quantité de matière retirée par le creusement.
5. {{ui:L'évider}} applique le changement : une seule étape que {{key:Mod+Z}} annule.

Le résultat est un solide fermé unique que la vérification d'impression accepte : ModelCraft le vérifie d'abord et ne change rien s'il ne passerait pas. Là où le modèle est plus mince que deux parois, il reste plein. Le résultat est un groupe dont les côtés plats sont des faces uniques, de sorte que vous pouvez continuer à le modeler avec {{ui:Pousser/tirer}} ; une pièce courbe creusée sur la grille fine a généralement trop de faces pour cela et devient un maillage à la place, et la ligne d'état indique lequel.

:::tip
Pour la plupart des formes, l'intérieur est l'extérieur décalé exactement de l'épaisseur de paroi. Là où des coins ou des parties minces rendent cela impossible, ModelCraft suit l'extérieur à la distance de la paroi sur une grille fine ; la carte indique alors à quel point c'est proche (à une fraction de millimètre près).
:::

## Réparation

{{ui:Réparation}} examine la pièce sélectionnée comme le ferait le logiciel de découpage d'une imprimante, corrige ce qu'il peut corriger en toute sécurité, et liste chaque correction :

| Il corrige | Ce que cela signifie |
|---|---|
| Triangles sans aire | Retirés |
| Un triangle dessiné deux fois | Un seul exemplaire conservé ; une face dessinée dos à dos avec elle-même (sans épaisseur) est retirée |
| Morceaux isolés de moins de 0,5 mm | Retirés |
| Triangles orientés dans le mauvais sens | Retournés pour correspondre à leurs voisins |
| Trous, plats ou non | Refermés par un éventail de nouveaux triangles depuis le milieu de chaque trou |
| Une pièce à l'envers | Retournée vers l'extérieur (un creux à l'intérieur d'une autre pièce est laissé tel quel : il doit pointer vers l'intérieur) |

{{ui:Corriger les corrections sûres}} effectue toutes ces corrections en une seule étape que {{key:Mod+Z}} annule, et la ligne d'état liste chaque correction. La pièce réparée devient un groupe dont les côtés plats sont des faces uniques. Si elle ne se referme toujours pas (quelque chose sous **Laissé pour vous** reste), ou si elle aurait trop de faces pour un groupe, elle devient un maillage : ses faces restent des triangles, et les côtés plats ont toujours l'air plats. La ligne d'état indique lequel. {{ui:Joindre les pièces qui se chevauchent}} fonctionne de la même façon.

Ce qui ne peut pas être corrigé en toute sécurité est listé sous **Laissé pour vous** et marqué en violet dans la vue, avec {{ui:Afficher}} :

- **Arêtes où trois faces ou plus se rencontrent** : décidez quelle face appartient, et effacez les autres.
- **Une pièce qui traverse une autre partie d'elle-même** : déplacez ou redessinez cette partie. Voir [Intersecter des faces](topic:intersect).
- **Trous trop grands ou trop enchevêtrés pour être fermés** : dessinez des faces à travers.
- **Morceaux séparés qui se chevauchent** : les logiciels de découpage les fusionnent de toute façon. {{ui:Joindre les pièces qui se chevauchent}} en fait un seul corps fermé (il reconstruit les faces là où elles se rencontrent, c'est donc un bouton séparé, jamais appliqué pour vous).

Pour les groupes en pousser/tirer, vous pouvez aussi les corriger un par un dans {{ui:Infos sur l'entité}} › {{ui:Afficher les problèmes}} / {{ui:Fixe}}, ce qui conserve les faces que vous avez dessinées. Voir [Outils de solides](topic:solids).

Liens connexes : [Préparer un modèle pour l'impression 3D](topic:print-3d) · [Vase et pot](topic:vase-and-pot) · [Grille de bac et plaque de base](topic:grid-bin-and-baseplate) · [Le style Débutant](topic:beginner) · [Pas encore disponible](topic:not-built-yet#3d-printing)
