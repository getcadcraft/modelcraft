---
title: Raccourcis clavier et actions de la souris
summary: Chaque raccourci clavier, action de souris, geste du pavé tactile et geste tactile dans ModelCraft, regroupés selon leur effet.
keywords: clavier, raccourcis, touches, raccourcis clavier, souris, pavé tactile, tactile, gestes, aide-mémoire, ctrl, commande, touches fléchées
from: bfb46e42
---

Voici les touches du pousser/tirer, celles avec lesquelles ModelCraft démarre. Pour l'autre style, voir [Touches du modeleur](topic:keyboard#modeler-keys) ci-dessous et [Paramètres de ModelCraft](topic:settings).

Les raccourcis fonctionnent lorsque la vue 3D ou un bouton de la barre d'outils a le focus. Si vous venez de taper dans un champ de panneau ou de changer une liste dans {{ui:Style}}, cliquez d'abord dans la vue 3D, sinon vos touches iront dans ce champ. Voir [Touches, souris et pavés tactiles](common:keys) pour savoir comment les touches s'écrivent sur chaque ordinateur.

## Outils

| Touche | Outil |
|---|---|
| {{key:Space}} | {{ui:Sélectionner}} |
| {{key:L}} | {{ui:Ligne}} |
| {{key:R}} | {{ui:Rectangle}} |
| {{key:C}} | {{ui:Cercle}} |
| {{key:N}} | {{ui:Polygone}} |
| {{key:A}} | {{ui:Arc}} |
| {{key:F}} | {{ui:Décaler}} |
| {{key:B}} | {{ui:Peindre}} |
| {{key:P}} | {{ui:Pousser/tirer}} |
| {{key:M}} | {{ui:Déplacer}} |
| {{key:Q}} | {{ui:Rotation}} |
| {{key:S}} | {{ui:Échelle}} |
| {{key:E}} | {{ui:Gomme}} |
| {{key:T}} | {{ui:Mètre ruban}} |
| {{key:D}} | {{ui:Cote}} |
| {{key:O}} | {{ui:Orbite}} |
| {{key:H}} | {{ui:Panoramique}} |
| {{key:Z}} | {{ui:Zoom}} |

Les lettres d'outils fonctionnent sans touche de modification seulement : {{key:Shift}} avec une lettre ne fait rien, sauf pour celles indiquées ci-dessous.

## Modèle et fichier

| Touche | Effet |
|---|---|
| {{key:G}} | Créer un composant à partir de la sélection |
| {{key:Shift+G}} | Créer un groupe à partir de la sélection |
| {{key:Shift+Z}} | Zoom sur l'étendue (tout le modèle) |
| {{key:Shift+F}} | Filtre de sélection : parcourt faces, arêtes, sommets, objets, puis revient à tout. {{key:Shift+Alt+F}} le désactive. Voir [Sélectionner des éléments](topic:select) |
| {{key:Shift+L}} | Liste tout ce qui se trouve sous le pointeur, voit à travers ce qui est derrière et permet de le choisir (ou maintenez le bouton gauche immobile une demi-seconde). Voir [Sélectionner des éléments](topic:select) |
| {{key:Mod+Z}} | Annuler |
| {{key:Mod+Y}} ou {{key:Mod+Shift+Z}} | Rétablir |
| {{key:Mod+S}} | Enregistrer (télécharge le fichier `.modelcraft`) |
| {{key:Mod+O}} | Ouvrir un modèle |
| {{key:Mod+A}} | Tout sélectionner (dans le groupe ouvert, si un est ouvert) |
| {{key:Mod+C}} | Copier la sélection |
| {{key:Mod+X}} | Couper la sélection |
| {{key:Mod+V}} | Coller : la copie suit le pointeur, cliquez à l'endroit voulu |
| {{key:Mod+Shift+V}} | Coller à la même position (là où la copie a été prise) |
| {{key:Mod+D}} | Dupliquer : une copie se déplace avec le pointeur, cliquez pour la poser |
| {{key:Delete}} ou {{key:Backspace}} | Effacer la sélection |
| {{key:PageDown}} / {{key:PageUp}} | Scène suivante / précédente |
| {{key:F1}} | Ouvrir ou fermer cette aide (aussi {{ui:Aide}} dans la barre d'application ; {{key:Esc}} dans l'aide la ferme) |
| {{key:Ctrl+Shift+F}} | Mode écran : plein écran, puis barres masquées, puis normal (Control aussi sur Mac) |

