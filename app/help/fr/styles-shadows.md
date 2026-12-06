---
title: Styles et ombres du soleil
summary: Afficher le modèle ombré, en traits cachés, en fil de fer ou en transparence, et étudier les ombres qu'il projette à toute date, toute heure et tout lieu.
keywords: vue de présentation, vue épurée, masquer les guides, masquer les axes, style, ombré, traits cachés, fil de fer, rayons x, arêtes, ombres, soleil, étude solaire, solaire, date, heure, latitude, longitude, fuseau horaire, nord
from: b8a19d44
---

Le panneau {{ui:Style}}, à droite, change la façon dont le modèle est dessiné. Rien dans ce panneau ne modifie le modèle lui-même, et il ne fait pas partie de l'annulation. Chaque [scène](topic:scenes) mémorise son propre style, et le fichier mémorise le style que vous aviez à l'enregistrement.

## Faces

Choisissez-en un dans la liste {{ui:Faces}} :

| Style | Apparence |
|---|---|
| {{ui:Ombré}} | Faces pleines, éclairées doucement. Les faces vues de dos sont bleu-gris. Les couleurs importées s'affichent. |
| {{ui:Lignes cachées}} | Faces dans la couleur de fond avec les arêtes en encre : un dessin au trait propre, les lignes cachées retirées. Blanc sur {{ui:Papier}}, sombre sur {{ui:Modèle}}. |
| {{ui:Filaire}} | Arêtes seulement. Les faces ne sont pas dessinées, mais elles comptent quand même pour le clic et l'accrochage : vous ne pouvez pas traverser pour choisir. |
| {{ui:Rayons X}} | Faces transparentes, pour voir ce qui est derrière ou à l'intérieur. Comme en filaire, les clics et les accrochages s'arrêtent à la face la plus proche. |

{{ui:Afficher les arêtes}} active ou désactive les arêtes dans tous les styles sauf {{ui:Filaire}}. Désactivé, {{ui:Lignes cachées}} n'affiche presque rien, puisque ses faces se confondent avec le fond. Les arêtes douces, comme les côtés d'un cylindre tiré, ne sont jamais dessinées.

## Activer les ombres du soleil

1. Cochez {{ui:Ombres du soleil}}. Les réglages du soleil en dessous deviennent actifs, et le modèle projette des ombres sur lui-même et sur le sol.
2. Réglez le lieu :
   - {{ui:Latitude}} : le nord est positif, le sud négatif (New York vaut environ 40,7, Sydney environ -33,9).
   - {{ui:Longitude}} : l'est est positif, l'ouest négatif (New York vaut environ -74,0).
   - {{ui:Décalage UTC}} : le décalage du site par rapport à l'UTC, en heures, comme `-5` pour New York en hiver. ModelCraft n'applique pas l'heure d'été ; utilisez `-4` pour New York en été.
3. Réglez la {{ui:Date}} (mois et jour) et faites glisser le curseur {{ui:Heure}}. L'heure avance par pas de 15 minutes et s'affiche à côté du curseur, par exemple « 15:00 ».

Une ligne sous les réglages indique où se trouve le soleil, par exemple « Soleil à 52° au-dessus, à 250° du nord. Le nord est l'axe vert. » La nuit, elle indique « Le soleil est couché à cette heure. »

Un nouveau modèle démarre avec le soleil au 21 juin à 15 h, à la latitude 40, la longitude -105, et le décalage UTC -7.

## Orienter le modèle vers le nord

Le nord de ModelCraft est toujours l'**axe vert**. Pour étudier un site réel, tournez le modèle pour que son côté nord fasse face à l'axe vert : sélectionnez tout ({{key:Mod+A}}), appuyez sur {{key:Q}}, cliquez sur un centre au sol, et tournez-le de l'angle du site par rapport au nord (voir [Tourner et mettre à l'échelle](topic:rotate-scale)).

## Une étude solaire

