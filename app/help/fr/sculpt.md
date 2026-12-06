---
title: Sculpter un maillage
summary: Façonner un maillage comme de l'argile avec des pinceaux — dessiner, argile, lisser, saisir, gonfler, plier, pincer, aplanir — protéger des parties avec un masque, symétriser selon X, et ajouter du détail là où vous sculptez.
keywords: sculpter, sculpture, pinceau, pinceaux, argile, dessiner, lisser, saisir, gonfler, pli, pincer, aplanir, masque, symétrie, miroir, détail, topologie dynamique, stylet, pression, tablette, stylet
from: 8eb8dde6
---

L'espace de travail Sculpter façonne un maillage avec des pinceaux, comme avec de l'argile : faites glisser sur la surface et elle se soulève, s'enfonce, se lisse ou suit le pointeur sous un pinceau rond, le plus fort au centre et s'estompant jusqu'à rien sur le bord.

## Démarrer

Sélectionnez un maillage et choisissez {{ui:Sculpter}} dans la liste Espace de travail. Un groupe ou un composant devient d'abord un maillage, comme dans l'espace de travail Maillage. Les pinceaux agissent sur les sommets du maillage, donc un maillage qui en a davantage prend des formes plus fines : subdivisez-le d'abord (la {{ui:Subdiviser}} de l'espace de travail Maillage, ou un modificateur Surface de subdivision que vous appliquez), ou activez {{ui:Détail}}.

## Pinceaux

| Pinceau | Touche | Ce qu'il fait |
| --- | --- | --- |
| {{ui:Dessiner}} | {{key:D}} | Soulève la surface sous le pinceau |
| {{ui:Argile}} | {{key:C}} | Construit des couches plates, en comblant d'abord les creux |
| {{ui:Lisser}} | {{key:S}} | Efface les bosses ; maintenez {{key:Shift}} pour lisser avec n'importe quel pinceau |
| {{ui:Saisir}} | {{key:G}} | Entraîne la surface avec le pointeur |
| {{ui:Gonfler}} | {{key:I}} | Gonfle la surface selon sa propre direction |
| {{ui:Pli}} | {{key:Shift+C}} | Creuse une rainure nette |
| {{ui:Pincer}} | {{key:P}} | Attire la surface vers le milieu du pinceau |
| {{ui:Aplanir}} | {{key:T}} | Ramène la surface vers son plan moyen |
| {{ui:Masque}} | {{key:M}} | Peint un masque qui protège la surface des autres pinceaux |

Maintenez {{key:Ctrl}} en frottant pour travailler dans l'autre sens (abaisser au lieu de relever, une arête au lieu d'une rainure, retirer le masque), ou activez {{ui:Retirer}}.

## Taille et force

La taille du pinceau est en pixels à l'écran, de sorte qu'elle reste la même quel que soit votre zoom : {{key:[}} et {{key:]}} le rendent plus petit et plus grand, {{key:Shift+[}} et {{key:Shift+]}} modifient sa force. Le panneau affiche les deux.

Avec un stylet sur une tablette, appuyer plus fort rend le pinceau plus grand et plus fort ; le panneau désactive l'une ou l'autre option.

## Symétrie, masque et détail

- {{ui:Miroir X}} ({{key:X}}) sculpte les deux côtés selon le rouge en même temps, pour des visages et des personnages.
- Le masque s'affiche plus sombre pendant que vous sculptez. {{ui:Effacer le masque}} ({{key:Alt+M}}) le retire, {{ui:Inverser le masque}} ({{key:Ctrl+I}}) masque ce qui était libre et libère ce qui était masqué. Le masque est conservé avec le maillage.
- {{ui:Détail}} ajoute des triangles là où vous sculptez : les arêtes plus longues que la taille réglée dans le panneau (en pixels à l'écran) sont divisées sous le pinceau. Il lui faut un maillage de triangles, et il demande d'abord d'en créer un.

Chaque trait constitue une étape d'annulation.

:::note
Détail ne fait qu'ajouter des triangles ; il n'en retire pas ceux qui sont devenus minuscules. Un remaillage (dans l'espace de travail Maillage) uniformise à nouveau tout le maillage.
:::

Voir aussi [Modifier un maillage](topic:mesh-edit), [Maillages](topic:meshes) et [Modificateurs sur un maillage](topic:modifiers).

Une forme créée avec Gonfler (voir [Courbes](topic:curves)) est liée à sa courbe ; la sculpter demande d'abord confirmation, puis rompt le lien.
