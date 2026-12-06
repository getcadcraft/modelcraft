---
title: Enregistrer des vues comme scènes
summary: Enregistrer une caméra et un style comme scène, la mettre à jour et la renommer, et passer d'une scène à l'autre ou les lire en boucle pour présenter un projet.
keywords: scène, vue, vue enregistrée, caméra, présentation, animation, lecture, diaporama, page précédente, page suivante, onglets, parcours
from: d8fbfd3e
---

Une **scène** mémorise une position de caméra, un style et ce qui est masqué : d'où vous regardez, perspective ou parallèle, le style des faces, les arêtes, les réglages du soleil, les groupes masqués, les étiquettes désactivées et le plan de coupe. Les scènes sont enregistrées dans le fichier `.modelcraft`.

## Ajouter une scène

1. Réglez la vue : orbitez, zoomez, choisissez un style, réglez le soleil.
2. Dans le panneau {{ui:Scènes}} à droite, cliquez sur {{ui:Ajouter une scène}}.

   La scène apparaît dans la liste, nommée « Scène 1 », « Scène 2 » et ainsi de suite, et sous forme d'onglet en haut de la vue 3D. La barre d'état indique « Scène 1 enregistrée : cette caméra, ce style et ce qui est masqué. »

## Aller à une scène

- Cliquez sur son onglet au-dessus de la vue 3D, ou sur son nom dans la liste {{ui:Scènes}}.
- Ou appuyez sur {{key:PageDown}} pour la scène suivante et {{key:PageUp}} pour la précédente. {{ui:Suivante}} et {{ui:Précédente}} sous la liste font la même chose.

La caméra glisse jusqu'à la scène en un peu plus d'une demi-seconde. Si votre ordinateur est réglé pour réduire les animations, elle y saute directement.

## Modifier, renommer ou supprimer une scène

Chaque scène de la liste a trois petits boutons après son nom :

- **Mettre à jour** (les flèches circulaires) : enregistre la caméra, le style et ce qui est masqué actuels dans cette scène. « Scène 2 mise à jour. »
- **Renommer** (le crayon) : ouvre une boîte de dialogue « Renommer la scène ». Tapez le nouveau nom et cliquez sur {{ui:Enregistrer}}.
- **Supprimer** (la corbeille) : retire la scène. « Scène 2 supprimée. Ctrl+Z la rétablit. »

Ajouter, mettre à jour, renommer et supprimer des scènes sont des étapes d'annulation, comme les modifications du modèle.

Une scène créée avec [Caler sur une photo](topic:match-photo) contient aussi une photographie derrière le modèle. La choisir la fait réapparaître ; orbiter la masque.

## Verrouiller la caméra d'une scène

Lorsque vous faites le rendu de la même vue à maintes reprises pendant que le projet évolue, verrouillez la caméra de cette scène pour que la vue ne bouge jamais par accident.

1. Dans la liste {{ui:Scènes}}, cliquez sur le bouton **verrou** (le cadenas ouvert) après le nom de la scène. Il se ferme, et l'onglet de la scène au-dessus de la vue 3D montre un petit cadenas. La barre d'état indique « Scène 2 : caméra verrouillée. »
2. Allez à la scène chaque fois que vous voulez faire un rendu : la caméra revient exactement à la vue enregistrée, de sorte que les images faites à partir d'elle s'alignent sur les précédentes.

Pendant que la caméra est verrouillée, **Mettre à jour** enregistre toujours le style et ce qui est masqué dans la scène, mais la caméra reste où elle était, même si vous avez orbité ailleurs. Cliquez à nouveau sur le cadenas pour le déverrouiller ; Mettre à jour enregistre alors de nouveau la vue actuelle. Verrouiller et déverrouiller sont des étapes d'annulation, et le verrou est enregistré dans le fichier `.modelcraft`.

## Présenter

1. Ajoutez deux scènes ou plus.
2. Cliquez sur {{ui:Lecture}} sous la liste. ModelCraft passe à la scène suivante toutes les quelques secondes, et revient à la première après la dernière.
3. Cliquez sur {{ui:Arrêter}} (le même bouton) ou appuyez sur {{key:Esc}} pour arrêter.

Pour une étude du soleil, ajoutez une scène par heure en ne changeant que {{ui:Heure}}, puis lancez la lecture. Voir [Styles et ombres du soleil](topic:styles-shadows#a-sun-study).

Pour présenter sans les barres, appuyez deux fois sur {{key:Ctrl+Shift+F}} : plein écran, puis plein écran avec les barres masquées. Les onglets de scènes restent au-dessus de la vue.

## Ce que montre une scène

Une scène mémorise ce qui était masqué au moment de l'enregistrement : les groupes et composants que vous avez [masqués](topic:hide-isolate), les [étiquettes](topic:tags) que vous avez désactivées, et les plans de coupe [actifs](topic:sections). Aller à la scène masque et affiche de nouveau ces éléments. Ainsi, une scène peut montrer toute la maison, la suivante la maison sans l'étiquette du toit, la suivante une coupe à travers elle.

Les faces et arêtes libres masquées ne font pas partie des scènes. Aller à une scène ne crée pas d'étape d'annulation. Les scènes enregistrées par une version antérieure de ModelCraft laissent ce qui est masqué tel quel ; cliquez sur Mettre à jour pour l'enregistrer dedans.

## Exporter une animation

{{ui:Exporter une animation}}, sous la liste, parcourt les scènes de la première à la dernière, en déplaçant la caméra en douceur entre elles, et enregistre le film sous forme de vidéo **WebM** (deux secondes de déplacement et une courte pause par scène). Elle enregistre la vue telle que vous la voyez, à sa taille à l'écran, en [vue de présentation](topic:styles-shadows#presentation-view) (sans axes, guides ni sélection). Appuyez sur {{key:Esc}} ou cliquez à nouveau sur le bouton pour arrêter sans enregistrer. Le WebM se lit dans les navigateurs et VLC, et les éditeurs vidéo le convertissent.

Pour une visite rendue (ciel, soleil, ombres, matériaux) à la taille de votre choix, utilisez plutôt {{ui:Rendu vidéo…}} : sans clés d'animation, il prend les scènes, dans l'ordre, comme trajectoire de la caméra. Voir [Animer la caméra et les objets](topic:animation).

## À savoir

- Changer le style ou déplacer la caméra après être allé à une scène ne modifie pas la scène tant que vous ne cliquez pas sur Mettre à jour.
- Les scènes ne sont pas exportées vers Collada, OBJ, glTF, STL ou IFC.
