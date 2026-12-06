---
title: Surfaces de forme libre (NURBS)
summary: Courbes et surfaces lisses pour coques de produits, carrosseries et coques de bateaux — lissage, balayage, réseaux de courbes, carreaux à quatre arêtes, raccords et rognages, avec continuité G0, G1 et G2 mesurée sur les surfaces exactes ; solides avec union, soustraction et intersection ; vues zébrées et de courbure ; faces ajustées à un scan avec l'erreur mesurée ; fichiers STEP ou IGES.
keywords: intermédiaire, entre deux courbes, courbes entre deux courbes, nurbs, scan, ingénierie inverse, ajuster, maillage en surface, nuage de points, stl, rogner, rognée, trou, découper, solide, solides, booléen, union, soustraction, intersection, différence, coudre, fermé, forme libre, surface, surfaces, b-spline, bspline, courbe, spline, lissage, balayage, rail, réseau, coons, carreau, raccord, continuité, g0, g1, g2, tangente, courbure, zébrure, points de contrôle, nœuds, degré, step, iges, classe a, isocourbe, courbe sur surface, extraire une courbe, u, v
from: 035f16db
---

Le panneau **Surfaces** crée des courbes et des surfaces lisses du type utilisé pour les coques de produits, les carrosseries et les coques de bateaux : des NURBS, les mêmes mathématiques que d'autres modeleurs de surfaces. Tout est mesuré sur les surfaces exactes, jamais sur les triangles que vous voyez. Les tailles du panneau sont en **millimètres**, quelle que soit l'unité affichée par le modèle.

Ouvrez-le depuis le panneau de droite : {{ui:Surfaces}} › {{ui:Ouvrir le panneau Surfaces}}. Un modèle qui contient déjà des surfaces l'ouvre de lui-même.

## Fonctionnement d'une commande

1. Appuyez sur une commande (par exemple **Lissage**). Le panneau indique ce qu'il lui faut encore : des points, des courbes, une arête de surface ou une extrémité de courbe.
2. Choisissez-les : cliquez-les dans la vue 3D, ou appuyez sur **Choisir** (ou sur les boutons d'arête et d'extrémité) à côté de chacun dans la liste. Pour une arête, cliquez près de cette arête de la surface.
3. Vérifiez les options (degré, tolérance, continuité, …) et appuyez sur **Créer**.

Les courbes à partir de points prennent les points tapés un par ligne (`x, y, z` en mm), ou **Choisir des points dans la vue** : chaque clic utilise le même accrochage que les outils de dessin ; appuyez sur <kbd>Enter</kbd> ou double-cliquez pour terminer, <kbd>Esc</kbd> pour arrêter.

## Courbes

- **Courbe par points** passe par chaque point. **Courbe par points de contrôle** suit plutôt une cage de points.
- **Insérer un nœud**, **Élever le degré** et **Abaisser le degré** modifient la description d'une courbe sans la déplacer (l'abaissement est refusé lorsque la courbe se déplacerait au-delà de la tolérance). **Reconstruire la courbe** lui donne un nouveau nombre de points de contrôle et indique de combien elle a bougé.
- **Raccorder la courbe** fait rencontrer une extrémité de courbe avec une autre en G0 (contact), G1 (même direction) ou G2 (même courbure aussi). **Courbe de raccord** ajoute une nouvelle courbe entre deux extrémités.
- **Joindre les courbes** et **Couper la courbe**.
- **Courbes intermédiaires** (0.12) crée un certain nombre de courbes entre deux courbes choisies : tapez **combien** (1 à 500) et la façon de faire correspondre les points. **Paramètre** (par défaut) rend les deux courbes compatibles sans changer leur forme et les mélange exactement, de sorte que deux cercles donnent des cercles de tailles intermédiaires. **Longueur d'arc** associe les points à la même part de la longueur de chaque courbe et ajuste le résultat dans la tolérance. **Réajuster** ajuste à nouveau chaque nouvelle courbe avec moins de points de contrôle, dans la tolérance. Si les deux courbes vont en sens opposés, la seconde est retournée, de sorte qu'il n'y a pas de torsion. Les nouvelles courbes sont ajoutées comme courbes et les deux courbes choisies restent ; la ligne de résultat indique combien ont été créées et la plus grande erreur d'ajustement.

## Surfaces

