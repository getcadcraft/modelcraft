---
title: Tourner et mettre à l'échelle
summary: Faire pivoter des éléments autour d'un point en cliquant ou en tapant des degrés, et les redimensionner uniformément par un facteur.
keywords: poignées d'échelle, étirer, non uniforme, par axe, retourner, symétrie, copie symétrique, retourner le long de, rotation, tourner, angle, degrés, rapporteur, échelle, redimensionner, agrandir, réduire, facteur, échelle uniforme, mettre à l'échelle chacun, taille aléatoire, dégradé, varier un réseau
from: e9c5ccde
---

## Rotation

{{ui:Rotation}} ({{key:Q}}) fait pivoter la sélection autour d'un point central. Cela prend trois clics : le centre, une direction de départ, et la direction d'arrivée.

1. Sélectionnez ce que vous voulez faire pivoter. Si rien n'est sélectionné, Rotation prend l'élément sur lequel vous cliquez en premier.
2. Appuyez sur {{key:Q}}. Un anneau suit le pointeur et montre le plan dans lequel vous allez tourner.
3. Cliquez sur le centre de rotation.
   - Sur le sol ou dans un espace vide, l'anneau est à plat (bleu) : la rotation se fait autour d'un axe vertical, comme tourner un bâtiment sur son terrain.
   - Sur une face, l'anneau se couche dans le plan de cette face : la rotation se fait autour de la direction propre de la face. Cliquez sur un mur pour tourner quelque chose autour d'un axe horizontal.
4. Cliquez sur un point qui fixe où commence l'angle, par exemple le long d'une arête de l'élément que vous faites tourner.
5. Déplacez le pointeur autour du centre. L'angle s'affiche dans la pointe et dans la zone de valeur ({{ui:Angle}}). Il s'accroche par pas de 15° lorsque vous en êtes proche.
6. Cliquez pour terminer, ou tapez l'angle en degrés et appuyez sur {{key:Enter}} : `90`, `45`, `-30`.

   Les angles positifs tournent dans le sens inverse des aiguilles d'une montre, vu du côté où l'anneau fait face.

Appuyez sur {{key:Ctrl}} (ou {{key:Alt}}) pendant la rotation pour tourner une **copie** et laisser l'original en place, comme avec Déplacer ; la pointe indique si la copie est active, et appuyer à nouveau sur la touche la désactive. Tapez `3x` juste après une copie tournée pour plusieurs copies autour du même centre.

Comme Déplacer, faire pivoter une partie d'une géométrie connectée tord les faces qui y sont attachées. Groupez d'abord les éléments pour les faire tourner entiers.

:::note
L'astuce indique que les touches fléchées choisissent l'axe de rotation, mais dans cette version elles font l'orbite de la vue avant le premier clic. Pour choisir l'axe, cliquez sur le centre d'une face orientée dans le sens voulu. Voir [Pas encore disponible](topic:not-built-yet).
:::

## Échelle

{{ui:Échelle}} ({{key:S}}) redimensionne la sélection. Sélectionnez d'abord ce que vous voulez redimensionner, puis appuyez sur {{key:S}} : de petits carrés (poignées) apparaissent sur les coins, les arêtes et les milieux des côtés de sa boîte.

### Étirer ou mettre à l'échelle avec les poignées

- Une poignée de **coin** met à l'échelle uniformément dans toutes les directions, autour du coin opposé.
- La poignée au milieu d'un **côté** étire uniquement dans cette direction, autour du côté opposé : rallongez une boîte sans la rendre plus haute.
- La poignée au milieu d'une **arête de boîte** étire dans les deux directions qui la traversent.
- Maintenez {{key:Ctrl}} en cliquant sur une poignée pour mettre à l'échelle autour du milieu de la boîte.

Cliquez sur une poignée, déplacez le pointeur, puis cliquez à nouveau ; ou cliquez sur la poignée et tapez un facteur (`2` double, `0.5` divise par deux), puis appuyez sur {{key:Enter}}. Pour donner à chaque direction son propre facteur, tapez-en trois, pour le rouge, le vert et le bleu : `2,1,0.5`. À l'intérieur d'un groupe ouvert, les directions sont celles du groupe.

### Mettre à l'échelle autour d'un point quelconque

Cliquez n'importe où ailleurs que sur une poignée pour mettre à l'échelle uniformément autour d'un point de votre choix. Cela prend trois clics :