1. Réglez le lieu et la date.
2. Ajoutez une scène ({{ui:Ajouter une scène}} dans {{ui:Scènes}}).
3. Déplacez le curseur d'heure, puis ajoutez une autre scène. Répétez pour chaque heure voulue.
4. Cliquez sur {{ui:Lecture}} pour parcourir les scènes. Voir [Enregistrer des vues comme scènes](topic:scenes).

## À savoir

- Les ombres peuvent paraître crénelées sur un très grand modèle, puisqu'une seule carte d'ombres couvre tout le modèle.
- Les ombres ne sont pas dessinées en {{ui:Filaire}}.
- La position du soleil suit le calcul solaire de la NOAA, précis à une fraction de degré, ce qui suffit pour les études de volumétrie. La réfraction atmosphérique est ignorée, de sorte que les angles très bas du soleil près du lever et du coucher peuvent être légèrement décalés.

## Vue de présentation

{{ui:Vues}} › {{ui:Vue de présentation}} (ou {{key:Shift+P}}) ne montre que le modèle : les axes, les lignes de guidage et les points de guidage, les contours des plans de coupe (la coupe reste), les repères des lampes, la boîte d'un groupe ouvert, les repères et info-bulles d'accrochage, et la surbrillance de sélection disparaissent. Utilisez-la pour voir le modèle clairement, ou avant une capture d'écran. Les outils fonctionnent toujours, et s'accrochent toujours ; vous ne voyez simplement pas les repères. Appuyez de nouveau sur {{key:Shift+P}} pour les faire revenir. Les cotes restent, car elles font partie du dessin. Pendant que vous modifiez à l'intérieur d'un groupe, le reste du modèle ne s'estompe plus : il s'affiche tel quel, textures comprises.

## Vue 3D rouge et cyan

Pour le laboratoire uniquement : {{ui:Vues}} › {{ui:3D rouge et cyan}} affiche le modèle en profondeur pour une personne portant des lunettes en carton avec un **verre rouge sur l'œil gauche et un verre cyan sur l'œil droit**. Orbitez, faites un panoramique et zoomez comme d'habitude : le modèle se détache de l'écran lorsque vous bougez. Sans lunettes, vous voyez des franges rouges et cyan le long des arêtes.

Deux curseurs et un choix apparaissent sous l'élément lorsqu'il est activé :

- {{ui:Écart des yeux}} : la distance entre les deux yeux, en part de l'usuel (100 % correspond à un trentième de la profondeur). Augmentez-la pour plus de profondeur, jusqu'à 0 % pour une image plate sans franges.
- {{ui:Profondeur}} : la distance à laquelle un objet n'a aucune frange, en part de la distance au point autour duquel vous orbitez. Les choses plus proches que cela sortent de l'écran ; celles qui sont plus loin passent derrière. Réglez-la jusqu'à ce que la partie que vous montrez soit sur l'écran.
- {{ui:Couleurs}} : {{ui:Gris}} dessine chaque œil en gris, ce qui garde l'image propre à travers les lunettes. {{ui:Couleur}} conserve un peu des couleurs du modèle.

À savoir :

- Elle nécessite la vue **en perspective** ({{ui:Vues}} › {{ui:Perspective}}). Passer à une vue parallèle la désactive et le signale ; elle ne peut pas être activée tant que la vue est parallèle.
- Elle fonctionne avec les styles de {{ui:Faces}} ombré, lignes cachées, filaire et rayons X, ainsi qu'avec les ombres. Le modèle est dessiné deux fois par image, de sorte qu'un très grand modèle s'affiche plus lentement lorsqu'elle est active ; désactivée, rien ne change.
- C'est ainsi que vous regardez le modèle maintenant : elle est conservée pour cette session, n'est pas enregistrée dans le fichier, et n'est pas stockée dans les scènes. Le clic, l'accrochage et les repères du dessin fonctionnent sur la vue du milieu, de sorte qu'ils tombent là où se trouve le pointeur.
- {{ui:Image de la vue (.png)}} enregistre ce qui est affiché, franges comprises. Désactivez la vue, et l'image redevient normale.
- Non inclus : la vue stéréo côte à côte ou casque, d'autres couleurs de lunettes, et la fenêtre à quatre vues (ses autres vues sont dessinées à plat).
