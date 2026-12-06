---
title: Déplacer, copier et créer des réseaux
summary: Déplacer des éléments en cliquant ou par une distance exacte, les copier avec une touche de modification, et créer une rangée de copies régulièrement espacées.
keywords: déplacer, copier, dupliquer, réseau, rangée, espacement, diviser, décaler, étirer, colonnes, répéter, copie multiple, disperser, aléatoire, graine, tournesol, spirale, répartir
from: 295e569e
---

{{ui:Déplacer}} ({{key:M}}) déplace ce qui est sélectionné d'un point à un autre. En maintenant une touche de modification, l'élément devient une copie, et après une copie vous pouvez taper combien d'autres vous voulez.

## Déplacer quelque chose

1. Sélectionnez ce que vous voulez déplacer (voir [Sélectionner des éléments](topic:select)). Si rien n'est sélectionné, Déplacer prend l'élément sur lequel vous cliquez.
2. Appuyez sur {{key:M}}.
3. Cliquez sur un point de départ. Choisissez un point significatif, comme un coin : ce point ira exactement là où vous cliquerez ensuite.
4. Déplacez le pointeur. La sélection suit. Elle s'accroche aux points, aux arêtes et aux directions rouge, verte et bleue, comme le fait une ligne.
5. Cliquez à l'endroit où doit aller le point, ou tapez une distance et appuyez sur {{key:Enter}}.

   La astuce de la barre d'état revient à « Cliquez sur un point de départ… » pour le déplacement suivant.

