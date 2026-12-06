---
title: Préparer un modèle pour l'impression 3D
summary: Vérifier qu'un modèle est fermé et que ses faces sont bien orientées, voir sa taille, sa base et ses surplombs, corriger ce qui ne va pas, et le télécharger en STL ou 3MF pour votre logiciel de découpage.
keywords: impression 3d, impression, imprimante, découpage, slicer, stl, 3mf, étanche, fermé, variété, solide, trous, à l'envers, surplomb, supports, base, plateau, millimètres, exporter, corriger, réparer, creux, taille du plateau, débutant, épaisseur des parois, outils d'impression
from: c03f59b2
---

Le logiciel de découpage d'une imprimante 3D a besoin d'une forme fermée : pas de trous, toutes les faces orientées vers l'extérieur, rien qui se traverse soi-même. {{ui:Exporter}} › {{ui:Vérifier pour l'impression 3D (STL ou 3MF)…}} vérifie exactement cela avant que vous ne téléchargiez le fichier.

## Vérifier et télécharger

1. Sélectionnez ce que vous voulez imprimer : un ou plusieurs groupes ou composants, ou certaines faces. Sans rien de sélectionné, tout ce qui est affiché s'imprime.
2. Cliquez sur {{ui:Exporter}} dans le groupe {{ui:Fichier}}, puis sur {{ui:Vérifier pour l'impression 3D (STL ou 3MF)…}}.

   La boîte de dialogue commence par une ligne : « Prêt à imprimer », ou le nombre de choses à corriger avant d'imprimer, ou le nombre de choses à examiner d'abord. Chaque problème a trois parties : ce qui ne va pas, pourquoi c'est important, et quoi faire. Viennent ensuite la taille en millimètres, le volume, le nombre de triangles et votre plateau d'imprimante.

3. Si la boîte de dialogue liste des choses à corriger, cliquez sur {{ui:Corriger ce qui peut l'être}} (voir plus bas). La vérification se relance d'elle-même.
4. Cliquez sur {{ui:Télécharger le 3MF}} ou {{ui:Télécharger le STL}}.

Ce qui s'imprime est ce que vous voyez : les faces masquées, les groupes et composants masqués, et tout ce qui est sur une étiquette masquée sont omis. Les tailles sont toujours en millimètres, l'unité attendue par les logiciels de découpage, quelle que soit l'unité affichée par le modèle.

:::tip
Préférez le 3MF lorsque votre logiciel de découpage le lit : il conserve les couleurs et les unités. Le STL n'a ni l'un ni l'autre, et les logiciels supposent des millimètres.
:::

## Ce que vérifie la vérification

Ces points empêchent une impression ou la gâchent, et font afficher « Pas prêt à imprimer » dans la boîte de dialogue :

| Problème | Ce que cela signifie | Quoi faire |
|---|---|---|
| Une face d'un seul côté | Un trou : une arête a une face d'un côté et rien de l'autre | Dessinez la face manquante (une ligne en travers du vide le referme souvent), ou utilisez {{ui:Fixe}} (plus bas) |
| Partagée par trois faces ou plus | Des faces se rencontrent dans une lame ou une paroi à l'intérieur d'un solide | Effacez la face intérieure |
| Faces orientées dans des sens opposés | Certaines faces pointent vers l'intérieur, d'autres vers l'extérieur | Sélectionnez les faces qui pointent vers l'intérieur et cliquez sur {{ui:Inverser la face}} dans {{ui:Infos sur l'entité}} |
| À l'envers | Une pièce fermée entière pointe vers l'intérieur | Sélectionnez ses faces et inversez-les |
| Se traverse soi-même | Une pièce se replie à travers elle-même | {{ui:Modifier}} › {{ui:Plus}} › {{ui:Intersecter avec le modèle}}, puis effacez ce qui est à l'intérieur. Voir [Intersecter des faces](topic:intersect) |

Ce sont des avertissements : le modèle s'imprime, mais jetez-y d'abord un œil.

- **Des pièces séparées se chevauchent**, ou **se touchent face à face** : les logiciels de découpage les fusionnent généralement. Pour un fichier plus propre, joignez-les avec {{ui:Solides}} › {{ui:Union}}. Voir [Outils de solides](topic:solids).
- **Rien ne repose à plat en bas** : tournez le modèle pour qu'une face repose sur le plateau, sinon le logiciel ajoutera des supports ou un radeau.
- **Penche vers l'extérieur de plus de 45° par rapport à la verticale** : ces faces ont besoin de supports. La boîte de dialogue indique quelle part de la surface en a besoin.
- **Moins de 1 mm de côté** : probablement modélisé dans la mauvaise unité. Vérifiez l'unité dans la barre d'état.

Une pièce creuse (une coque fermée à l'intérieur d'une autre) est correcte : ses faces pointent vers le creux, et son volume est retranché.

## Corriger les problèmes

Sous **Où se trouvent les problèmes**, la boîte de dialogue nomme chaque groupe ou composant qui présente un défaut (les faces libres qui ne sont dans aucun groupe sont listées comme « Faces hors groupe »), avec ce qui ne va pas. Un composant placé plusieurs fois n'est listé qu'une fois : le corriger corrige chaque copie.

- {{ui:Afficher}} ouvre ce groupe et sélectionne les arêtes et faces défectueuses, pour qu'elles apparaissent en surbrillance.
- {{ui:Corriger ce qui peut l'être}} corrige toutes à la fois : il referme les trous dont les arêtes sont à plat, retire les faces à l'intérieur de la forme ainsi que les arêtes perdues, et retourne les faces dans le bon sens. C'est une seule étape : {{key:Mod+Z}} l'annule. La vérification se relance alors et montre ce qui reste.

Ce qu'elle ne peut pas corriger (un trou dont les arêtes ne sont pas à plat, une pièce qui se traverse elle-même) reste dans la liste avec ce qu'il faut faire à la main. {{ui:Réparation}} sous **Outils d'impression** va plus loin : il referme les trous qui ne sont pas à plat, retire les morceaux isolés et les faces doublées, et liste chaque correction. Voir [Supports, épaisseur des parois, creusement et réparation](topic:print-tools#repair). Vous pouvez aussi corriger un groupe à la fois : sélectionnez-le, puis utilisez {{ui:Afficher les problèmes}} et {{ui:Fixe}} dans {{ui:Infos sur l'entité}}. Voir [Outils de solides](topic:solids).

## Une pièce creuse

{{ui:Évidement}} sous **Outils d'impression** vide une pièce à l'épaisseur de paroi que vous donnez, avec des trous d'évacuation là où vous cliquez. Voir [Évidement](topic:print-tools#hollow).

Vous pouvez aussi dessiner le creux vous-même : un groupe fermé à l'intérieur de la pièce, sans la toucher, avec toutes ses faces inversées pour qu'elles pointent vers le creux. La vérification le compte comme un creux et retranche son volume ; il n'est pas listé comme quelque chose à corriger.

## Le plateau de votre imprimante

Choisissez la taille du plateau de votre imprimante dans {{ui:Paramètres}} › {{ui:ModelCraft}} › {{ui:Plateau d'imprimante 3D}}. La vérification avertit alors lorsque le modèle est plus grand que le plateau, dans les deux sens de rotation. Voir [Paramètres](topic:settings#3d-printer-bed).

## Outils d'impression

Sous les constats de la boîte de dialogue, **Outils d'impression** ouvre {{ui:Aperçu des supports}} (où vont les supports et combien environ), {{ui:Épaisseur des parois}} (parois trop fines pour être imprimées), {{ui:Évidement}} et {{ui:Réparation}}. Voir [Supports, épaisseur des parois, creusement et réparation](topic:print-tools). {{ui:Découper pour l'impression}} découpe un modèle trop grand pour le plateau en morceaux avec des connecteurs et des jointures numérotées : voir [Découper un grand modèle pour l'impression](topic:print-split). {{ui:Image à imprimer…}} transforme une photo en plaque mince pour une imprimante : voir [Image à imprimer](topic:picture-to-print). {{ui:Vase et pot…}} crée un vase ou un pot de fleurs imprimable, avec une soucoupe et un couvercle : voir [Vase et pot](topic:vase-and-pot).

## Non vérifié

La vérification ne fait pas de découpage : les détails trop fins pour votre buse et les vrais supports relèvent de votre logiciel de découpage. Voir [Pas encore disponible](topic:not-built-yet#3d-printing).