Le menu Fichier (et le menu Aide des styles de menu) contient aussi {{ui:À propos de ModelCraft}}, qui affiche la version et l'édition que vous utilisez, un lien vers la page de l'application et un bouton {{ui:Signaler un problème}} ; la palette de commandes le trouve aussi.

## Échap

{{key:Esc}} remonte d'un niveau à chaque pression :

1. Annule ce que l'outil est en train de faire (une ligne en cours, un pousser/tirer, un déplacement). Tout revient en arrière.
2. Passe à {{ui:Sélectionner}}.
3. Efface la sélection.
4. Ferme le groupe que vous modifiez.

Il arrête aussi la lecture des scènes. Dans la zone de valeur, {{key:Esc}} efface ce que vous avez tapé et revient à la vue.

## Pendant qu'un outil travaille

| Touche | Effet |
|---|---|
| Un chiffre, ou l'un de `. , - ' " [ < * /` | Commence la saisie dans la zone de valeur |
| {{key:Enter}} | Applique ce que vous avez tapé dans la zone de valeur |
| {{key:Right}} | Verrouille sur l'axe rouge (appuyez à nouveau pour déverrouiller) |
| {{key:Left}} | Verrouille sur l'axe vert |
| {{key:Up}} | Verrouille sur l'axe bleu |
| {{key:Down}} | Verrouille parallèlement à la dernière arête survolée avant le premier clic |
| Maintenir {{key:Shift}} | Maintient la direction sur laquelle vous êtes accroché, tant que la touche est enfoncée |
| {{key:Ctrl}}, {{key:Mod}} ou {{key:Alt}} (Déplacer) | Bascule entre déplacer et copier |

