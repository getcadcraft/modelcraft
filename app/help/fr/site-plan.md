---
title: Modéliser sur un plan de site à partir d'un DWG ou DXF
summary: Importer un plan de site ou d'étage de CAO sous forme de lignes au sol, répondre à la question des unités, et le retracer en faces et en volumes.
keywords: plan de site, dwg, dxf, cao, importer, croquis, esquisse, photo de croquis, croquis à la main, croquis sur napkin, photo, papier, couleurs de stylo, blocs dynamiques, états de visibilité, texte, hachure, spline, ellipse, face 3d, tracer, plan d'étage, lot, limite de propriété, unités, fond de plan, contexte, couleurs de stylo
from: ce2ad137
---

ModelCraft peut importer les lignes d'un dessin de CAO 2D, un plan de site ou un plan d'étage, et les poser au sol pour que vous puissiez modéliser par-dessus.

## Importer le dessin

1. Cliquez sur {{ui:Importer}} dans le groupe {{ui:Fichier}} (ou déposez le fichier sur la vue 3D).
2. Choisissez un fichier `.dwg` ou `.dxf`.

   Un gros DWG prend un moment : la barre d'état affiche « Lecture de plan.dwg… » jusqu'à ce qu'il soit chargé.

3. Si le dessin n'indique pas quelles sont ses unités, une boîte de dialogue intitulée « Unités du dessin » demande : « Que vaut une unité du dessin ? » Choisissez {{ui:Pouces}}, {{ui:Pieds}}, {{ui:Millimètres}} ou {{ui:Mètres}}. La plupart des plans de site américains sont dessinés en pieds, les plans architecturaux en pouces, et les plans métriques en millimètres.

   Le dessin arrive comme un groupe d'arêtes au sol, sélectionné, et la vue fait un zoom dessus. La barre d'état indique combien d'arêtes sont arrivées, par exemple « Importé site.dwg : 1697 arêtes au sol, dans un groupe. Décomposez-le pour dessiner directement dessus. »

## Ce qui arrive

- Lignes, polylignes (avec leurs arcs), cercles et arcs, et blocs avec tout ce qu'ils contiennent, depuis l'**espace objet** uniquement. Les courbes deviennent de courts morceaux droits.
- Lignes, polylignes, arcs, cercles, ellipses et splines se posent à plat sur le sol, comme arêtes.
- **Les hachures** deviennent des faces au sol, avec leurs îlots comme trous, de sorte que vous puissiez pousser/tirer une zone hachurée immédiatement.
- **Les faces 3D** et les remplissages de solides deviennent des faces ; les faces 3D gardent leurs hauteurs.
- **Le texte** (texte d'une ligne, texte multiligne et valeurs d'attributs) est dessiné comme arêtes dans une écriture simple monotrait, à la hauteur, à l'angle et à l'alignement propres du texte. Sa police n'est pas celle du dessin, de sorte que les mots peuvent être un peu plus longs ou plus courts. Les caractères pour lesquels l'écriture n'a pas de forme sont dessinés comme de petites boîtes et comptés.
- **Les cotes** sont dessinées comme le montre le dessin (leurs lignes, flèches et textes, comme arêtes et faces).
- **Les blocs dynamiques** arrivent comme le montre le dessin : chaque bloc placé dans l'état de visibilité où il a été enregistré, et seulement les lignes de cet état. La barre d'état les liste avec les états affichés et les autres états que chacun possède, par exemple « Receptacle affiché en Duplex ×38, GFI ×7 (états : Duplex, GFI) ». ModelCraft ne change pas d'état.
- **Solides 3D, régions et corps** (les données ACIS du dessin) arrivent comme leurs propres groupes : un solide fermé comme solide, une région ou un corps ouvert comme faces. Les faces planes arrivent entières ; les faces courbes (cylindres, cônes, sphères, tores, surfaces spline simples) en petits triangles avec des arêtes douces entre eux, de sorte que seules les arêtes propres du solide se voient. Une face d'un autre type de surface est omise et listée : « Pas encore dessiné (solides 3D) : … ».
- Non importés : points, tableaux, multirepères, images et autres types d'objets. La barre d'état les liste par type, par exemple « Non importé : 12 POINT. » Tout ce qui se trouve sur une présentation (espace papier) est aussi omis, sans être listé.
- Les calques ne sont pas conservés : toutes les lignes arrivent de la même façon.

Si le dessin est loin de son origine (coordonnées de plan de référence, par exemple), il s'importe tout de même, mais il peut atterrir loin de l'origine de ModelCraft. Les dessins à plus de 10 000 km de leur origine sont refusés : déplacez d'abord le dessin plus près de 0,0 dans le logiciel de CAO.

## Comment les faces courbes des solides 3D sont dessinées