1. Sélectionnez ce que vous voulez redimensionner. Si rien n'est sélectionné, Échelle prend l'élément sur lequel vous cliquez en premier.
2. Appuyez sur {{key:S}}.
3. Cliquez sur le point qui reste en place (pas sur une poignée), par exemple un coin inférieur.
4. Cliquez sur un point de référence. Sa distance au premier point compte comme 1×.
5. Déplacez le pointeur vers le premier point ou à l'opposé. Le facteur s'affiche dans la pointe et dans la zone de valeur ({{ui:Échelle}}).
6. Cliquez pour terminer, ou tapez un facteur et appuyez sur {{key:Enter}} : `2` double la taille, `0.5` la divise par deux.

### Mettre à une taille exacte

Pour donner à quelque chose une longueur exacte, calculez le facteur : nouvelle longueur divisée par longueur actuelle. Dans le mode à trois clics, la zone de valeur effectue des calculs, donc tapez `4.2/3.6` pour rendre un mur de 3,6 m long de 4,2 m. La zone de valeur d'une poignée n'accepte que des nombres simples : calculez d'abord le facteur (4,2 divisé par 3,6 vaut environ 1,1667). Sélectionnez d'abord l'arête pour lire sa longueur actuelle dans {{ui:Infos sur l'entité}}.

### Corriger un import à la mauvaise taille

Les fichiers OBJ n'ont pas d'unité, donc un modèle dessiné en millimètres arrive 1000 fois trop grand. Sélectionnez le groupe importé, appuyez sur {{key:S}}, cliquez sur une poignée de coin, puis tapez `0.001` et appuyez sur {{key:Enter}}. Pour un modèle dessiné en pouces, tapez `0.0254`.

## À savoir

- Mettre à l'échelle autour d'un point avec les trois clics est uniforme. Pour étirer dans une seule direction, utilisez une poignée de côté ou d'arête (voir plus haut).
- Mettre à l'échelle un groupe ou un composant modifie la copie que vous avez mise à l'échelle ; les autres copies d'un composant gardent leur taille.
- Appuyez sur {{key:Esc}} avant le dernier clic pour annuler.

## Mettre chacun à l'échelle

Lorsque quarante arbres, ailettes ou carreaux créés avec un réseau paraissent trop semblables, sélectionnez-les tous et ouvrez {{ui:Mettre à l'échelle chacun…}} (menu Outils, ou recherchez-le). Chaque groupe, composant ou solide fermé sélectionné est redimensionné autour de son propre point, et non autour d'un seul point pour toute la sélection.

1. Sélectionnez les objets. Les faces libres qui ne sont pas un solide fermé sont omises, et la boîte de dialogue indique combien.
2. Ouvrez {{ui:Mettre à l'échelle chacun…}} et choisissez le mode : {{ui:Le même facteur}}, {{ui:Facteur aléatoire entre deux valeurs}} ou {{ui:Dégradé}}. Un facteur peut être `1.2`, `120%` ou `+20%`.
3. Pour l'aléatoire, tapez les deux facteurs et une graine. La même graine donne toujours les mêmes tailles ; {{ui:Nouvelle graine}} en donne d'autres. Pour un dégradé, choisissez où il va : d'une extrémité de la sélection à l'autre, le long du rouge, du vert ou du bleu, ou en s'éloignant du milieu (le plus petit au centre).
4. Choisissez {{ui:Dans les trois directions}} ou {{ui:Hauteur seulement}}, et ce qui reste en place : le milieu de l'objet, le milieu de sa base (il reste posé sur le sol) ou son origine propre.
5. Les tailles s'affichent à mesure que vous modifiez les champs. {{ui:Annuler}} remet tout en place ; {{ui:Mettre à l'échelle chacun}} le conserve comme une seule étape d'annulation.

Un composant n'est redimensionné qu'à l'endroit où vous l'avez mis à l'échelle : ses autres placements et le composant lui-même restent tels quels. Un objet tourné est mis à l'échelle selon les axes du groupe ouvert, de sorte qu'il peut sortir cisaillé.

## Retourner

{{ui:Édition}} › {{ui:Plus}} › {{ui:Retourner le long du rouge}}, {{ui:Retourner le long du vert}} ou {{ui:Retourner le long du bleu}} effectue une symétrie de la sélection sur place, à travers le milieu de sa boîte : un escalier à main gauche devient un escalier à main droite. Les faces restent orientées vers l'extérieur, et un groupe ou un composant est symétrisé en entier (son contenu intérieur n'est pas réécrit).

{{ui:Copie retournée le long du rouge}} (et le vert, le bleu) laisse l'original en place et place une copie symétrique à côté, de l'autre côté de la boîte de la sélection : l'autre porte d'une paire, l'autre aile d'un bâtiment. La géométrie libre qui touche à cet endroit se joint à l'original, comme toute géométrie qui se touche ; créez d'abord l'original en groupe pour les garder séparés.

À l'intérieur d'un groupe ouvert, le rouge, le vert et le bleu sont les axes propres du groupe.