- **Lissage** à travers deux courbes ou plus, **Surface réglée** entre deux, **Extruder une courbe**, **Révolution d'une courbe**.
- **Balayage sur un rail** fait suivre un profil le long d'un chemin sans le tordre ; **Balayage sur deux rails** garde les extrémités du profil sur les deux rails. Les balayages sont ajustés : la ligne d'état indique à quel point il est resté proche du balayage exact.
- **Surface à partir d'un réseau de courbes** passe par une grille de courbes (les premiers choix sont les profils, les autres les guides). **Carreau à partir de quatre arêtes** remplit quatre courbes qui se rejoignent à leurs coins.
- **Raccorder la surface** fait rencontrer une arête de surface avec un voisin en G0, G1 ou G2 ; **Surface de raccord** ajoute une surface entre deux arêtes.
- **Surface décalée**, **Prolonger la surface** (la surface continue comme elle allait), **Reconstruire la surface**, et nœuds et degré pour les surfaces.

## Vérifier la qualité

Le tableau **Arêtes communes** liste chaque arête partagée par deux surfaces, avec l'écart (mm), l'angle entre elles (°) et le saut de courbure (1/mm), et indique si cela donne G0, G1 ou G2. Une arête moins bonne que demandé figure aussi dans **Problèmes** (le bouton ⚠ de la barre d'application) avec un correctif **Accorder**.

**Afficher comme** › **Rayures zébrées** et **Courbure (gaussienne)** proviennent de la surface exacte : des rayures qui traversent une arête sans interruption signifient G1 ; des rayures qui gardent aussi leur largeur signifient G2. La courbure est bleue là où la surface est une selle, rouge là où elle est un dôme, et blanche là où elle est plane. **Points de contrôle** dessine les filets de contrôle.

G0 à G2 sont mesurés en 33 points par arête. **G3 et la qualité « classe A » ne sont pas mesurées** et ne sont pas revendiquées.

### Peigne de courbure et isocourbes

Deux cases à cocher se trouvent à côté de **Afficher comme**.

- **Peigne de courbure** dessine un peigne sur chaque courbe et sur les quatre arêtes de chaque surface : en 65 points le long de la courbe, une dent pointant à l'opposé du centre de la courbure, aussi longue que la courbure à cet endroit. Une seule échelle sert à tous les peignes, choisie pour que la plus longue dent soit un dixième de la plus longue courbe, de sorte que vous puissiez comparer les courbes entre elles ; une ligne relie les pointes des dents. Sous la case, le panneau affiche la plus grande courbure (1/mm) et le rayon qu'elle représente (mm). Une courbe droite n'a pas de dents. Les nombres proviennent de la courbe exacte, pas des lignes dessinées.
- **Isocourbes** dessine 4, 8, 16 ou 32 lignes dans chaque sens sur chaque surface affichée (lignes de u constant et de v constant, espacées régulièrement dans les paramètres propres de la surface). Elles montrent comment la surface est organisée et où elle est dense ou étirée.

Les deux ne changent que l'affichage ; elles ne sont pas enregistrées dans le fichier. Les éléments masqués n'affichent ni l'un ni l'autre.

### Inverser la normale

**Inverser la normale** (dans le groupe Surfaces) retourne une surface : la même forme, avec le côté qui vous faisait face devenant l'arrière. Choisissez la surface et appuyez sur Lancer. Un rognage suit la surface. Une face d'un solide n'est pas retournée (les faces d'un solide pointent toujours vers l'extérieur), et le panneau le signale. Annuler rend le premier côté.

### Extraire une isocourbe

**Isocourbe** (dans le groupe Surfaces) conserve la courbe d'une surface à un endroit que vous tapez, sous forme de courbe autonome. Utilisez-la comme rail ou section pour une autre commande, ou pour mesurer le long de la surface. Choisissez la surface, sélectionnez les options et appuyez sur Lancer.

- **Direction** : **Selon u** donne une courbe qui va dans la direction u, **Selon v** une qui va dans la direction v, **Les deux** crée les deux ensembles.
- **Où (0 à 1)** : la part de la plage propre de la surface dans l'autre direction (0,5 est à mi-chemin). Il est utilisé lorsque **Combien** vaut 1 ; hors de 0 à 1, il est refusé en mots et rien n'est créé.
- **Combien** (1 à 64) : avec plus d'un, les courbes sont réparties régulièrement. **Inclure les bords** sur les place sur les deux arêtes ; désactivé, les bords sont omis.

Les courbes sont exactes (aucun point n'est ajusté) et chacune est une courbe libre de la liste : toute commande de courbe l'accepte. La courbe ne suit pas la surface si celle-ci change ensuite. Sur une surface rognée, la courbe traverse toute la surface sous le rognage, et le panneau le dit. Une face d'un solide est permise ; le solide ne change pas. Annuler supprime toutes les courbes d'une exécution.

Non réalisé : une courbe liée à la surface, un clic sur la surface pour indiquer l'endroit, des isocourbes dans une esquisse PartCraft, une courbe découpée au rognage.

## Rogner une surface

Le groupe **Rogner** coupe une surface sans changer sa forme : la surface garde tous ses points de contrôle, et seule la partie à l'intérieur du contour est affichée, comptée et écrite. **Rogner à un rectangle** et **Rogner avec un cercle** travaillent sur une part (0 à 1) de la surface dans chaque direction, de sorte qu'ils n'ont pas besoin de choix dans la vue ; **Rogner par une courbe** prend une courbe fermée posée sur la surface (elle est projetée dans la surface, et refusée en mots lorsqu'elle est ouverte ou à plus de la tolérance). Cochez **Découper un trou** pour retirer l'intérieur du contour ; laissez-la décochée pour ne garder que l'intérieur. Une surface peut avoir un contour gardé et un nombre quelconque de trous ; un contour qui en croise un autre est refusé. **Retirer le rognage** affiche à nouveau toute la surface. Les arêtes coupées suivent exactement le contour ; Annuler du panneau annule un rognage comme toute autre étape.

STEP porte le rognage comme limites de la face, et IGES comme surface rognée (entité 144) ; les deux le relisent.

## Solides et booléens

Le groupe **Solides** transforme des surfaces en corps fermés et les combine. Ici, un solide est un ensemble de surfaces du panneau qui, ensemble, ferment un volume ; ses faces restent des surfaces NURBS exactes avec leurs rognages.

- **Solide parallélépipède**, **Solide cylindre** et **Solide sphère** en créent un à partir de tailles tapées (en mm) : une boîte de six faces planes, un cylindre à côté rond et deux extrémités planes rognées au cercle, une sphère d'une seule surface de révolution.
- **Solide à partir de surfaces** regroupe les surfaces que vous avez faites vous-même. Choisissez-les, ou n'en choisissez aucune pour utiliser toutes les surfaces affichées qui ne sont pas encore dans un solide. Elles sont cousues ensemble dans la tolérance : si elles ne se referment pas, rien ne change et le panneau indique combien d'arêtes restent ouvertes et à quelle distance elles doivent se rejoindre.
- **Union**, **Soustraction** (le second solide est retiré du premier) et **Intersection** (seulement ce que les deux ont en commun) prennent deux solides : cliquez sur une face de chacun dans la vue, ou appuyez sur **Choisir** dans la liste **Solides**. Cochez **Garder les deux solides** pour les laisser à côté du résultat.

Un booléen garde chaque face sur sa surface exacte et la coupe avec de nouveaux contours de rognage le long de l'intersection. La ligne de résultat donne les mesures : de combien les points du moteur de solides ont dû bouger pour se poser sur les surfaces exactes (jamais plus que la tolérance), à quelle distance les points d'intersection sont des deux surfaces (généralement quelques millionièmes de millimètre), le volume, et si les nouvelles faces se referment lorsqu'elles sont cousues à nouveau à partir de leurs surfaces exactes. Les volumes sont mesurés sur des triangles dans la tolérance (0,05 mm sauf si vous en réglez une autre) ; le volume d'une sphère ou d'un cylindre est donc légèrement inférieur à la valeur exacte : une tolérance plus petite s'en rapproche. Un booléen qui ne peut pas être fait proprement (les solides n'ont rien en commun, un contour se couperait lui-même) est refusé en mots et ne change rien. Un booléen est une étape d'**Annuler** du panneau.

Dans la liste **Solides**, **Dissocier** garde les faces comme simples surfaces ; la corbeille retire le solide et ses faces.

**Ajouter au modèle** (dans la liste **Solides**) met une copie du solide dans le modèle comme un seul groupe fermé, ses faces en triangles dans 0,05 mm, en une étape d'annulation du modèle. Il fonctionne alors avec {{ui:Union}}, {{ui:Soustraction}} et {{ui:Intersection}} du modèle, le pousser-tirer et la vérification d'impression 3D ; le solide exact reste dans le panneau.

## Congés et épaississement

**Congé entre faces** arrondit l'arête où deux faces d'un même solide se rencontrent : choisissez les deux faces (dans la vue, ou avec **Choisir** dans la liste), tapez le **rayon** et, pour un rayon qui varie le long de l'arête, le **rayon à l'extrémité** (0 garde un seul rayon). Une boule de ce rayon est roulée le long de l'arête en touchant les deux faces ; le congé est l'arc circulaire exact qu'elle laisse en chaque point, réuni en une seule surface, et les deux faces sont rognées là où la boule les touche. Une arête extérieure perd de la matière, un coin intérieur en gagne. La ligne de résultat donne ce qui a été mesuré : à quelle distance la surface du congé est de la boule roulante entre les points à partir desquels elle a été construite (des points sont ajoutés jusqu'à être dans un quart de la tolérance), le plus grand angle entre le congé et chaque face le long des lignes de contact, et les mêmes nombres qu'une Union. Un rayon qui ne convient pas (la boule sortirait d'une face, ou une face se courbe plus serré que le rayon) est refusé, en nommant la face, et rien ne change.