Les verrouillages par touches fléchées fonctionnent dans {{ui:Ligne}}, {{ui:Rectangle}}, {{ui:Cercle}}, {{ui:Polygone}}, {{ui:Déplacer}}, {{ui:Échelle}} et {{ui:Mètre ruban}} (lors d'une mesure depuis un point), après le premier clic. {{ui:Pousser/tirer}} se déplace toujours dans la direction de la face et n'a pas de verrouillage. Dans {{ui:Rotation}}, les touches fléchées affichent un message « Verrouillé » après le premier clic, mais ne changent pas la rotation.

## Touches fléchées à d'autres moments

Lorsqu'aucun outil n'est en cours d'opération, les touches fléchées déplacent la caméra :

| Touche | Effet |
|---|---|
| {{key:Left}} {{key:Right}} {{key:Up}} {{key:Down}} | Orbite |
| {{key:Shift}} avec une flèche | Panoramique |

## Souris

| Action | Effet |
|---|---|
| Clic | Utilise l'outil courant |
| Appuyer, glisser, relâcher | Équivalent à deux clics (pour les outils de dessin) ; une sélection par cadre (pour {{ui:Sélectionner}}) ; efface au passage (pour la {{ui:Gomme}}) |
| Double-clic | {{ui:Sélectionner}} : face avec ses arêtes, arête avec ses faces, ouvre un groupe ; un espace vide ferme le groupe. {{ui:Pousser/tirer}} : répète la dernière distance |
| Triple-clic | {{ui:Sélectionner}} : tout ce qui est connecté |
| {{key:Shift}} + clic | {{ui:Sélectionner}} : ajoute ou retire de la sélection |
| {{key:Mod}} + clic | {{ui:Sélectionner}} : ajoute à la sélection |
| {{key:Shift}} + {{key:Mod}} + clic | {{ui:Sélectionner}} : retire de la sélection |
| Glisser avec le bouton du milieu | Orbite, avec n'importe quel outil |
| {{key:Shift}} + glisser avec le bouton du milieu | Panoramique, avec n'importe quel outil |
| Glisser avec le bouton droit | Panoramique, avec n'importe quel outil |
| Molette | Zoom vers le pointeur |

Il n'y a pas de menu contextuel au clic droit.

## Pavé tactile

Ce que fait un balayage à deux doigts dépend de {{ui:Paramètres}} › {{ui:ModelCraft}} › Défilement :

| Geste | Pavé tactile (ou déduit) | Molette |
|---|---|---|
| Balayage à deux doigts | Orbite | Zoom vers le pointeur |
| {{key:Shift}} + balayage à deux doigts | Panoramique | Zoom |
| Pincement | Zoom vers le pointeur | Zoom vers le pointeur |
| Appui à deux doigts et glissement (clic secondaire maintenu) | Panoramique | Panoramique |

Voir [Orbite, panoramique et zoom](topic:orbit-pan-zoom#on-a-trackpad) et [Paramètres de ModelCraft](topic:settings#scrolling-mouse-wheel-or-trackpad).

## Touches du modeleur

Avec {{ui:Paramètres}} › {{ui:ModelCraft}} › {{ui:Contrôles}} réglé sur le style Modeleur :

| Touche | Effet |
|---|---|
| {{key:W}} ou {{key:Space}} | {{ui:Sélectionner}} |
| {{key:L}} / {{key:B}} / {{key:C}} / {{key:N}} | {{ui:Ligne}} / {{ui:Rectangle}} / {{ui:Cercle}} / {{ui:Polygone}} |
| {{key:E}} | {{ui:Pousser/tirer}} (extruder) |
| {{key:T}} | {{ui:Mètre ruban}} |
| {{key:D}} | {{ui:Cote}} |
| {{key:G}} | Déplace la sélection immédiatement, depuis le pointeur |
| {{key:R}} | Fait tourner la sélection autour de son centre (axe bleu) |
| {{key:S}} | Met la sélection à l'échelle autour de son centre |
| {{key:X}} / {{key:Y}} / {{key:Z}} pendant un déplacement ou une rotation | Verrouille l'axe rouge / vert / bleu (à nouveau pour déverrouiller) |
| Clic ou {{key:Enter}} | Pose l'élément |
| {{key:Esc}} ou clic droit | Remet l'élément en place |
| {{key:Shift+D}} | Duplique et déplace la copie |
| {{key:X}} ou {{key:Delete}} | Efface la sélection |
| {{key:A}} / {{key:Alt+A}} | Tout sélectionner / ne rien sélectionner |
| {{key:Tab}} | Ouvre le groupe ou le composant sélectionné ; à nouveau pour le fermer |
| {{key:Mod+G}} / {{key:Mod+Shift+G}} | Créer un groupe / créer un composant |
| Pavé numérique {{key:1}} / {{key:3}} / {{key:7}} | Vue de face / de droite / de dessus ({{key:Mod}} pour arrière / gauche / dessous) |
| Pavé numérique {{key:5}} | Perspective activée ou désactivée |
| Pavé numérique {{key:.}} | Zoom sur la sélection |
| {{key:Home}} ou {{key:Shift+C}} | Zoom sur l'étendue |
| {{key:Shift+Tab}} | Accrochage activé ou désactivé |
| Glisser avec le bouton du milieu / avec {{key:Shift}} / avec {{key:Mod}} | Orbite / panoramique / zoom |
| Glisser avec {{key:Alt}} / glisser avec {{key:Alt+Shift}} | Orbite / panoramique (sans bouton du milieu) |

Copier, coller, annuler, enregistrer et ouvrir gardent les touches listées ci-dessus. Les valeurs tapées, la zone de valeur et {{ui:Pousser/tirer}} fonctionnent de la même façon dans les deux styles.

## Écran tactile

| Geste | Effet |
|---|---|
| Tapotement | Un clic avec l'outil courant |
| Double tapotement | Un double-clic |
| Appuyer, glisser, relever | Équivalent d'appuyer, glisser, relâcher avec une souris |
| Deux doigts : pincement | Zoom |
| Deux doigts : déplacés ensemble | Panoramique (Paramètres › ModelCraft › Écran tactile peut le faire passer en orbite) |
| Trois doigts : déplacés ensemble | Orbite (panoramique lorsque deux doigts font l'orbite) |
| Maintenir un doigt immobile | Termine l'outil, comme {{key:Enter}} ; sans rien en cours, glisser ensuite pour orbiter |
| Un second doigt pendant une action à un doigt | Annule cette action |
| Outil {{ui:Orbite}}, puis glisser avec un doigt | Orbite |

Pour saisir une valeur sur un écran tactile, tapotez la zone de valeur en bas, tapez, puis appuyez sur la touche Entrée (ou Go) du clavier.

## Où se trouve Déplacer

Déplacer se trouve dans l'outil {{ui:Déplacer}}, touche {{key:M}} : choisissez ce qu'il faut déplacer, cliquez sur un point de base, puis sur un second point ou tapez une distance. Voir [Déplacer, copier et créer des réseaux](topic:move-copy).
