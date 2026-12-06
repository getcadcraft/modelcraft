---
title: Maße ablesen und Hilfslinien setzen
summary: Längen und Flächen ablesen, zwischen zwei Punkten mit dem Maßband messen und Hilfslinien und Punkte festlegen, an denen Sie zeichnen.
keywords: messen, Maßband, Winkelmesser, Winkel, Winkel-Hilfslinie, Hilfslinie, Hilfsgerade, Konstruktionslinie, Abstand, Bemaßung, Länge, Fläche, Versatz, Layout, Hilfspunkt
from: 0aa9ea92
---

## Maße ablesen, ohne zu messen

Wählen Sie etwas und schauen Sie in {{ui:Objektinfo}}:

- Eine Kante zeigt ihre **Länge**.
- Eine Fläche zeigt ihre **Fläche** und wie viele Löcher sie hat.
- Mehrere Flächen zeigen ihre **Gesamtfläche**.
- Eine Gruppe oder Komponente zeigt ihre **Größe** (Breite × Tiefe × Höhe des Kastens darum) und, wenn sie ein geschlossener Volumenkörper ist, ihr **Volumen**.
- Ohne Auswahl zeigt {{ui:Objektinfo}} die Größe des ganzen Modells.

Längen und Flächen verwenden die Einheit im Auswahlfeld unten rechts. Ein Modell in Millimetern zeigt Flächen ab 0.01 m² in Quadratmetern (ein 4 × 3 m großer Raum zeigt „12 m²“).

Beim Zeichnen zeigt das Wertefeld die Länge, Größe, den Radius oder den Abstand live, daher müssen Sie selten nachmessen.

Um eine Größe nach dem Zeichnen zu ändern, wählen Sie eine Kante oder eine Gruppe und tippen Sie die Länge oder Größe in {{ui:Objektinfo}} neu ein. Oder setzen Sie eine [Bemaßung](topic:dimensions) und tippen Sie darin eine neue Länge ein.

## Zwischen zwei Punkten messen

1. Drücken Sie {{key:T}} für das {{ui:Maßband}}.
2. Klicken Sie auf einen Punkt: eine Ecke, einen Mittelpunkt, einen Punkt auf einer Fläche oder den Boden. (Klicken auf eine Kante macht etwas anderes; siehe unten.)
3. Bewegen Sie sich zum zweiten Punkt. Die Spitze und das Wertefeld ({{ui:Länge}}) zeigen den Abstand. Es rastet auf Punkte und auf die roten, grünen und blauen Richtungen ein.
4. Klicken Sie. Die Statusleiste sagt „Gemessen 4' 6"“, und ein **Hilfspunkt** bleibt am zweiten Punkt.

Um den Hilfspunkt stattdessen in einem genauen Abstand zu setzen, tippen Sie nach dem ersten Klick den Abstand und drücken {{key:Enter}}: er geht in die Richtung, in die Sie zeigen.

## Eine Hilfslinie setzen

Eine Hilfslinie ist eine endlose gestrichelte Linie, parallel zu einer Kante, in einem Abstand, den Sie wählen. Verwenden Sie Hilfslinien, um einen Rücksprung, eine Geschosshöhe oder den Beginn eines Fensters festzulegen.

1. Drücken Sie {{key:T}}.
2. Klicken Sie auf eine **Kante** (nicht auf ihr Ende). Die Spitze sagt „Auf Kante“.
3. Bewegen Sie sich von der Kante weg, auf die Seite, wohin die Hilfslinie soll. Eine gestrichelte Linie folgt, parallel zur Kante, und das Wertefeld ({{ui:Versatz}}) zeigt den Abstand.
4. Klicken Sie oder tippen Sie den Versatz und drücken Sie {{key:Enter}}: `1.5m`, `5'`.

   Die Statusleiste sagt „Hilfslinie 1.5 m von der Kante.“

Beginnen Sie auf einer bestehenden Hilfslinie, entsteht eine weitere parallel zu ihr, sodass Sie ein Raster von einer Hilfslinie aus absetzen können.

Tippen Sie einen Versatz, ohne zuerst von der Kante wegzugehen, kann ModelCraft nicht erkennen, welche Seite Sie meinen: „Bewegen Sie sich zuerst von der Kante weg, um die Seite zu zeigen.“

## Eine Hilfslinie im Winkel: Winkelmesser

1. Klicken Sie in der Gruppe {{ui:Ändern}} auf {{ui:Winkelmesser}}.
2. Klicken Sie auf den Mittelpunkt: den Punkt, durch den die Hilfslinie geht. Auf einer Fläche liegt der Winkelmesser auf dieser Fläche; sonst liegt er flach. Nach diesem Klick stellen {{key:Right}}, {{key:Left}} oder {{key:Up}} ihn rechtwinklig zu Rot, Grün oder Blau (erneut drücken, um es rückgängig zu machen).
3. Klicken Sie auf einen Punkt, der 0° festlegt, zum Beispiel entlang einer Kante.
4. Bewegen Sie sich zum gewünschten Winkel und klicken Sie: er rastet in 15°-Schritten ein. Oder tippen Sie den Winkel in Grad, etwa `22.5`, und drücken Sie {{key:Enter}}; die Hilfslinie geht zu der Seite, auf der der Zeiger steht.

