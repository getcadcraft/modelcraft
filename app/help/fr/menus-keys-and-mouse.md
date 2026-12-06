---
title: Menus, touches et souris
summary: Choisissez un style de menu qui correspond au modeleur que vous connaissez déjà, donnez à n'importe quelle commande votre propre touche, déplacez des commandes entre les menus, et réglez ce que font la molette et les boutons central et droit de la souris.
keywords: style de menu, menus, barre de menus, barre d'outils, raccourcis clavier, touches de raccourci, touches, style de touches, jeu de touches, personnaliser, redéfinir, souris, molette, inverser, sens du zoom, bouton du milieu, bouton droit, orbite, panoramique, exporter, importer, changer, familier, pousser-tirer, modeleur
from: 6c4632ea
---

Les outils de ModelCraft sont les mêmes quelle que soit la façon dont vous les atteignez. Un **style de menu** décide de leur place à l'écran, de leur nom affiché et des touches qui les déclenchent. Choisissez-en un dans {{ui:Paramètres}} ({{key:Mod+,}}) › {{ui:ModelCraft}} › {{ui:Menus, touches et souris}} ; le changement est immédiat, et ce navigateur s'en souvient.

## Les styles

| Style | Ce que vous obtenez |
|---|---|
| {{ui:ModelCraft}} | La barre d'outils propre à ModelCraft (Fichier, Édition, Caméra, la liste Espace de travail, puis Dessiner, Modifier et Organiser) et ses touches à une lettre : {{key:L}} ligne, {{key:R}} rectangle, {{key:P}} pousser/tirer, {{key:M}} déplacer, {{key:Q}} rotation, {{key:S}} échelle, {{key:E}} gomme, {{key:O}} orbite. Le point de départ. |
| {{ui:Pousser-tirer}} | Une barre de menus (Fichier, Édition, Affichage, Caméra, Dessiner, Outils, Fenêtre) au-dessus d'une rangée des outils principaux, avec les mêmes touches à une lettre. |
| {{ui:Modeleur}} | Une barre de menus d'en-tête (Fichier, Édition, Affichage, Sélection, Ajouter, Objet, Maillage) et les touches des modeleurs de maillages : {{key:W}} sélectionner, {{key:G}} saisir, {{key:R}} rotation et {{key:S}} échelle de la sélection d'un coup ({{key:X}}, {{key:Y}} ou {{key:Z}} verrouille un axe pendant le déplacement), {{key:E}} pousser/tirer, {{key:B}} rectangle, {{key:X}} supprimer, {{key:A}} tout sélectionner, {{key:Alt+A}} rien, {{key:Shift+D}} dupliquer, {{key:Mod+G}} grouper, {{key:H}} masquer. Le bouton du milieu fait l'orbite ; {{key:Shift}} et le bouton du milieu font le panoramique, {{key:Mod}} et le bouton du milieu font le zoom ; le bouton droit annule ce que fait un outil. |
| {{ui:Débutant}} | Un ruban dont l'onglet {{ui:Créer}} comporte quelques gros boutons : formes à déposer, trous, déplacer, tourner et dimensionner, aligner, {{ui:Groupe}} (les trous découpent les formes) et la vérification d'impression 3D ; tous les autres outils se trouvent dans l'onglet {{ui:Autres outils}}. Le bouton droit fait l'orbite, le bouton du milieu le panoramique. Voir [Le style Débutant](topic:beginner). |

Le style de touches que vous connaissez peut-être depuis {{ui:Touches}} en bas à droite de la vue, et depuis {{ui:Édition}} › {{ui:Plus}}, est le même choix : sélectionner les touches du modeleur choisit le style {{ui:Modeleur}}, et choisir les touches pousser-tirer quitte ce style pour le style {{ui:ModelCraft}}. Si vous aviez choisi les touches du modeleur dans une version antérieure, ModelCraft s'ouvre une fois, de lui-même, dans le style {{ui:Modeleur}}.

:::tip
Une touche qui appartient aux touches pousser-tirer mais que votre style affecte à une autre commande ne fait rien, et la ligne d'état indique où sa commande est passée (« Dans Modeleur, Pousser/tirer est E »). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} et les flèches gardent toujours leur sens, les chiffres vont toujours à la zone de valeur, et pendant qu'un outil déplace quelque chose, ses propres touches l'emportent.
:::

## Personnaliser

1. Choisissez le style le plus proche de ce que vous voulez, puis cliquez sur {{ui:Personnaliser…}}.
2. Dans {{ui:Touches et menus}}, trouvez une commande (la zone de recherche aide). {{ui:Ajouter une touche}}, puis appuyez sur la touche. Cliquez sur une touche pour la retirer.
3. Avec une barre de menus, {{ui:Emplacement}} déplace la commande vers un autre menu, ou vers {{ui:Touches seulement}}.
4. Dans {{ui:Souris}}, réglez la molette et ce que font les boutons dans la vue 3D.
5. Donnez-lui un nom et cliquez sur {{ui:Enregistrer}}.

Enregistrer un style intégré crée votre propre copie (« Mon Modeleur ») ; le style intégré, lui, ne change jamais. Votre copie lit les touches comme le style dont elle est issue : une copie faite à partir de {{ui:Modeleur}} garde les touches saisir, rotation et échelle fonctionnelles immédiatement.

## Souris

- **Molette de souris** : {{ui:Faire défiler vers le haut zoome en avant}} (au départ) ou {{ui:Faire défiler vers le haut zoome en arrière}}, et la vitesse. Un pincement sur pavé tactile zoome toujours dans le sens du mouvement de vos doigts.
- **Glisser dans la vue 3D** : {{ui:Propre à chaque vue}} conserve les boutons de ModelCraft (le bouton du milieu fait l'orbite, le bouton droit ou {{key:Shift}} avec le bouton du milieu fait le panoramique). Vous pouvez aussi régler les boutons du milieu et droit sur orbite, panoramique, zoom ou rien ; {{key:Shift}} avec le bouton permute orbite et panoramique. Le bouton gauche appartient toujours à l'outil en cours.
- **Pavés tactiles** : {{ui:Paramètres}} › {{ui:ModelCraft}} › {{ui:Défilement}} décide toujours si deux doigts font l'orbite (pavé tactile) ou le zoom (souris). Voir [Orbite, panoramique et zoom](topic:orbit-pan-zoom).

## Emporter vos réglages

{{ui:Exporter}} enregistre le style utilisé dans un petit fichier `.ccinput.json` ; {{ui:Importer…}} en ajoute un, depuis un autre ordinateur ou depuis un collègue. Un fichier importé ne peut pointer que vers les commandes propres à ModelCraft : tout le reste est omis et compté dans la ligne d'état. {{ui:Supprimer ce style}} supprime un style à vous.

:::note
Ces réglages restent dans ce navigateur. {{ui:Utiliser ce style dans toutes les applications}} sous les cartes de style fait que chaque application s'ouvre dans son style correspondant : {{ui:Pousser-tirer}} va avec les styles à barre de menus des autres applications. {{ui:Modeleur}} n'a pas d'équivalent dans les autres applications, il reste donc un choix propre à ModelCraft.
:::

Liens : [Raccourcis clavier et actions de la souris](topic:keyboard) · [Paramètres de ModelCraft](topic:settings) · [Venir d'autres modeleurs](topic:coming-from)
