---
title: Étiquettes : afficher et masquer des ensembles d'éléments
summary: Donner à des groupes et composants une étiquette, comme Mobilier ou Murs, et masquer ou afficher d'un coup tout ce qui porte cette étiquette.
keywords: étiquettes, étiquette, calques, calque, afficher, masquer, visibilité, organiser, mobilier, murs, sans étiquette, renommer l'étiquette, supprimer l'étiquette
from: 88066aac
---

Une étiquette est un nom que vous donnez à des groupes et composants, comme **Mobilier**, **Murs** ou **Site**, pour pouvoir masquer ou afficher d'un coup tout ce qui la porte. Les étiquettes correspondent à ce que les logiciels de CAO appellent des calques. Pour masquer un seul élément à la fois, voir [Masquer, isoler et réafficher](topic:hide-isolate).

## Créer une étiquette

1. Dans {{ui:Étiquettes}}, à droite, cliquez sur {{ui:Ajouter une étiquette}}.
2. Tapez son nom et appuyez sur {{key:Enter}}.

Pour renommer une étiquette, cliquez sur son nom dans {{ui:Étiquettes}}, tapez le nouveau nom et appuyez sur {{key:Enter}}. Deux étiquettes ne peuvent pas porter le même nom.

## Étiqueter des groupes et des composants

1. Sélectionnez un ou plusieurs groupes ou composants.
2. Dans {{ui:Infos sur l'entité}}, choisissez l'étiquette dans {{ui:Étiquette}}. {{ui:Nouvelle étiquette…}} en crée une nouvelle et y affecte la sélection.

{{ui:Sans étiquette}} retire l'étiquette. Le nombre à côté de chaque étiquette dans {{ui:Étiquettes}} indique combien de groupes et de composants la portent.

Étiquetez des groupes et des composants, non des faces et arêtes libres : dessinez d'abord en groupes les éléments que vous voulez étiqueter (sélectionnez-les, puis {{key:Shift+G}}).

## Masquer et afficher

Cliquez sur l'œil à côté d'une étiquette. Tout ce qui porte cette étiquette sort de la vue, où qu'il soit dans le modèle (y compris à l'intérieur d'autres groupes), et les clics et accrochages passent à travers. Cliquez à nouveau sur l'œil pour l'afficher. Les éléments {{ui:Sans étiquette}} sont toujours affichés.

Si vous modifiez à l'intérieur d'un groupe dont vous masquez l'étiquette, le groupe se ferme.

## Trier l'arborescence par étiquette

L'{{ui:Arborescence}} a un choix de tri au-dessus de sa liste : {{ui:Ordre de création}}, {{ui:Nom}} ou {{ui:Tag}}. Avec {{ui:Tag}}, la liste se lit sous forme d'en-têtes, un par étiquette dans l'ordre du panneau {{ui:Étiquettes}}, chacun avec son nombre et les objets qu'il contient, par nom (Chaise 2 avant Chaise 10). {{ui:Sans étiquette}} vient en dernier. Une étiquette sans objet à ce niveau n'a pas d'en-tête.

- L'en-tête d'une étiquette masquée est grisé, et ses objets restent listés. Son œil la rend de nouveau visible.
- Cliquez sur un en-tête, ou appuyez sur {{key:Enter}} sur celui-ci, pour sélectionner tous ses objets à ce niveau. Les touches fléchées parcourent les en-têtes et les lignes.
- Faites glisser un objet sur un en-tête et il prend cette étiquette. Déposez-le sur {{ui:Sans étiquette}} et l'étiquette est effacée. Chaque dépôt est une étape d'annulation.
- À l'intérieur d'un groupe ouvert, ce niveau est regroupé de la même façon. Les groupes imbriqués sous une ligne restent comme ils ont été créés.

Le choix est conservé dans ce navigateur seulement, non dans le fichier : un fichier s'ouvre sur {{ui:Ordre de création}} sur un autre ordinateur. Le tri ne modifie ni le modèle ni l'ordre dans lequel les objets ont été créés.

## Supprimer une étiquette

Cliquez sur la corbeille à côté. Ce qui portait l'étiquette devient {{ui:Sans étiquette}} et s'affiche.

## À savoir

- Les étiquettes, leurs noms et celles qui sont masquées sont enregistrés dans le fichier ModelCraft. Copier un groupe étiqueté dans un autre modèle emporte son étiquette.
- Masquer et afficher une étiquette, et toute autre modification des étiquettes, constituent une étape d'annulation.
- Les exports incluent tout, y compris les étiquettes masquées, comme pour les éléments masqués.
- Les calques des plans de site DWG et DXF ne deviennent pas encore des étiquettes : tout le dessin arrive en un seul groupe.
