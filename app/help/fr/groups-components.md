---
title: Groupes et composants
summary: Empêcher les objets de se coller les uns aux autres, modifier une copie pour changer toutes les autres, et utiliser les panneaux Arborescence et Composants.
keywords: groupe, composant, créer un groupe, créer un composant, décomposer, rendre unique, arborescence, instances, copies, bloc, imbriqué, modifier un groupe, placer
from: 72a6b6ce
---

La géométrie libre dans ModelCraft colle : les lignes qui se touchent se coupent mutuellement, et les faces qui partagent une arête se déplacent ensemble. C'est ce qui rend le dessin sur les faces possible, mais cela signifie aussi qu'une boîte dessinée contre une autre fusionne avec elle. Les **groupes** et les **composants** gardent les choses séparées.

- Un **groupe** enveloppe une géométrie pour qu'elle se comporte comme un seul objet. Rien à l'extérieur ne peut s'y coller.
- Un **composant** est un groupe qui peut être placé plusieurs fois. Toutes les copies partagent le même contenu : modifiez-en une et elles changent toutes. Utilisez les composants pour tout ce qui se répète : fenêtres, colonnes, bureaux, arbres.

## Créer un groupe ou un composant

1. Sélectionnez la géométrie. Un triple-clic sur une face sélectionne tout l'objet connecté ; un glissement de fenêtre sélectionne tout ce qui est dans le cadre.
2. Appuyez sur {{key:Shift+G}} pour un groupe, ou {{key:G}} pour un composant. Vous pouvez aussi cliquer sur {{ui:Groupe}} ou {{ui:Composant}} dans le groupe {{ui:Organiser}} de la barre d'outils, ou sur {{ui:Créer un groupe (Maj+G)}} ou {{ui:Créer un composant (G)}} dans {{ui:Infos sur l'entité}}.

   La barre d'état indique « Groupé en Group#1. » ou « Composant Component#1 créé. », le nouvel objet est sélectionné, et il apparaît dans l'{{ui:Arborescence}}.

3. Pour le nommer, tapez un nom dans le champ {{ui:Nom}} de {{ui:Infos sur l'entité}} et appuyez sur {{key:Enter}} ou cliquez ailleurs.

Sélectionner une face amène ses arêtes avec elle. Si rien n'est sélectionné, la barre d'état indique « Sélectionnez d'abord de la géométrie (tracez une fenêtre, ou triple-cliquez pour tout sélectionner de ce qui est connecté). »

Vous pouvez aussi grouper des groupes : sélectionnez plusieurs groupes et appuyez sur {{key:Shift+G}}. L'{{ui:Arborescence}} montre l'imbrication.

:::note
Les lettres des touches correspondent aux réglages par défaut de SketchUp : {{key:G}} crée un composant, {{key:Shift+G}} un groupe.
:::

## Modifier à l'intérieur d'un groupe ou d'un composant

1. Double-cliquez dessus (dans la vue ou dans l'{{ui:Arborescence}}), ou sélectionnez-le et cliquez sur {{ui:Édition}} dans {{ui:Infos sur l'entité}}.

   Le reste du modèle s'estompe, les axes se déplacent vers les axes propres du groupe, et l'{{ui:Arborescence}} affiche « Modification : Modèle › Group#1 ». La barre d'état indique « Modification de Group#1. {{key:Esc}} ou double-clic à l'extérieur la ferme. »

2. Dessinez, poussez-tirez, déplacez et effacez comme d'habitude. Tout ce que vous faites reste à l'intérieur du groupe.
3. Pour le fermer : appuyez sur {{key:Esc}} (deux fois si quelque chose est sélectionné), double-cliquez sur un espace vide, ou cliquez sur {{ui:Fermer le groupe}} dans l'{{ui:Arborescence}}.

Pendant qu'un composant est ouvert, chaque copie change au fur et à mesure de votre travail.

## Placer d'autres copies d'un composant

- Copiez-le avec {{ui:Déplacer}} et {{key:Ctrl}} (voir [Déplacer et copier](topic:move-copy)). Chaque copie est un autre placement du même composant.
- Ou cliquez sur {{ui:Placer}} à côté de lui dans le panneau {{ui:Composants}}, puis cliquez à l'endroit voulu. Son origine, le coin le plus bas de la boîte autour de ce que vous aviez sélectionné à sa création, se place là où vous cliquez. L'outil revient ensuite à {{ui:Sélectionner}}.

{{ui:Composants}} indique combien de copies sont placées (« 4× »), et l'{{ui:Arborescence}} affiche le nombre après le nom.

## Trouver chaque copie

Pour voir combien de fois un composant est placé, et sélectionner chaque copie, ouvrez **Infos sur le modèle**, puis **Taille**, choisissez la boîte du composant et appuyez sur **Où utilisé**. Les copies sont sélectionnées dans le modèle, et la ligne d'état donne le nombre.

## Réorganiser dans l'Arborescence

Faites glisser une ligne dans l'{{ui:Arborescence}} pour changer son appartenance. Rien ne bouge dans la vue : un groupe garde sa place dans le modèle.

- **Dans un groupe :** déposez-le au milieu de la ligne d'un groupe (la ligne prend un contour en pointillés). Il entre à l'intérieur, en dernier.
- **Dans un autre ordre :** déposez-le sur le bord supérieur ou inférieur d'une ligne (une ligne l'indique). Il se place juste avant ou après cette ligne, à l'intérieur du même groupe que cette ligne ; cela permet donc aussi de le mettre dans un groupe à un endroit choisi.
- **Vers le premier niveau :** déposez-le sur l'en-tête de l'{{ui:Arborescence}}. Il va en dernier.