Lorsque le DWG ou DXF contient des solides 3D d'un autre logiciel, l'import demande **Faces courbes des solides 3D** avant de les lire : **Grossier** (15° entre les morceaux, moins de triangles), **Normal** (7,5°, comme avant), **Fin** (3,75°, plus rond, plus lourd) ou **Personnalisé** avec trois limites : l'angle entre morceaux voisins en degrés, la distance à la vraie face et la plus longue arête, ces deux dernières dans les unités du fichier (0 signifie aucune limite). La boîte de dialogue indique approximativement combien de triangles représente le choix, et la barre d'état indique combien sont arrivés. Les faces planes ne changent jamais, et les faces se rejoignent toujours sans trou.

Si un choix très fin dépasse 2 millions de triangles pour un solide, l'import affiche « Limite atteinte », nomme le réglage utilisé à la place et ne laisse aucune face de côté. Le choix est gardé dans les paramètres de ModelCraft (Paramètres › ModelCraft), et non écrit dans le fichier. Un choix plus fin donne un modèle plus lourd. Il n'est pas proposé pour STEP ni pour les autres formats 3D, ni par solide.

## Retracer en faces

Les lignes importées se referment rarement d'elles-mêmes en faces bien nettes. Deux façons de travailler :

**Garder le plan en fond (recommandé)**

1. Laissez le plan dans son propre groupe.
2. Dessinez votre bâtiment par-dessus avec {{ui:Rectangle}} et {{ui:Ligne}}, en vous accrochant aux coins du plan (« Extrémité ») et à ses arêtes (« Sur l'arête »).
3. Poussez vos faces vers le haut. Le plan reste intact dessous, et vous pouvez effacer tout le groupe plus tard d'un seul clic.

L'accrochage fonctionne entre les groupes : vous pouvez vous accrocher aux coins du plan sans l'ouvrir.

**Dessiner sur les lignes propres du plan**

1. Sélectionnez le groupe du plan et cliquez sur {{ui:Décomposer}}. Ses lignes deviennent des arêtes libres.
2. Là où un contour fermé devrait être une face, tracez une ligne par-dessus l'une de ses arêtes avec {{ui:Ligne}}, d'angle à angle. Lorsque le contour est fermé et plat, la face se remplit en général. Sinon, cherchez un écart ou un chevauchement dans le contour et tracez par-dessus.
3. Poussez-la.

Cela marche mieux sur un plan propre ; sur un relevé chargé, retracer par-dessus est plus rapide.

## Problèmes

- « Ceci est un DXF binaire. Enregistrez-le en DXF ASCII et réessayez. » Enregistrez de nouveau le DXF depuis le logiciel de CAO en ASCII (texte).
- « …ne contient aucune ligne, aucun arc ni aucun cercle dans l'espace objet à importer. » Le dessin est probablement entièrement sur des présentations, ou ne contient que du texte et des hachures.
- « Ce dessin n'a pas pu être lu (…). Il est peut-être endommagé, ou enregistré dans une version DWG que le lecteur ne gère pas… » Les parenthèses indiquent la cause, par exemple « La version DWG AC1009 n'est pas prise en charge ». Enregistrez-le en DXF, ou en DWG d'AutoCAD 2000 à 2018, depuis le logiciel de CAO.
- Le plan a la mauvaise taille : vous avez choisi la mauvaise unité. Annulez ({{key:Mod+Z}}) et réimportez, ou [mettez le groupe à l'échelle](topic:rotate-scale) du bon facteur (12 entre pieds et pouces, 25,4 entre pouces et millimètres).

Pour transformer des courbes de niveau en sol que vous pouvez sculpter, voir [Terrain](topic:terrain).

## À partir d'une photo d'un croquis à la main

{{ui:Fichier}} › {{ui:Importer une photo de croquis…}} prend une photo d'un croquis sur papier (JPEG, PNG ou TIFF ; une photo prise directement avec un téléphone convient) et crée le même type d'arêtes au sol. Indiquez le papier utilisé (ou laissez-le trouver la feuille, prise comme A4) et l'échelle du croquis, 1 : 100 par exemple. Le bord de la feuille est repéré et la photo redressée, l'encre est tracée en lignes et en arcs, et chaque couleur de stylo (noir, rouge, bleu, vert) devient un groupe à part avec une étiquette (**Croquis noir**, **Croquis rouge**, …), le tout dans un groupe nommé d'après la photo. C'est une seule étape d'annulation, et tout se passe sur cet ordinateur : rien n'est envoyé ailleurs.

Lorsqu'aucun bord de feuille ne peut être trouvé, la photo entière est prise comme feuille, et la barre d'état l'indique : mesurez quelque chose que vous connaissez et mettez le groupe à l'échelle si c'est faux. Retracez les lignes en faces comme ci-dessus.