**Congé de plusieurs arêtes** arrondit beaucoup d'arêtes en une seule étape : choisissez les deux faces de la première arête, puis les deux faces de la suivante, et ainsi de suite (une face peut figurer dans plusieurs paires, par exemple la face supérieure d'une boîte dans quatre d'entre elles) ; toutes les arêtes prennent le rayon que vous tapez. Chaque arrondi est calculé sur le solide tel qu'il était, puis ils sont coupés l'un après l'autre, de sorte que l'ordre n'a pas d'importance. Lorsque deux arêtes arrondies se rejoignent en un coin dont les autres arêtes restent vives, les deux congés se rencontrent le long de leur courbe d'intersection (une arête vive). Lorsque trois arêtes extérieures arrondies de trois faces planes perpendiculaires se rencontrent avec un même rayon, le coin devient un **morceau de sphère** tangent aux trois congés (décochez **Coins** pour obtenir le coin en arête vive) ; une arête doit être au moins deux fois plus longue que le rayon là où ses deux extrémités sont de tels coins. La ligne de résultat indique combien d'arêtes ont été arrondies et comment les coins se sont passés. Des arêtes intérieures peuvent aussi être arrondies ensemble, mais un résultat qui ne se referme pas n'est que signalé (la ligne le dit), donc vérifiez-le.

