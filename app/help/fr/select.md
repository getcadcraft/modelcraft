---
title: Sélectionner des éléments
summary: Cliquer, double-cliquer et triple-cliquer, glisser un cadre ou un cadre de recoupement, ajouter et retirer avec des touches de modification, filtrer ce qui peut être choisi (faces, arêtes, sommets, objets), et supprimer.
keywords: sélection, filtre de sélection, filtre, sommets, faces, arêtes, objets, fenêtre, recoupement, ajouter à la sélection, désélectionner, tout sélectionner, triple-clic, double-clic, supprimer, effacer, similaire, semblable, même forme, sélection par taille, sosie, doublons
from: b9689534
---

{{ui:Sélectionner}} ({{key:Space}}) est l'outil avec lequel ModelCraft démarre, et celui auquel {{key:Esc}} vous ramène. Les éléments sélectionnés deviennent bleus, et {{ui:Infos sur l'entité}}, à droite, indique ce qu'ils sont.

## Cliquer

| Faites ceci | Sélectionne |
|---|---|
| Cliquer sur une face ou une arête | Cette face ou cette arête |
| Cliquer sur un groupe ou un composant | Le groupe ou le composant entier |
| Double-cliquer sur une face | La face et ses arêtes |
| Double-cliquer sur une arête | L'arête et les faces de chaque côté |
| Double-cliquer sur un groupe ou un composant | L'ouvre pour modification (voir [Groupes et composants](topic:groups-components)) |
| Triple-cliquer sur une face ou une arête | Tout ce qui est relié : l'objet entier |
| Cliquer sur un espace vide | Rien (efface la sélection) |
| Double-cliquer sur un espace vide pendant la modification d'un groupe | Ferme le groupe |

Les arêtes sont plus faciles à toucher que les faces : lorsque le pointeur est à quelques pixels d'une arête, le clic prend l'arête.

## Glisser un cadre

- **De gauche à droite** dessine un cadre plein : une sélection par **fenêtre**. Seuls les éléments entièrement à l'intérieur sont sélectionnés.
- **De droite à gauche** dessine un cadre en pointillés : une sélection par **recoupement**. Tout ce que le cadre touche est sélectionné, et une face l'est lorsque le cadre se trouve entièrement à l'intérieur de celle-ci.

Un groupe ou un composant compte comme un seul élément : une fenêtre doit le contenir entièrement, un recoupement doit seulement le toucher.

## Ajouter et retirer

Maintenez une touche pendant que vous cliquez ou glissez :

| Touche | Effet |
|---|---|
| {{key:Shift}} | Bascule : ajoute ce qui n'est pas sélectionné, retire ce qui l'est |
| {{key:Mod}} | Ajoute |
| {{key:Shift}} et {{key:Mod}} ensemble | Retire |

Pour tout sélectionner dans le modèle (ou tout ce qui est dans le groupe que vous modifiez), appuyez sur {{key:Mod+A}}.

## Effacer la sélection

Appuyez sur {{key:Esc}} (avec {{ui:Sélectionner}} comme outil), ou cliquez sur un espace vide.

## Supprimer ce qui est sélectionné

Appuyez sur {{key:Delete}} ou {{key:Backspace}}. Les faces, arêtes, groupes et guides de la sélection sont retirés en une seule étape ; {{key:Mod+Z}} les rétablit.

Effacer une arête retire les faces qui en ont besoin, sauf si l'arête ne séparait que deux faces dans le même plan : les deux faces se joignent alors en une seule. Effacer une face laisse ses arêtes. Voir [Effacer et nettoyer](topic:erase).

## Filtrer ce que le pointeur peut choisir

Le bouton **Sélection : Tout** en haut à gauche de la vue limite l'outil {{ui:Sélectionner}} aux types que vous choisissez : **Faces**, **Arêtes**, **Sommets** et **Objets** (groupes et composants). Cliquez dessus pour un menu avec une case à cocher pour chaque type, ou appuyez sur {{key:Shift+F}} pour les parcourir un par un et revenir à Tout. {{key:Shift+Alt+F}} revient directement à Tout.

Lorsque le filtre est actif, le bouton devient plein et affiche **Sélection : Arêtes seulement**, un contour entoure la vue, et la ligne de message indique ce qui peut être choisi. Le survol et le clic suivent ce filtre : ce qui s'illumine sous le pointeur est ce qu'un clic prend, et un glissement de cadre ne prend que ces types.

| Type | Ce que cela fait |
|---|---|
| Faces | Seulement les faces. Une arête proche du pointeur est ignorée au profit de la face derrière elle |
| Arêtes | Seulement les arêtes. Une arête cachée derrière une face n'est pas proposée |
| Sommets | Les extrémités des arêtes, à quelques pixels du pointeur, dessinées comme un point (un anneau lors du simple survol). Un sommet sélectionné n'a pas de taille à déplacer ou copier ; il marque un endroit. Une fenêtre prend chaque sommet à l'intérieur |
| Objets | Seulement les groupes et composants : un clic sur n'importe quelle face ou arête de l'un d'eux prend le groupe entier |

## Choisir ce qui est caché derrière quelque chose