Chaque dépôt est une étape : {{key:Mod+Z}} le remet en place. {{key:Esc}} pendant un glissement n'annule rien. Un groupe ne peut pas se placer dans lui-même ni dans un groupe qu'il contient. Le glissement est désactivé lorsque {{ui:Chercher par nom}} contient du texte.

Le choix de tri au-dessus de la liste peut regrouper un niveau par étiquette, avec un en-tête par étiquette ; voir [Étiquettes](topic:tags).

:::touch
Maintenez le doigt sur une ligne un instant, puis faites-la glisser. Un balayage rapide fait défiler la liste à la place.
:::

## Rendre une copie différente

Sélectionnez la copie et cliquez sur {{ui:Rendre unique}} dans {{ui:Infos sur l'entité}} (affiché lorsque le composant est placé plus d'une fois). Cette copie reçoit sa propre définition, nommée comme l'original avec un nouveau numéro. Modifiez-la sans toucher aux autres.

## Transformer un groupe en composant

Sélectionnez le groupe et cliquez sur {{ui:Créer un composant}} dans {{ui:Infos sur l'entité}}. Il reçoit un nouveau nom, par exemple Component#2, même si vous avez nommé le groupe ; retapez le nom dans {{ui:Nom}}.

## Décomposer

Sélectionnez un groupe ou un composant et cliquez sur {{ui:Décomposer}} (dans la barre d'outils ou dans {{ui:Infos sur l'entité}}). Son contenu devient géométrie libre à sa place, et colle à ce qu'il touche. Les groupes qu'il contient restent des groupes.

## Solide et volume

Lorsque vous sélectionnez un groupe ou un composant, {{ui:Infos sur l'entité}} affiche **Solide : Oui** si ses faces se referment sans trou (chaque arête est partagée par exactement deux faces) et s'il ne contient aucun groupe imbriqué. Il affiche alors aussi le **volume**. Une boîte, un mur avec une fenêtre découpée, et un cylindre tiré sont des solides ; une boîte dont on a effacé le dessus ne l'est pas.

## Quand la dernière copie disparaît

Effacer la dernière copie d'un composant le retire aussi du panneau {{ui:Composants}}. {{key:Mod+Z}} le ramène.

## À savoir

- Les copies d'un **groupe** faites avec {{ui:Déplacer}} partagent leur contenu dans cette version, comme les copies de composants : modifier l'une change les autres. Pour en rendre une indépendante, cliquez sur {{ui:Créer un composant}}, puis sur {{ui:Rendre unique}}. Voir [Dépannage](topic:troubleshooting#editing-one-group-changed-another).
- Les composants ne percent pas d'ouvertures dans les murs et ne se collent pas aux faces, et il n'existe pas de bibliothèque de composants prêts à l'emploi. Vous créez les vôtres, ou vous les importez.
- Les fichiers importés arrivent sous forme de groupe. Les fichiers Collada conservent leurs propres groupes et composants à l'intérieur.