**Épaissir en solide** donne une épaisseur à une surface : choisissez-la, tapez l'**épaisseur**, et cochez **Autre côté** pour la faire grandir dans l'autre sens. La face décalée est ajustée à la surface et mesurée par rapport à elle (la ligne de résultat donne le plus grand écart avec l'épaisseur) ; les parois suivent chaque arête et chaque contour de rognage. Si la surface se courbe plus serré que l'épaisseur de ce côté, ou si une autre partie d'elle est plus proche que l'épaisseur, c'est refusé, en nommant la surface et l'endroit, et rien ne change.

## Annuler, le fichier, STEP et IGES

Le panneau a son propre **Annuler** et **Rétablir** (une étape par commande). Les surfaces sont enregistrées dans le fichier `.modelcraft` avec le modèle ; elles ne font pas partie de l'annulation propre au modèle, comme les matériaux du fichier.

**STEP…** (AP242) et **IGES…** enregistrent les courbes et les surfaces exactement telles quelles (courbes et surfaces B-spline, rien n'est transformé en triangles). Chaque surface est sa propre face, avec son rognage ; un solide est écrit comme une seule coque fermée, chaque arête étant partagée par ses deux faces comme les autres logiciels de CAO l'attendent (la ligne d'état indique combien de solides sont sortis ainsi). En IGES, le même solide est un seul B-rep de solide manifold (entité 186 sur la coque fermée 514, faces 510, boucles 508, une liste d'arêtes 504 et une liste de sommets 502) ; un solide dont les faces ne s'apparient pas arête à arête est écrit comme faces séparées, et la ligne le dit. **Importer…** relit un tel solide comme solide, depuis STEP et depuis IGES. Il lit les courbes et surfaces écrites ainsi, et les ensembles de carreaux `.ccnurbs` ; les solides STEP d'autres logiciels s'ouvrent avec Fichier › Importer comme maillages.

## Surfaces à partir d'un scan (ingénierie inverse)

Sélectionnez le maillage scanné dans le modèle (rien de sélectionné signifie tout ce qui est affiché), ouvrez **Surfaces**, et dans le groupe **Scan** choisissez **Ajuster des surfaces au scan**. L'outil cherche des **plans**, des **cylindres**, des **sphères** et des **cônes** (les surfaces exactes dont est faite une pièce usinée ; chaque ligne affiche le rayon ou le demi-angle trouvé), trouve des **congés** (arêtes et coins arrondis : un petit cylindre ou une sphère tangent à deux faces ou plus, affiché avec son rayon et les faces qu'il relie), des **congés en tore** (un tore : l'arête arrondie là où une face plane rencontre un cylindre ou un cône, affichée avec son rayon et le rayon de son anneau) et des **congés variables** (une arête arrondie dont le rayon change le long d'elle, affichée avec le rayon à chaque extrémité), ajuste **un carreau de forme libre** à un morceau lisse et doucement courbé, et rogne chaque face au contour de la partie du scan dont elle provient, de sorte que les trous et les coins sont conservés. Options : la **tolérance** (à quelle distance, en mm, un point du scan peut être d'un plan ou d'un cylindre tout en lui appartenant, et la cible pour un carreau de forme libre), la **plus petite pièce** (une part de l'aire de la surface) et le **plus grand nombre de faces**. Le même scan et les mêmes options donnent toujours les mêmes faces.

Le résultat est un tableau, une ligne par face : son type, le nombre de triangles dont elle provient, et l'erreur **mesurée du scan à la face** (rms, la plus grande, et la part des points dans la tolérance). Les points mesurés sont les sommets du scan et le milieu de chaque triangle. L'erreur n'est pas mesurée dans l'autre sens (de la face vers le scan), de sorte qu'une face qui dépasse du scan ne le montrerait pas. La note sous le tableau indique aussi quelle part de l'aire était trop petite pour être ajustée. Dans la vue, les points du scan sont colorés selon leur **carte d'écart** : bleu sur la face, vert à mi-chemin de la tolérance, rouge à la tolérance ou au-delà (décochez **Afficher la carte d'écart** pour la masquer). Les morceaux qui se replient sur eux-mêmes (un tube fermé ajusté avec des carreaux de forme libre, par exemple) sont listés comme non ajustés, sans être forcés en une seule surface.

**Coudre les surfaces en solide** coud chaque surface affichée qui n'est pas dans un solide en un solide fermé. Les faces d'un scan ne se rejoignent qu'à l'erreur propre du scan ; il essaie donc la plus petite distance de jonction qui ferme (jamais plus que la **distance de couture** que vous réglez) et refuse en mots lorsque les faces ne se referment pas. Il ne bouche jamais un trou. Une boîte aux arêtes arrondies se coud lorsque ses congés ont été trouvés comme faces propres ; la distance de jonction qui a fermé est dans le résultat. Le solide fonctionne ensuite avec Union, Soustraction, Intersection et **Ajouter au modèle**.

Ce qu'il ne fait pas : un **congé en tore** n'est cherché qu'autour de l'axe d'un cylindre ou d'un cône déjà trouvé, et un **congé variable** seulement le long d'une arête assez droite (ses sections sont coupées d'équerre à une direction) ; ailleurs, ils deviennent des carreaux de forme libre s'ils sont assez lisses, et sont omis sinon ; les sphères, cônes et congés sont trouvés par échantillonnage aléatoire, de sorte qu'un très petit (quelques triangles) peut être manqué ; la carte d'écart montre la distance du scan aux faces, non l'inverse ; les très grands scans (plus de 300 000 triangles) sont refusés ici. Les faces d'un cylindre à tour complet sont découpées autour des trous, avec la couture placée là où il n'y a pas de trou. Vérifiez chaque face par rapport à votre scan avant de vous y fier.

