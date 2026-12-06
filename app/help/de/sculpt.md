---
title: Ein Netz bildhauern
summary: Ein Netz wie Ton mit Pinseln formen – Zeichnen, Ton, Glätten, Greifen, Aufblasen, Falte, Kneifen, Abflachen –, Teile mit einer Maske schützen, über X spiegeln und Detail dort hinzufügen, wo Sie formen.
keywords: Bildhauen, Bildhauerei, Pinsel, Ton, zeichnen, glätten, greifen, aufblasen, Falte, kneifen, abflachen, Maske, Symmetrie, spiegeln, Detail, dynamische Topologie, Stift, Druck, Tablet, Eingabestift
from: 8eb8dde6
---

Der Arbeitsbereich {{ui:Bildhauen}} formt ein Netz mit Pinseln, wie mit Ton: Sie ziehen über die Fläche, und sie steigt, sinkt, glättet sich oder folgt dem Zeiger unter einem runden Pinsel, am stärksten in der Mitte und zum Rand hin auf nichts verblassend.

## Starten

Wählen Sie ein Netz und klicken Sie in der Liste {{ui:Arbeitsbereich}} auf {{ui:Bildhauen}}. Eine Gruppe oder Komponente wird zuerst zu einem Netz, wie im Arbeitsbereich {{ui:Netz}}. Pinsel wirken auf die Eckpunkte des Netzes, daher nehmen Netze mit mehr davon feinere Formen: unterteilen Sie es zuerst ({{ui:Unterteilen}} im Arbeitsbereich {{ui:Netz}} oder ein angewendeter Modifikator Unterteilungsfläche), oder schalten Sie {{ui:Detail}} ein.

## Pinsel

| Pinsel | Taste | Was er tut |
| --- | --- | --- |
| {{ui:Zeichnen}} | {{key:D}} | Hebt die Fläche unter dem Pinsel |
| {{ui:Ton}} | {{key:C}} | Baut flache Schichten auf und füllt zuerst die Mulden |
| {{ui:Glätten}} | {{key:S}} | Gleicht Unebenheiten aus; {{key:Shift}} halten, um mit jedem Pinsel zu glätten |
| {{ui:Greifen}} | {{key:G}} | Zieht die Fläche mit dem Zeiger mit |
| {{ui:Aufblasen}} | {{key:I}} | Bläht die Fläche in ihrer eigenen Richtung auf |
| {{ui:Falte}} | {{key:Shift+C}} | Schneidet eine scharfe Rille |
| {{ui:Kneifen}} | {{key:P}} | Zieht die Fläche zur Mitte des Pinsels |
| {{ui:Abflachen}} | {{key:T}} | Drückt die Fläche zu ihrer durchschnittlichen Ebene |
| {{ui:Maske}} | {{key:M}} | Malt eine Maske, die die Fläche vor den anderen Pinseln schützt |

Halten Sie {{key:Ctrl}} beim Streichen, um in die andere Richtung zu arbeiten (senken statt heben, ein Grat statt einer Rille, die Maske entfernen), oder schalten Sie {{ui:Entfernen}} ein.

## Größe und Stärke

Die Größe des Pinsels ist in Pixeln auf dem Bildschirm, sodass sie sich gleich anfühlt, wie weit Sie auch zoomen: {{key:[}} und {{key:]}} machen ihn kleiner und größer, {{key:Shift+[}} und {{key:Shift+]}} ändern seine Stärke. Das Bedienfeld zeigt beides.

Mit einem Stift auf einem Tablet macht stärkeres Drücken den Pinsel größer und stärker; das Bedienfeld schaltet beides ab.

## Spiegeln, Maske und Detail

- {{ui:Spiegeln X}} ({{key:X}}) bildhauert beide Seiten über Rot gleichzeitig, für Flächen und Figuren.
- Die Maske wird beim Bildhauern dunkler angezeigt. {{ui:Maske löschen}} ({{key:Alt+M}}) nimmt sie weg, {{ui:Maske umkehren}} ({{key:Ctrl+I}}) maskiert, was frei war, und gibt frei, was maskiert war. Die Maske wird mit dem Netz gespeichert.
- {{ui:Detail}} fügt Dreiecke dort hinzu, wo Sie bildhauern: Kanten, die länger sind als die Größe, die im Bedienfeld eingestellt ist (Pixel auf dem Bildschirm), werden unter dem Pinsel geteilt. Es braucht ein Netz aus Dreiecken und fragt, ob es zuerst eines erstellen soll.

Jeder Strich ist ein Schritt von {{ui:Rückgängig}}.

:::note
Detail fügt nur Dreiecke hinzu; es entfernt keine, die winzig geworden sind. Ein {{ui:Neu vernetzen}} (im Arbeitsbereich {{ui:Netz}}) gleicht das ganze Netz wieder aus.
:::

Siehe auch [Ein Netz bearbeiten](topic:mesh-edit), [Netze](topic:meshes) und [Modifikatoren an einem Netz](topic:modifiers).

Eine mit {{ui:Aufblasen}} erstellte Form (siehe [Kurven](topic:curves)) ist mit ihrer Kurve verbunden; sie zu bildhauern, fragt zuerst, dann endet die Verbindung.