Une distance tapée va dans la direction vers laquelle vous pointez. Vous pouvez aussi taper un décalage exact, `<2m,0,0>` (2 m le long du rouge), ou une destination exacte pour le point choisi, `[0,0,0]` (l'origine). Voir [Saisir des tailles exactes](topic:value-box).

Pour ne déplacer que selon un axe, appuyez sur une touche fléchée après le premier clic : {{key:Right}} verrouille sur le rouge, {{key:Left}} sur le vert, {{key:Up}} sur le bleu. Appuyez de nouveau sur la même flèche pour déverrouiller.

## Déplacer une partie d'une forme l'étire

La géométrie qui n'est pas groupée est connectée. Si vous sélectionnez une face ou quelques arêtes et les déplacez, les faces qui y sont attachées s'étirent pour suivre. Déplacez la face supérieure d'une boîte sur le côté, et la boîte s'incline ; déplacez une arête du toit, et la pente du toit change. Les faces qui ne peuvent plus rester planes se plient en triangles.

Pour déplacer un objet entier sans l'étirer, sélectionnez-le d'abord en entier (triple-clic), ou mieux, faites-en un groupe ou un composant (voir [Groupes et composants](topic:groups-components)).

## Copier quelque chose

1. Sélectionnez ce que vous voulez copier.
2. Appuyez sur {{key:M}}.
3. Maintenez {{key:Ctrl}} (ou {{key:Alt}}) et cliquez sur le point de départ. Sur Mac, {{key:Mod}} ou {{key:Alt}} fait la même chose. L'astuce indique « Ctrl déplace à la place », ce qui signifie que vous copiez.

   Vous pouvez aussi appuyer puis relâcher {{key:Ctrl}} ou {{key:Alt}} après le premier clic pour basculer entre déplacer et copier.

4. Cliquez à l'endroit où doit aller la copie, ou tapez une distance et appuyez sur {{key:Enter}}.

   L'original reste à sa place, et la copie est sélectionnée.

## Copier, couper, coller et dupliquer

- {{key:Mod+C}} copie la sélection, {{key:Mod+X}} la coupe (copie puis efface), {{ui:Copier}} et {{ui:Coller}} sont aussi des boutons du groupe {{ui:Édition}} de la barre d'outils, et {{ui:Plus}} à côté contient couper, coller à la même position et dupliquer.
- {{key:Mod+V}} colle : un contour de la copie suit le pointeur, en s'accrochant comme tout outil, et un clic la pose avec son coin le plus bas à cet endroit. {{key:Esc}} annule.
- {{key:Mod+Shift+V}} colle à la même position, exactement là d'où la copie provient — utile pour placer quelque chose dans un groupe que vous avez ouvert.
- {{key:Mod+D}} ({{key:Shift+D}} dans le style Modeleur) duplique : une copie est créée et suit aussitôt le pointeur ; cliquez pour la poser, tapez une distance, ou appuyez sur {{key:Esc}} pour la lâcher. Juste après, tapez `3x` pour plusieurs copies à la suite.

Un groupe collé devient un nouveau groupe. Un composant collé est un autre placement du même composant, de sorte que modifier l'un les change tous. Les copies se collent aussi dans un autre onglet ModelCraft de ce navigateur (elles y arrivent comme nouvelles définitions).

## Une rangée de copies

Juste après une copie, tant que {{ui:Déplacer}} reste l'outil :

- Tapez `3x` (ou `*3`) puis appuyez sur {{key:Enter}} pour trois copies à la suite, chacune à l'espacement de la première copie. Vous obtenez trois nouvelles copies en plus de l'original.
- Tapez `/3` puis appuyez sur {{key:Enter}} pour diviser à la place : trois copies réparties également entre l'original et l'endroit où vous avez mis la première copie, la dernière à cet endroit. Utilisez ceci pour remplir un intervalle : placez une copie à l'extrémité éloignée, puis divisez.

Vous pouvez taper un autre nombre tout de suite après : `5x` remplace la rangée `3x`. L'astuce le rappelle : « Copié. Tapez 3x pour plus de copies à la suite, ou /3 pour diviser la distance. »

### Exemple : des colonnes tous les 6 mètres

1. Créez une colonne et faites-en un composant ({{key:G}}), pour que toutes les copies changent ensemble plus tard.
2. Appuyez sur {{key:M}}, maintenez {{key:Ctrl}} et cliquez sur le coin de la base de la colonne.
3. Déplacez-vous le long de l'axe rouge et tapez `6m`, puis {{key:Enter}}.
4. Tapez `4x` puis {{key:Enter}}. Vous avez cinq colonnes, espacées de 6 m.

Un réseau de copies identiques peut être rendu différent : sélectionnez-les toutes et utilisez {{ui:Mettre à l'échelle chacun…}} (voir Tourner et mettre à l'échelle) pour redimensionner chacune autour de son propre milieu, au hasard ou en dégradé.

## Disperser des copies

Un galet, un plot ou une petite plante, et vous voulez deux cents d'entre eux répartis sur une surface, et non en rangées. Faites de l'objet un groupe ou un composant, sélectionnez les faces sur lesquelles il doit reposer (ou ne sélectionnez rien), et choisissez {{ui:Disperser des copies…}} (menus Édition et Objet). La fenêtre liste les groupes et composants du groupe que vous modifiez : cochez ceux à copier, et donnez à chacun un poids (les poids 3 et 1 donnent environ trois copies du premier pour une du second). Les éléments que vous aviez sélectionnés sont déjà cochés. Les faces sélectionnées forment la zone ; sans sélection, les copies se posent au sol, sur un cercle ou un rectangle autour de l'origine propre du groupe.

Trois dispositions :

- **Aléatoire** : les emplacements sont choisis au hasard dans la zone, avec davantage sur les grandes faces. Indiquez un nombre de copies, ou de copies par mètre carré, et une distance minimale si aucune ne peut être plus proche. Si la zone n'a pas la place, la fenêtre indique combien n'ont pas pu être placées.
- **Tournesol** : le motif d'une tête de graines. La copie numéro k se place à k × 137,5° et à une distance de espacement × √k du milieu de la zone ; les copies qui tomberaient hors des faces sont omises, et la fenêtre indique combien.
- **Spirale** : des copies le long d'une spirale avec un nombre de tours, d'un rayon à un autre, espacées d'un pas (la distance droite entre voisines). Avec une montée par tour, la spirale s'élève dans l'air ; avec une montée de 0, les copies sont déposées sur les faces.

**Essayez.** Dessinez une face carrée de 2 m et un petit cône, et faites du cône un groupe. Sélectionnez la face carrée et choisissez {{ui:Disperser des copies…}}. Cochez le cône, choisissez Aléatoire, réglez le nombre à 50, la distance minimale à 100 mm, la graine à 7, et validez avec OK : cinquante cônes se posent sur la face, aucun à moins de 100 mm d'un autre, et un {{ui:Annuler}} les retire tous. Recommencez avec la graine 7 pour les mêmes emplacements, ou la graine 8 pour d'autres. Puis choisissez Tournesol avec 200 copies et un espacement de 60 mm pour le motif de tête de graines autour du milieu de la face. Sur une face plus petite, la fenêtre indique combien tomberaient hors de la face avant que vous ne validiez.

**Graine.** Les emplacements et les différences viennent d'un nombre, la graine. La même graine et les mêmes réglages donnent le même résultat, de sorte que vous pouvez y revenir ; {{ui:Nouvelle graine}} en choisit une autre. Les emplacements et les variations ont des flux séparés : modifier la plage de tailles ou la rotation ne déplace aucune copie.

**Comment chaque copie diffère.** Un facteur de taille entre deux nombres, une rotation autour de son axe vertical propre (jusqu'à l'angle donné dans les deux sens), une inclinaison jusqu'à un angle, et « plus grand vers l'extérieur » pour agrandir (ou réduire) les copies en s'éloignant du milieu. Les copies sont posées d'équerre sur la face ; cochez Vertical pour les dresser le long de la verticale même sur une face en pente.

La fenêtre calcule « n copies » à chaque modification sans rien construire. Au-delà de 5000, elle avertit ; au-delà de 20000, elle refuse et indique le nombre. OK crée un seul nouveau groupe qui contient les copies, en une seule étape d'annulation, et le sélectionne. {{ui:Disperser à nouveau}} prend une nouvelle graine et remplace le groupe qu'il vient de créer (là encore une étape d'annulation chacun). Un groupe que vous copiez est d'abord transformé en composant, de sorte que les copies sont des instances d'une seule définition et que le fichier reste léger ; l'original reste à sa place.

Ce n'est pas la même chose que la dispersion de la vue en direct, qui ne dessine que des plantes, rochers et personnes de la bibliothèque dans la vue en direct : voir [Disperser des plantes, rochers et personnes](topic:live-view#scatter-plants-rocks-and-people). Disperser des copies crée de vraies copies dans le modèle.

Non réalisé : les formes ramifiées comme les arbres et les coraux, les touffes, la dispersion le long d'une courbe tracée, les copies qui évitent d'autres objets, un champ de bruit à partir d'une image. Les faces sont prises dans le groupe que vous modifiez ; les faces d'un groupe que vous n'avez pas ouvert ne sont pas utilisées.

## À savoir

- Appuyez sur {{key:Esc}} avant le second clic pour annuler ; tout revient à sa place.
- Déplacer fonctionne à l'intérieur du groupe que vous modifiez. Pour déplacer un groupe entier, fermez-le d'abord et sélectionnez-le depuis l'extérieur.
- Avec {{ui:Collision}} activé (en bas à droite, et dans [Paramètres de ModelCraft](topic:settings#solids-stop-where-they-touch)), un déplacement s'arrête là où la sélection touche un autre solide au lieu de le traverser. Cliquez sur {{ui:Collision}} pour la désactiver pour un déplacement qui doit traverser.
- Pour placer une copie à l'intérieur d'un autre groupe : copiez-la, ouvrez l'autre groupe, puis collez ({{key:Mod+Shift+V}} la garde à la même place).