## Surfaces à partir d'une cage SubD

Sélectionnez un objet maillage composé de quadrilatères (par exemple **Ajouter › Grille** dans l'espace de travail Maillage, façonné à votre guise), ouvrez **Surfaces**, et dans le groupe **Cage SubD** choisissez **Cage SubD en surfaces exactes**. Le maillage est lu comme une cage de subdivision : chaque quadrilatère dont chacun des quatre coins a quatre arêtes, avec ses voisins tout autour, devient une surface B-spline bicubique qui est exactement la surface lisse (Catmull–Clark) de la cage à cet endroit, et non une approximation, et les surfaces voisines se rejoignent en douceur. La ligne de résultat indique combien de quadrilatères sont devenus des surfaces et pourquoi les autres ne l'ont pas été : quadrilatères sur la bordure du maillage, quadrilatères qui touchent un coin à trois, cinq arêtes ou plus, et quadrilatères dont les voisins ne se referment pas. Le maillage de base est utilisé, non le résultat de ses modificateurs. Les surfaces sont des surfaces ordinaires du panneau : vérifiez-les, rognez-les, et **Exporter › STEP** ou **IGES** les écrit exactement.

## Non réalisé

Arrondir des arêtes qui se rencontrent en un coin de faces courbes ou avec des rayons différents (un mélange de sommet), un congé entre des faces qui ne se rejoignent pas, un congé intérieur qui se termine sur une face inclinée ou courbe, et des booléens et congés calculés sur les surfaces sans triangles (ici le moteur de solides travaille sur des triangles dans la tolérance, et chaque point est ensuite replacé sur les surfaces exactes).
