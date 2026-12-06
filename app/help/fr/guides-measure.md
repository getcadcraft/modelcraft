---
title: Mesurer et placer des guides
summary: Lire des longueurs et des surfaces, mesurer entre deux points avec le mètre ruban, et tracer des lignes et des points de guidage sur lesquels dessiner.
keywords: mesurer, mètre ruban, rapporteur, angle, guide incliné, guide, ligne de guidage, ligne de construction, distance, cote, longueur, surface, décalage, implantation, point de guidage
from: 0aa9ea92
---

## Lire des tailles sans mesurer

Sélectionnez quelque chose et regardez {{ui:Infos sur l'entité}} :

- Une arête affiche sa **longueur**.
- Une face affiche sa **surface** et le nombre de trous qu'elle contient.
- Plusieurs faces affichent leur **surface totale**.
- Un groupe ou un composant affiche sa **taille** (largeur × profondeur × hauteur de la boîte qui l'entoure) et, s'il s'agit d'un solide fermé, son **volume**.
- Sans rien de sélectionné, {{ui:Infos sur l'entité}} affiche la taille du modèle entier.

Les longueurs et les surfaces utilisent l'unité choisie dans le sélecteur en bas à droite. Un modèle en millimètres affiche les surfaces de 0,01 m² et plus en mètres carrés (une pièce de 4 × 3 m indique « 12 m² »).

Pendant que vous dessinez, la zone de valeur affiche en direct la longueur, la taille, le rayon ou la distance, de sorte que vous mesurez rarement après coup.

Pour changer une taille après avoir dessiné, sélectionnez une arête ou un groupe et retapez sa longueur ou sa taille dans {{ui:Infos sur l'entité}}. Ou placez une [cote](topic:dimensions) et tapez-y une nouvelle longueur.

## Mesurer entre deux points

1. Appuyez sur {{key:T}} pour le {{ui:Mètre ruban}}.
2. Cliquez sur un point : un coin, un milieu, un point sur une face, ou le sol. (Cliquer sur une arête fait autre chose ; voir plus bas.)
3. Déplacez-vous jusqu'au second point. La pointe et la zone de valeur ({{ui:Longueur}}) affichent la distance. Elle s'accroche aux points et aux directions rouge, verte et bleue.
4. Cliquez. La barre d'état indique « Mesuré 4' 6". » et un **point de guidage** est laissé au second point.

Pour laisser le point de guidage à une distance exacte, tapez-la après le premier clic et appuyez sur {{key:Enter}} : il se place dans la direction vers laquelle vous pointez.

## Placer une ligne de guidage

Une ligne de guidage est une ligne en tirets infinie, parallèle à une arête, à une distance que vous choisissez. Utilisez les guides pour tracer un retrait, une hauteur d'étage, ou l'endroit où commence une fenêtre.

1. Appuyez sur {{key:T}}.
2. Cliquez sur une **arête** (pas sur son extrémité). La pointe indique « Sur l'arête ».
3. Éloignez-vous de l'arête, du côté où doit aller le guide. Une ligne en tirets suit, parallèle à l'arête, et la zone de valeur ({{ui:Décaler}}) indique la distance.
4. Cliquez, ou tapez le décalage et appuyez sur {{key:Enter}} : `1.5m`, `5'`.

   La barre d'état indique « Ligne de guidage à 1,5 m de l'arête. »

Commencer sur une ligne de guidage existante crée un autre guide parallèle à celle-ci, de sorte que vous pouvez étendre une grille à partir d'un guide.

Si vous tapez un décalage sans vous être d'abord éloigné de l'arête, ModelCraft ne peut pas savoir de quel côté vous voulez aller : « Éloignez-vous d'abord de l'arête pour indiquer le côté. »

## Un guide en angle : Rapporteur

1. Cliquez sur {{ui:Rapporteur}} dans le groupe {{ui:Modifier}}.
2. Cliquez sur le centre : le point que traverse le guide. Sur une face, le rapporteur se couche sur cette face ; ailleurs, il est à plat. Après ce clic, {{key:Right}}, {{key:Left}} ou {{key:Up}} le dressent à angle droit par rapport au rouge, au vert ou au bleu (appuyez à nouveau pour annuler).
3. Cliquez sur un point qui fixe 0°, par exemple le long d'une arête.
4. Déplacez-vous jusqu'à l'angle voulu et cliquez : il s'accroche par pas de 15°. Ou tapez l'angle en degrés, par exemple `22.5`, et appuyez sur {{key:Enter}} ; le guide va du côté où se trouve le pointeur.

La ligne de guidage passe par le centre sous cet angle. Dessinez le long avec {{ui:Ligne}} pour une pente de toit, un chanfrein ou un mur oblique.

## Dessiner par rapport aux guides

Les outils de dessin s'accrochent aux lignes de guidage (« Sur le guide ») et aux points de guidage (« Point de guidage »), ainsi qu'à l'endroit où une ligne de guidage croise une direction d'axe. Commencez un rectangle là où deux guides se croisent pour le placer exactement.

## Supprimer des guides

- Un seul guide : cliquez dessus avec {{ui:Sélectionner}} et appuyez sur {{key:Delete}}, ou cliquez dessus avec la {{ui:Gomme}}.
- Tous les guides : sans rien de sélectionné, cliquez sur {{ui:Supprimer tous les guides}} dans {{ui:Infos sur l'entité}}.

Les guides sont enregistrés dans le fichier `.modelcraft`. Ils ne sont exportés dans aucun format.

## Images de référence

Pour régler plutôt la caméra 3D sur une photographie (pour que les axes du modèle se superposent à la photo), utilisez [Caler sur une photo](topic:match-photo).

{{ui:Vues}} › {{ui:Images de référence…}} ouvre une section dans le panneau latéral pour les images sur lesquelles vous voulez dessiner : une photo, un plan numérisé, une esquisse. Choisissez d'abord le plan ({{ui:Sol}}, {{ui:Mur de face}}, {{ui:Mur de droite}}, ou {{ui:Face sélectionnée}} après avoir sélectionné une face), puis {{ui:Ajouter une image…}} (PNG, JPEG ou WebP ; une grande image est réduite à 2048 pixels sur son plus grand côté).

- **Conservée dans le fichier, pas dans le modèle.** L'image est enregistrée avec le modèle, mais elle n'est jamais un solide ni une face, jamais accrochée ni sélectionnée, et jamais présente dans un export ou un rendu. Une image de la vue (une capture d'écran que vous enregistrez) montre ce qui est à l'écran, images comprises ; masquez-les donc d'abord si vous ne voulez pas qu'elles y figurent.
- **Transparence, masquer, verrouiller.** Le curseur règle la transparence ; {{ui:Masquer}} arrête de la dessiner ; {{ui:Verrouiller}} empêche {{ui:Déplacer}}, {{ui:Échelle}}, les modifications tapées et les retournements jusqu'à son déverrouillage.
- **Largeur, rotation, retournement.** Tapez sa largeur (dans l'unité du modèle) ou un angle, ou utilisez {{ui:Pivoter de 90}}, {{ui:Retourner gauche-droite}} et {{ui:Retourner haut-bas}}. {{ui:Placer sur :}} la déplace vers un autre plan.
- **Déplacer.** Cliquez sur un point de l'image, puis cliquez à l'endroit où elle doit aller.
- **Mettre à l'échelle.** Cliquez sur deux points de l'image dont vous connaissez la distance réelle, puis tapez cette distance (par exemple `12 m`). L'image grandit ou rétrécit autour du premier point, de sorte que les deux points soient exactement à cette distance.
- **Redresser.** Pour une photo prise en biais : cliquez sur les quatre coins de quelque chose de taille connue dans la photo (haut gauche, haut droit, bas droit, bas gauche), puis tapez sa taille sous la forme `6 m x 4 m`. L'image est redessinée comme vue de face, 6 m de large, et placée à l'endroit où vous avez cliqué. Les coins qui se croisent ou sont alignés sont refusés. La photo d'origine n'est pas conservée : {{ui:Annuler la modification de l'image}} la rétablit.

Le panneau a son propre Annuler et Rétablir (30 étapes), distincts de ceux du modèle.
