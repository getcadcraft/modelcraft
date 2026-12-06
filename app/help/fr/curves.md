---
title: Objets courbes
summary: Dessiner des courbes de Bézier, NURBS et à segments droits, leur donner une épaisseur, une largeur ou une conicité, remplir les courbes planes, écrire un texte en courbe et les transformer en maillages.
keywords: courbe, courbes, bezier, nurbs, spline, splines, chemin, tube, tuyau, câble, corde, biseau, extruder, conicité, inclinaison, rayon, remplir, profil, texte, lettres, logo, courbe en maillage
from: 7b51a913
---

Un **objet courbe** est une courbe qui produit une forme : un tube le long de la courbe (biseau), une bande (extrusion), une corne qui s'effile (conicité) ou, lorsqu'elle est plane et fermée, une plaque pleine ou des lettres. La forme suit la courbe : si vous déplacez un point, le tube suit. Quand la forme vous convient, transformez-la en maillage.

## Ajouter une courbe

Choisissez {{ui:Courbe}} dans la liste {{ui:Espace de travail}}, puis appuyez sur {{ui:Ajouter}} :

| Type | Ce que c'est |
| --- | --- |
| Courbe de Bézier, cercle de Bézier | Passe par ses points ; chaque point a deux poignées qui règlent la direction de la courbe |
| Courbe NURBS, cercle NURBS, Chemin | Lisse, tracée vers ses points (elle commence et finit sur ses points d'extrémité) ; chaque point a un poids |
| Texte | Votre texte sous forme de contours de lettres pleines |

Une nouvelle courbe reçoit un tube fin pour être visible et sélectionnable ; réglez sa profondeur de biseau sur 0 pour une courbe nue.

Vous pouvez aussi partir d'un élément dessiné : sélectionnez un arc, un cercle, un polygone ou une courbe dessinée dans l'espace de travail Modèle, puis appuyez sur {{ui:Créer un objet courbe}} dans {{ui:Infos sur l'entité}}. Les lignes dessinées restent en place.

## Modifier les points

Double-cliquez sur un objet courbe (ou sélectionnez-le et choisissez {{ui:Courbe}}) pour le modifier.

- Cliquez sur un point ou une poignée (Maj ajoute ou retire) ; glissez-le pour le déplacer. Glissez sur un espace vide pour sélectionner avec un cadre.
- {{ui:Prolonger}} ({{key:E}}, ou {{key:Ctrl}}+clic) ajoute un point après l'extrémité sélectionnée, à l'emplacement du pointeur.
- {{ui:Subdiviser}} ({{key:W}}) place un point entre chaque paire de voisins sélectionnés ; une courbe de Bézier garde sa forme.
- {{ui:Déplacer}}, {{ui:Tourner}}, {{ui:Échelle}} déplacent les points sélectionnés avec le pointeur (touches du modeleur {{key:G}} {{key:R}} {{key:S}}, touches push/pull {{key:M}} {{key:Q}} {{key:S}}) ; cliquez pour valider, {{key:Esc}} pour annuler.
- {{ui:Fermer}} ({{key:C}}) ferme une spline ouverte ou ouvre une spline fermée ; {{ui:Inverser}} ({{key:Shift+R}}) la parcourt dans l'autre sens.
- Poignées de Bézier : {{ui:Lisser}} ({{key:V}}) les place pour une courbe lisse, {{ui:Angle}} ({{key:Shift+V}}) les oriente vers les voisins, {{ui:Libre}} ({{key:Alt+V}}) les laisse où vous les avez mises. Faire glisser une poignée la rend libre.
- {{ui:Bézier}}, {{ui:NURBS}} et {{ui:Poly}} changent le type des splines sélectionnées en conservant les points.

Chaque modification constitue une seule étape d'annulation.

## Forme

Les réglages se trouvent dans le panneau (et dans {{ui:Infos sur l'entité}} dans l'espace de travail Modèle) :

- **Forme :** les courbes 3D vont dans toutes les directions ; une courbe plane reste dans son plan et peut être remplie.
- **Remplir les splines fermées** (plan) : les contours deviennent une plaque ; un contour à l'intérieur d'un autre est un trou, de sorte que les lettres gardent leurs trous.
- **Extruder :** la moitié de la largeur de la bande (courbes ouvertes ou 3D), ou la moitié de l'épaisseur de la plaque (remplie).
- **Profondeur de biseau** et **arrondi :** un tube rond le long de la courbe (avec extrusion : une bande arrondie) ; sur une forme remplie, une arête arrondie.
- **Fermer les extrémités :** des capuchons sur un tube ouvert.
- **Conicité le long de la courbe :** mise à l'échelle régulière le long de chaque spline, par exemple `1, 0.2` pour une corne, `0, 1, 0` pour un fuseau.
- **Lissage** et, pour les NURBS, **ordre** : la finesse du tracé et son degré de douceur (de 2 droit à 6 le plus lisse).
- Avec des points sélectionnés : **rayon** (l'épaisseur du tube à cet endroit, multipliée par le biseau), **inclinaison** (fait pivoter la bande autour de la courbe) et, pour les NURBS, **poids**.

Les modificateurs s'appliquent à un objet courbe comme à un maillage : un réseau le long de la courbe, une symétrie, une surface de subdivision. Voir [Modificateurs sur un maillage](topic:modifiers).

## Gonfler une courbe fermée

Dessinez le contour d'un coussin, d'une feuille ou d'un logo souple et obtenez le solide gonflé en une seule étape. Ouvrez un objet courbe plan fermé dans l'espace de travail Courbe (un cercle de Bézier, une spline fermée, un texte en courbe) et choisissez {{ui:Gonfler}} ; il se trouve aussi dans le groupe Dessiner de l'espace de travail Modèle lorsqu'un seul objet courbe plan fermé est sélectionné.

Un nouvel objet apparaît à côté de la courbe pendant qu'un panneau reste ouvert ; modifiez-le en direct, puis {{ui:OK}} le conserve en une seule étape d'annulation, {{ui:Annuler}} ne laisse rien.

- **Hauteur :** une longueur, ou une part de la partie la plus large (**Hauteur est** une part : 0.5 transforme un cercle en boule).
- **Profil :** Rond (une lentille souple), Sommet plat (un coussin au milieu égal) ou Pointu (une tente). Il est le plus haut là où la forme est la plus large et bas à une pointe étroite.
- **Côtés :** les deux côtés, ou un seul côté avec un dos plat.
- **Détail :** l'espacement des points. Plus petit = plus lisse, mais beaucoup plus de triangles ; les formes plus étroites que l'espacement sortent plates.
- **Suivre la courbe :** lorsque la case est cochée, modifier la courbe reconstruit la forme. Modifier la forme elle-même dans l'espace de travail Maillage ou Sculpter demande d'abord confirmation, puis supprime le lien (il ne peut pas être recréé).

Les contours avec des trous (un anneau, la lettre O) restent ouverts au milieu. Le résultat est un maillage fermé sans arêtes ouvertes, que la vérification d'impression accepte. Les faces sont des triangles, y compris sur le bord. {{ui:Gonfler}} refuse, avec un message et sans rien créer, une courbe ouverte, courbée hors de son plan ou qui se coupe elle-même.

Non réalisé : des hauteurs différentes en des points marqués. Non essayé : des contours de plus de 5 000 points et des textes avec de nombreux petits îlots.

## Transformer en maillage

{{ui:En maillage}} (dans l'espace de travail Courbe ou dans {{ui:Infos sur l'entité}}, {{ui:Courbe en maillage}}) transforme l'objet courbe en le maillage qu'il montre actuellement ; ses modificateurs restent par-dessus. Modifiez-le ensuite dans l'espace de travail Maillage. Annuler le ramène à l'objet courbe.

Pour extraire des courbes d'un solide, coupez-le à des niveaux avec [Courbes de niveau](topic:contours-from-objects).

Voir aussi [Maillages](topic:meshes) et [Modifier un maillage](topic:mesh-edit).
