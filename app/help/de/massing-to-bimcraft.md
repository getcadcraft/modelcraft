---
title: Baukörper an BimCraft senden
summary: Drücken-/Ziehen-Baukörper als Baukörper-Optionen an BimCraft übergeben, mit Geschossen, Grundfläche, Bruttogeschossfläche und Volumen, die aus jedem Volumenkörper abgeleitet werden.
keywords: Baukörper, Masse, Konzept, Optionen, bimcraft, ifc, bim, Drücken Ziehen, Geschosse, Stockwerke, Bruttogeschossfläche, Grundfläche, Volumen, senden, übergeben, Gebäudemasse, Stufe 2
from: c36777e2
---

## Was Sie tun

Verwandeln Sie die Blöcke, die Sie mit Drücken/Ziehen modelliert haben, in Baukörper-Optionen, die BimCraft versteht, damit das Konzept als Gebäudemodell weiterläuft.

## Vorher

Machen Sie jede Masse zu einer **Gruppe** oder **Komponente** und benennen Sie sie. Jede wird zu einer Option. Lose Geometrie wird nicht gesendet.

## Senden

1. Wählen Sie die Gruppen, die gesendet werden sollen. Ist nichts gewählt, geht jede oberste Gruppe und Komponente.
2. Wählen Sie {{ui:Exportieren}}, dann {{ui:Baukörper an BimCraft…}}.
3. Geben Sie den {{ui:Name des Optionssatzes}} und die {{ui:Geschosshöhe}} ein.
4. Prüfen Sie die Liste: Geschosse, Grundfläche, Bruttogeschossfläche und Volumen jeder Option.
   Wählen Sie die {{ui:IFC-Version}} für die Datei: {{ui:IFC 4.3 (ADD2)}} oder {{ui:IFC4 (ADD2 TC1)}}. Sie gilt für Senden und für Speichern.
5. Wählen Sie **An BimCraft senden**, um BimCraft in einem neuen Tab mit den Optionen zu öffnen, oder {{ui:Als IFC speichern}}, um die Datei herunterzuladen und dort selbst zu öffnen.

In BimCraft sind die Optionen unter „Baukörper-Optionen im Modell“ aufgelistet. Dort kann eine zur aktuellen Option gemacht und zu Wänden und Decken entwickelt werden.

## Wie ein Volumenkörper zur Masse wird

- **Geschosse** sind die Höhe des Körpers geteilt durch die Geschosshöhe, gerundet und mindestens eins. Die Geschosse teilen dann die Höhe des Körpers gleichmäßig, sodass ein 10-m-Block bei 3-m-Geschossen 3 Geschosse zu je 3.33 m hat.
- **Die Fläche eines Geschosses** ist die Fläche des eigenen horizontalen Schnitts des Körpers auf Höhe dieses Geschosses. Ein Block, der zurücktritt, hat kleinere obere Geschosse, und die Bruttogeschossfläche ist ihre Summe.
- **Die Grundfläche** ist der Umriss des Schnitts direkt über der Basis des Körpers.
- **Das Volumen** ist das des Körpers selbst.

In der IFC-Datei ist jede Option ein Gebäudeelement-Proxy (die Grundfläche, auf die Höhe des Körpers gehoben) mit einem Raum je Geschoss, der die Bruttofläche des Geschosses trägt. Alle Optionen teilen sich ein Gebäude, mit so vielen Geschossen wie die höchste Option.

## Vereinfachte Formen

Ein einfacher aufrechter Block geht genau so hinüber, wie modelliert. Alles andere wird trotzdem gesendet, und die Liste sagt, warum seine Form vereinfacht wird:

- **Seine Geschossflächen sind nicht alle so groß wie seine Basis** (er tritt zurück oder ist geneigt): die Masse in BimCraft ist der Grundriss, auf die volle Höhe gehoben, aber die Geschossflächen und das Volumen sind die des Körpers selbst.
- **Der Körper ist nicht geschlossen**: Geschosse, deren Schnitt nicht geschlossen werden kann, werden nicht gemessen und zählen als nichts. Schließen Sie den Körper ({{ui:Objektinfo}} sagt „Volumenkörper: Ja“) für vollständige Werte.
- **Seine Basis hat mehr als einen Umriss**: der größte wird als Grundfläche verwendet.

## Gut zu wissen

- {{ui:IFC für BimCraft (.ifc)}} ist ein anderer Export: er sendet nur Formen und Namen, ohne Geschosse oder Flächen.
- Nichts wird hochgeladen. Die Datei wird dem BimCraft-Tab auf diesem Computer übergeben.