Die Hilfslinie geht im Winkel durch den Mittelpunkt. Zeichnen Sie entlang ihr mit {{ui:Linie}} für eine Dachneigung, eine Fase oder eine schräge Wand.

## Gegen Hilfslinien zeichnen

Zeichenwerkzeuge rasten auf Hilfslinien („Auf Hilfslinie“) und Hilfspunkte („Hilfspunkt“) ein und dorthin, wo eine Hilfslinie eine Achsrichtung kreuzt. Beginnen Sie ein Rechteck dort, wo sich zwei Hilfslinien kreuzen, um es genau zu platzieren.

## Hilfslinien entfernen

- Eine Hilfslinie: klicken Sie mit {{ui:Wählen}} darauf und drücken Sie {{key:Delete}}, oder klicken Sie mit dem {{ui:Radierer}} darauf.
- Alle Hilfslinien: klicken Sie bei nichts Gewähltem in {{ui:Objektinfo}} auf {{ui:Alle Hilfslinien löschen}}.

Hilfslinien werden in der `.modelcraft`-Datei gespeichert. Sie werden in kein anderes Format exportiert.

## Referenzbilder

Um stattdessen die 3D-Kamera auf eine Fotografie einzustellen (damit die Achsen des Modells auf dem Foto liegen), verwenden Sie [Foto angleichen](topic:match-photo).
{{ui:Ansichten}} › {{ui:Referenzbilder…}} öffnet einen Bereich im Seitenpanel für Bilder, über die Sie zeichnen möchten: ein Foto, einen gescannten Plan, eine Skizze. Wählen Sie zuerst die Ebene ({{ui:Boden}}, {{ui:Vordere Wand}}, {{ui:Rechte Wand}} oder {{ui:Ausgewählte Fläche}}, nachdem Sie eine Fläche gewählt haben), dann {{ui:Bild hinzufügen…}} (PNG, JPEG oder WebP; ein großes Bild wird auf 2048 Pixel an der langen Seite beschnitten).

- **In der Datei gespeichert, nicht im Modell.** Das Bild wird mit dem Modell gespeichert, ist aber nie ein Volumenkörper oder eine Fläche, rastet nie ein und wird nie gewählt, und es erscheint nie in einem Export oder einem Rendering. Ein Bild der Ansicht (ein Screenshot, den Sie speichern) zeigt, was auf dem Bildschirm ist, einschließlich Bildern; blenden Sie sie also zuerst aus, wenn sie dort nicht erscheinen sollen.
- **Durchsichtig, ausblenden, sperren.** Der Schieber stellt ein, wie durchsichtig es ist; {{ui:Ausblenden}} hört auf, es zu zeichnen; {{ui:Sperren}} verhindert {{ui:Verschieben}}, {{ui:Skalieren}}, getippte Änderungen und Spiegelungen, bis Sie es entsperren.
- **Breite, Drehung, Spiegelung.** Tippen Sie seine Breite (in der Einheit des Modells) oder einen Winkel, oder verwenden Sie {{ui:Um 90 drehen}}, {{ui:Links-rechts spiegeln}} und {{ui:Oben-unten spiegeln}}. {{ui:Platzieren auf:}} verschiebt es auf eine andere Ebene.
- **Verschieben.** Klicken Sie auf einen Punkt des Bildes, dann dorthin, wo er hin soll.
- **Skalieren.** Klicken Sie auf zwei Punkte des Bildes, deren echten Abstand Sie kennen, und tippen Sie dann diesen Abstand (zum Beispiel `12 m`). Das Bild wächst oder schrumpft um den ersten Punkt, sodass die beiden Punkte genau so weit auseinander liegen.
- **Geradeziehen.** Für ein schräg aufgenommenes Foto: klicken Sie auf die vier Ecken von etwas bekannter Größe im Foto (oben links, oben rechts, unten rechts, unten links), dann tippen Sie seine Größe als `6 m x 4 m`. Das Bild wird neu gezeichnet, als sähe man es gerade, 6 m breit, und dorthin gesetzt, wo Sie geklickt haben. Sich kreuzende oder auf einer Linie liegende Ecken werden abgelehnt. Das Originalfoto wird nicht behalten: {{ui:Bildänderung rückgängig machen}} bringt es zurück.

Das Panel hat ein eigenes {{ui:Rückgängig}} und {{ui:Wiederholen}} (30 Schritte), getrennt von dem des Modells.
