---
title: Outils de solides : union, soustraction, intersection
summary: Joindre des groupes et composants fermés en un seul, en découper un dans un autre, ou ne garder que ce qu'ils ont en commun.
keywords: solide, solides, inspecteur de solides, pas un solide, corriger le solide, trou, arête perdue, à l'envers, union, joindre, combiner, fusionner, soustraire, différence, découper, intersection, booléen, coque extérieure, poinçon, tampon, traverser, emporte-pièce, blocs, briques, cubes, voxel, picots, briques jouets
from: 8b6d3e8b
---

Les outils de solides combinent des **solides** : des groupes et composants dont les faces referment un volume, chaque arête joignant exactement deux faces. {{ui:Infos sur l'entité}} indique {{ui:Solide}} : {{ui:Oui}} pour un solide, et affiche son volume.

Ils se trouvent dans le menu {{ui:Solides}} du groupe {{ui:Organiser}}.

## Lorsque quelque chose n'est pas un solide

Sélectionnez le groupe ou le composant. Lorsqu'il n'est pas un solide, {{ui:Infos sur l'entité}} indique pourquoi, par exemple « Pas un solide : 4 arêtes bordent un trou · 1 arête perdue » :

| Problème | Ce que cela signifie |
|---|---|
| Des arêtes bordent un trou | Une face manque |
| Des arêtes partagées par trois faces ou plus | Une face divise l'intérieur, ou deux formes se touchent le long d'une arête |
| Faces à l'intérieur de la forme | Une paroi laissée à l'intérieur du volume |
| Arêtes perdues | Des lignes qui ne bordent aucune face |
| Faces retournées | Leurs faces avant sont tournées vers l'intérieur, à l'encontre de leurs voisines |

{{ui:Afficher les problèmes}} l'ouvre avec ces arêtes et faces sélectionnées, pour que vous puissiez les voir. {{ui:Fixe}} répare les cas simples en une seule étape d'annulation : il retire les arêtes perdues et les faces à l'intérieur de la forme, retourne les faces dans le bon sens, et referme les trous dont le bord est à plat. Ce qu'il ne peut pas réparer sans risque (un trou qui n'est pas plat, une arête partagée par de nombreuses faces) est laissé pour vous, et il indique ce qui reste.

## Union

1. Sélectionnez deux solides ou plus (cliquez sur l'un, {{key:Ctrl}}+clic sur les autres).
2. {{ui:Solides}} › {{ui:Union}}.

Ils deviennent un seul solide, dans un seul groupe. Là où ils se chevauchaient, les faces intérieures disparaissent.

## Soustraction

1. {{ui:Solides}} › {{ui:Soustraction}}.
2. Cliquez sur le solide à **retirer** (l'outil de découpe).
3. Cliquez sur le solide à **découper**.

Ce qui reste du second solide est conservé ; l'outil de découpe est consommé. Par exemple, pour percer un trou dans un bloc, dessinez un poteau qui le traverse, faites du poteau un groupe, puis soustrayez le poteau du bloc.

## Poinçonner

Sélectionnez deux solides ou plus : le **premier** sur lequel vous cliquez est le poinçon, les autres sont découpés. Puis {{ui:Solides}} › {{ui:Poinçonner…}}.

L'**ombre** du poinçon est le contour que vous voyez lorsque vous le regardez droit selon un axe. Un anneau a une ombre en forme d'anneau : il découpe un anneau et laisse le centre en morceau libre dans le même groupe. Choisissez la {{ui:Direction}} (selon X, Y ou Z), et l'ombre est découpée à travers chacun des autres solides d'un bout à l'autre, partout où le poinçon se trouve devant lui : au-dessus, en dessous, à côté ou à moitié à l'intérieur.

- {{ui:Jeu}} agrandit le contour tout autour (coins arrondis), pour un trou un peu plus grand que le poinçon.
- {{ui:Conserver le poinçon}} (activé) laisse le poinçon en place, pour que vous puissiez le déplacer et poinçonner à nouveau. Désactivé, il est retiré.
- La fenêtre indique combien de solides sont découpés et quel volume est retiré, et nomme les solides que le contour manque. Ceux-là restent tels quels.
- Chaque solide découpé garde son groupe, son nom, sa couleur, son étiquette et sa place. Le poinçon entier est une seule étape d'annulation.

Cela se distingue de la Soustraction en une phrase : la Soustraction retire seulement le chevauchement et consomme l'outil de découpe, le Poinçonnage découpe le contour de part en part et conserve le poinçon.

Les trous ne gardent pas la mémoire du poinçon : si vous le déplacez ensuite, les anciens trous restent. Poinçonnez à nouveau pour en obtenir un nouveau. La sélection garde l'ordre dans lequel vous avez cliqué, donc cliquez d'abord sur le poinçon.

## Construire à partir de blocs

Sélectionnez un ou plusieurs solides, puis {{ui:Plus}} › {{ui:Construire à partir de blocs…}} (ou recherchez blocs, briques, cubes, voxel, pixel ou picots). Cela refait le solide sous forme d'une **copie** faite de petits morceaux, dans un nouveau groupe nommé comme l'original avec « , blocs » ou « , briques » ajouté. Choisissez le {{ui:Type}} :

- **Blocs** : un empilement de cubes égaux. {{ui:Taille}} est l'arête d'un cube ; elle démarre à la plus grande dimension divisée par 40.
- **Briques** : des briques à picots posées en rangées, chaque rangée tournée d'un quart de tour par rapport à celle du dessous, avec une liste : combien de briques de chaque taille. {{ui:Entraxe des picots}}, {{ui:Hauteur de rang}}, {{ui:Diamètre du picot}} et {{ui:Hauteur du picot}} démarrent à 8 mm, 9,6 mm, 4,8 mm et 1,7 mm ; ce sont des tailles de départ, modifiez-les pour vos briques. {{ui:Échelle}} multiplie les quatre. Les picots ne sont posés que là où rien n'est au-dessus d'une brique.

La fenêtre affiche les cellules selon X, Y et Z, le nombre de blocs ou de briques, et le nombre de triangles, et recalcule 300 ms après que vous avez cessé de taper. {{ui:Copier la liste}} met les lignes dans le presse-papiers ; {{ui:Enregistrer la liste au format CSV}} enregistre un fichier avec les colonnes largeur, longueur et nombre.

- Une cellule est remplie lorsque son **milieu** est à l'intérieur du solide. Une paroi plus fine qu'une cellule peut donc sortir trouée, et une plaque mince peut disparaître. Utilisez une taille plus petite.
- Plus de 200 cellules sur le plus grand côté sont refusées ; la fenêtre indique la plus petite taille à taper. Un résultat trop gros pour être gardé comme solide l'est aussi.
- {{ui:Un solide par brique}} fait de chaque brique un solide à part (les briques de même forme partagent une seule forme). Au-delà de 2000 briques, il est désactivé et grisé : chaque rangée est alors un solide avec ses picots. Sous cette forme, les picots sont des prismes fermés distincts, légèrement enfoncés dans la dalle, et non un seul maillage avec elle.
- Des cubes qui se touchent seulement par une arête ou un coin ne s'imprimeraient pas comme une seule pièce : ils sont créés comme solides séparés, et la fenêtre le signale.
- {{ui:Masquer l'original}} masque l'original dans la même étape, de sorte qu'une seule annulation le ramène et supprime la copie.

La copie ne suit pas l'original : si vous changez l'original, reconstruisez. Non créés : les pentes, les plaques minces et autres briques spéciales, les couleurs de l'original, les marches de construction, et une vérification de la cohésion des briques. 

## Intersection

Sélectionnez deux solides ou plus, puis {{ui:Solides}} › {{ui:Intersection}}. Seule la partie qu'ils ont tous en commun est conservée.

## Assemblages de bois

Deux planches qui se rejoignent peuvent être assemblées avec un tenon et sa mortaise, un logement ou une feuillure : voir [Assemblage de bois](topic:wood-joints).

## À savoir

- Le résultat est un nouveau groupe. Il garde le nom, la couleur et l'étiquette du premier solide (pour la Soustraction : celui que vous avez découpé). Les couleurs peintes sur ses faces ne sont pas conservées.
- Les côtés plats du résultat sont des faces uniques. Les côtés ronds deviennent les facettes planes avec lesquelles ils ont été dessinés.
- Si un groupe ou un composant n'est pas un solide, l'outil indique lequel et ne change rien. Cherchez une face manquante ou une face perdue à l'intérieur.
- Dans un groupe ouvert, les outils travaillent sur les groupes et composants de ce groupe.
- Chaque outil est une étape d'annulation.
- La première fois que vous utilisez un outil de solides, son moteur (manifold-3d) se charge, ce qui peut prendre un moment.