Appuyez sur {{key:Shift+L}} avec le pointeur sur l'endroit, ou maintenez le bouton gauche immobile une demi-seconde, pour ouvrir une liste de tout ce qui se trouve sous le pointeur, le plus proche en premier : **Face**, **Arête**, **Coin** (un sommet) et **Objet**. C'est l'équivalent 3D de {{ui:Liste sous le pointeur}} dans CadCraft. Cela fonctionne avec l'outil {{ui:Sélectionner}}, dans le groupe ouvert.

- La ligne sur laquelle vous vous trouvez est encadrée dans la vue. {{key:Down}} et {{key:Up}} (ou {{key:Tab}} et {{key:Shift+Tab}}) parcourent la liste, et pointer une ligne fait de même.
- Sur une ligne qui a quelque chose devant elle, le modèle s'affiche en transparence (style rayons X), pour que vous voyiez la face, l'arête ou le coin sur lequel vous êtes. Le style revient à la fermeture de la liste.
- {{key:Enter}} ou un clic sur une ligne la sélectionne. {{key:Esc}} ou un clic ailleurs ferme la liste et ne sélectionne rien.
- Elle suit le filtre de sélection ci-dessus : avec un filtre actif, seuls ces types sont listés ; sans filtre, tous le sont. Les arêtes et les coins masqués par une face sont aussi listés. Un groupe que vous n'avez pas ouvert est un seul objet.

Les faces, arêtes et sommets sont pris dans le contexte ouvert : un groupe que vous n'avez pas ouvert compte comme un objet. Le filtre fonctionne dans l'outil {{ui:Sélectionner}} ; les outils de dessin et de modification prennent ce dont ils ont besoin. Rien n'est mémorisé : une nouvelle session démarre avec le filtre désactivé.

## Sélectionner à l'intérieur d'un groupe

Cliquer sur un groupe sélectionne le groupe entier. Pour sélectionner une face à l'intérieur, double-cliquez sur le groupe pour l'ouvrir, puis cliquez. Pendant qu'un groupe est ouvert, les clics n'atteignent que ce qui se trouve à l'intérieur ; tout le reste est estompé. Appuyez sur {{key:Esc}} sans rien de sélectionné, ou double-cliquez sur un espace vide, pour le fermer.

L'{{ui:Arborescence}} à gauche sélectionne les groupes et composants par leur nom, ce qui est utile lorsqu'ils sont cachés derrière d'autres objets.

## Sélectionner par aspect et par netteté

Deux commandes du menu {{ui:Édition}} sélectionnent beaucoup d'éléments d'un coup sans les modifier.

- {{ui:Sélectionner les faces d'apparence identique}} : sélectionnez d'abord une face. Chaque face du groupe ouvert (ou du modèle) qui a la même couleur ou le même matériau est alors sélectionnée. Les faces sans couleur comptent comme un même aspect, de sorte qu'en sélectionnant une face simple vous trouvez toutes les faces simples. Les faces masquées sont ignorées. Rien n'est peint ; cela ne fait que sélectionner, pour que vous puissiez déplacer, masquer ou supprimer les faces, ou ouvrir {{ui:Infos sur l'entité}}.
- {{ui:Sélectionner les arêtes vives…}} demande un angle et sélectionne chaque arête où ses deux faces s'écartent l'une de l'autre de plus de ce nombre de degrés. 0 est plat et 90 est un angle droit, de sorte que 30 trouve les angles et laisse les courbes douces. L'angle que vous avez tapé est proposé à nouveau la prochaine fois. Les arêtes d'une seule face, les arêtes douces, les arêtes masquées et les arêtes où trois faces ou plus se rencontrent n'ont pas d'angle unique et ne sont pas comptées. Un objet créé comme maillage l'indique et vous renvoie à l'espace de travail Maillage.

## Sélectionner des solides semblables

{{ui:Sélectionner des solides similaires…}} (menus Édition et Sélection ; recherchez similaire, semblable, même forme ou sélection par taille) choisit des solides dans le groupe ouvert selon ce qu'ils sont, et non selon leur apparence. Sélectionnez d'abord un ou plusieurs solides, puis choisissez Par.

- **Même forme** sélectionne chaque solide dont le volume, l'aire de surface et les trois dimensions principales concordent avec un solide sélectionné, dans la Tolérance (un pourcentage de la plus grande valeur ; 1 est un bon départ). Une copie, un solide redessiné et un solide tourné dans n'importe quel sens se ressemblent. Un solide mis à l'échelle par 2 ne se ressemble pas, pas plus qu'une boîte haute de 12 face à une haute de 10 tant que la tolérance n'est pas assez large. Une image miroir compte comme semblable : les chiffres ne peuvent pas la distinguer.
- **Taille** sélectionne par Volume ou par Plus grand côté, Plus petit que, Plus grand que ou Entre. Les valeurs partent du premier solide sélectionné, dans les unités du modèle (volume en cubes de l'unité affichée). Le plus grand côté est le côté le plus long de la boîte qui entoure le solide tel qu'il est, de sorte que tourner un solide peut le changer ; le volume, lui, ne change pas.

La fenêtre indique combien de solides sont trouvés à mesure que vous la modifiez. {{ui:Sélectionner}} définit la sélection (les solides de départ restent dans la sélection pour Même forme) ; rien n'est modifié dans le modèle et il n'y a rien à annuler. Les éléments sélectionnés qui ne sont pas des solides fermés sont omis, et la fenêtre indique combien. Seuls les solides placés dans le groupe ouvert sont examinés, pas les groupes à l'intérieur des groupes, et les solides masqués sont omis.
