---
title: Envoyer une volumétrie à BimCraft
summary: Transmettre les volumes de pousser/tirer à BimCraft sous forme d'options de volumétrie, avec les étages, l'emprise, la surface de plancher brute et le volume calculés pour chaque solide.
keywords: volumétrie, masse, concept, options, bimcraft, ifc, bim, pousser tirer, étages, niveaux, surface de plancher brute, emprise, volume, envoyer, transmettre, masse du bâtiment, étape 2
from: c36777e2
---

## Ce que vous allez faire

Transformer les blocs modélisés au pousser/tirer en options de volumétrie que BimCraft comprend, pour que le concept se poursuive comme un modèle de bâtiment.

## Avant de commencer

Faites de chaque masse un **groupe** ou un **composant** et nommez-le. Chacun devient une option. La géométrie libre n'est pas envoyée.

## Envoyer

1. Sélectionnez les groupes à envoyer. Sans rien de sélectionné, chaque groupe et composant de premier niveau part.
2. Choisissez {{ui:Exporter}}, puis {{ui:Volumétrie vers BimCraft…}}.
3. Tapez le {{ui:Nom du jeu d'options}} et la {{ui:Hauteur d'étage}}.
4. Vérifiez la liste : les étages, l'emprise, la surface de plancher brute et le volume de chaque option.
   Choisissez la {{ui:Version IFC}} du fichier : {{ui:IFC 4.3 (ADD2)}} ou {{ui:IFC4 (ADD2 TC1)}}. Elle s'applique à l'envoi et à l'enregistrement.
5. Choisissez **Envoyer à BimCraft** pour ouvrir BimCraft dans un nouvel onglet avec les options, ou {{ui:Enregistrer en IFC}} pour télécharger le fichier et l'ouvrir vous-même.

Dans BimCraft, les options figurent sous « Options de volumétrie dans le modèle », où l'une peut être rendue courante et développée en murs et planchers.

## Comment un solide devient une masse

- **Les étages** correspondent à la hauteur du solide divisée par la hauteur d'étage, arrondie, et au moins un. Les étages se partagent ensuite la hauteur du solide à parts égales : un bloc de 10 m avec des étages de 3 m a 3 étages de 3,33 m.
- **La surface d'un étage** est l'aire de la coupe horizontale propre du solide au niveau de cet étage. Un bloc qui se retire a des étages supérieurs plus petits, et la surface de plancher brute est leur somme.
- **L'emprise** est le contour de la coupe juste au-dessus de la base du solide.
- **Le volume** est celui du solide lui-même.

Dans le fichier IFC, chaque option est un proxy d'élément de bâtiment (l'emprise relevée à la hauteur du solide), avec un espace par étage portant la surface brute de l'étage. Toutes les options partagent un seul bâtiment, avec autant de niveaux que la plus haute option.

## Formes simplifiées

Un bloc vertical simple et régulier passe exactement comme modélisé. Tout le reste est tout de même envoyé, et la liste indique pourquoi sa forme est simplifiée :

- **Ses étages n'ont pas tous la taille de sa base** (il se retire ou s'incline) : la masse dans BimCraft est le contour de la base relevé à toute la hauteur, mais les surfaces des étages et le volume sont ceux du solide lui-même.
- **Le solide n'est pas fermé** : les étages dont la coupe ne peut pas être fermée ne sont pas mesurés et comptent pour zéro. Fermez le solide ({{ui:Infos sur l'entité}} indique « Solide : Oui ») pour des chiffres complets.
- **Sa base a plusieurs contours** : le plus grand est utilisé comme emprise.

## À savoir

- {{ui:IFC pour BimCraft (.ifc)}} est un export différent : il n'envoie que des formes et des noms, sans étages ni surfaces.
- Rien n'est envoyé. Le fichier est transmis à l'onglet BimCraft sur cet ordinateur.
