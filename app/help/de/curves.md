---
title: Kurvenobjekte
summary: Bézier-, NURBS- und Kurven aus geraden Segmenten zeichnen, ihnen eine Stärke, eine Breite oder eine Verjüngung geben, flache Kurven füllen, Text als Kurve setzen und sie in Netze umwandeln.
keywords: Kurve, Kurven, Bézier, NURBS, Spline, Splines, Pfad, Rohr, Leitung, Kabel, Seil, Fase, Extrudieren, Verjüngung, Neigung, Radius, Füllen, Profil, Text, Buchstaben, Logo, Kurve zu Netz
from: 7b51a913
---

Ein **Kurvenobjekt** ist eine Kurve, die eine Form bildet: ein Rohr entlang der Kurve (Fase), ein Band (Extrudieren), ein sich verjüngendes Horn (Verjüngung) oder – wenn sie flach und geschlossen ist – eine gefüllte Platte oder Buchstaben. Die Form folgt der Kurve: Verschieben Sie einen Punkt, bewegt sich das Rohr mit. Ist die Form richtig, wandeln Sie sie in ein Netz um.

## Eine Kurve hinzufügen

Wählen Sie in der Liste {{ui:Arbeitsbereich}} den Eintrag {{ui:Kurve}} und drücken Sie {{ui:Hinzufügen}}:

| Art | Was es ist |
| --- | --- |
| Bézier-Kurve, Bézier-Kreis | Verläuft durch ihre Punkte; jeder Punkt hat zwei Griffe, die die Richtung der Kurve festlegen |
| NURBS-Kurve, NURBS-Kreis, Pfad | Glatt, zu ihren Punkten hin gezeichnet (sie beginnt und endet an ihren Endpunkten); jeder Punkt hat ein Gewicht |
| Text | Ihr Text als flache, gefüllte Buchstabenumrisse |

Eine neue Kurve erhält ein dünnes Rohr, damit sie sichtbar und auswählbar ist; setzen Sie ihre Fasentiefe auf 0 für eine reine Kurve.

Sie können auch von einer gezeichneten Form ausgehen: Wählen Sie im Arbeitsbereich {{ui:Modell}} einen Bogen, einen Kreis, ein Polygon oder eine gezeichnete Kurve und drücken Sie in {{ui:Objektinfo}} auf {{ui:Ein Kurvenobjekt erstellen}}. Die gezeichneten Linien bleiben erhalten.

## Punkte bearbeiten

Doppelklicken Sie auf ein Kurvenobjekt (oder wählen Sie es und wählen Sie {{ui:Kurve}}), um es zu bearbeiten.

- Klicken Sie auf einen Punkt oder Griff (Shift fügt hinzu oder entfernt); ziehen Sie ihn, um ihn zu verschieben. Ziehen Sie auf leerer Fläche, um mit einem Rahmen zu wählen.
- {{ui:Verlängern}} ({{key:E}} oder {{key:Ctrl}}+Klick) fügt einen Punkt nach dem gewählten Ende an der Zeigerposition hinzu.
- {{ui:Unterteilen}} ({{key:W}}) setzt zwischen jedes Paar gewählter Nachbarn einen Punkt; eine Bézier-Kurve behält ihre Form.
- {{ui:Verschieben}}, {{ui:Drehen}}, {{ui:Skalieren}} bewegen die gewählten Punkte mit dem Zeiger (Modellierer-Tasten {{key:G}} {{key:R}} {{key:S}}, Drücken/Ziehen-Tasten {{key:M}} {{key:Q}} {{key:S}}); klicken Sie zum Übernehmen, {{key:Esc}} bricht ab.
- {{ui:Schließen}} ({{key:C}}) schließt eine offene Spline oder öffnet eine geschlossene; {{ui:Umkehren}} ({{key:Shift+R}}) durchläuft sie in der anderen Richtung.
- Bézier-Griffe: {{ui:Glätten}} ({{key:V}}) richtet sie für eine glatte Kurve aus, {{ui:Ecke}} ({{key:Shift+V}}) zeigt sie zu den Nachbarn, {{ui:Frei}} ({{key:Alt+V}}) lässt sie dort, wo Sie sie gesetzt haben. Das Ziehen eines Griffs macht ihn frei.
- {{ui:Bézier}}, {{ui:NURBS}} und {{ui:Poly}} ändern den Typ der gewählten Splines und behalten die Punkte.

Jede Änderung ist ein einzelner Schritt von {{ui:Rückgängig}}.

## Form

Die Einstellungen stehen im Bedienfeld (und in {{ui:Objektinfo}} im Arbeitsbereich {{ui:Modell}}):

- **Form:** 3D-Kurven verlaufen beliebig; eine flache Kurve bleibt in ihrer Ebene und kann gefüllt werden.
- **Geschlossene Splines füllen** (flach): die Umrisse werden zu einer Platte; ein Umriss innerhalb eines anderen ist ein Loch, sodass Buchstaben ihre Löcher behalten.
- **Extrudieren:** die halbe Breite des Bands (offene oder 3D-Kurven) oder die halbe Dicke der Platte (gefüllt).
- **Fasentiefe** und **Rundung:** ein rundes Rohr entlang der Kurve (mit Extrudieren: ein gerundetes Band); bei einer gefüllten Form eine abgerundete Kante.
- **Entlang verjüngen:** skaliert gleichmäßig entlang jedes Splines, zum Beispiel `1, 0.2` für ein Horn, `0, 1, 0` für eine Spindel.
- **Glätte** und bei NURBS die **Ordnung**: wie fein sie gezeichnet wird und wie glatt (2 gerade … 6 am glattesten).
- Bei ausgewählten Punkten: **Radius** (die Dicke des Rohrs an dieser Stelle, multipliziert mit der Fase), **Neigung** (dreht das Band um die Kurve) und bei NURBS das **Gewicht**.

Modifikatoren wirken auf einem Kurvenobjekt wie auf einem Netz: eine Anordnung entlang der Kurve, eine Spiegelung, eine Unterteilungsfläche. Siehe [Modifikatoren an einem Netz](topic:modifiers).

## Eine geschlossene Kurve aufblasen

Zeichnen Sie den Umriss eines Kissens, eines Blatts oder eines weichen Logos und erhalten Sie den aufgeblasenen Körper in einem Schritt. Öffnen Sie ein geschlossenes, flaches Kurvenobjekt im Arbeitsbereich {{ui:Kurve}} (ein Bézier-Kreis, ein geschlossener Spline, Text als Kurve) und wählen Sie {{ui:Aufblasen}}. Er steht auch in der Gruppe {{ui:Zeichnen}} des Arbeitsbereichs {{ui:Modell}}, wenn genau ein geschlossenes, flaches Kurvenobjekt gewählt ist.

Ein neues Objekt erscheint neben der Kurve, während ein Bedienfeld geöffnet bleibt; ändern Sie es live. Dann behält {{ui:OK}} es als einen Schritt von {{ui:Rückgängig}}, {{ui:Abbrechen}} lässt nichts zurück.

- **Höhe:** eine Länge oder ein Anteil der breitesten Stelle (**Höhe ist** ein Anteil: 0.5 macht aus einem Kreis eine Kugel).
- **Profil:** Rund (eine weiche Linse), Flache Oberseite (ein Kissen mit ebener Mitte) oder Spitz (ein Zelt). Die Form ist dort am höchsten, wo sie am breitesten ist, und niedrig an einer schmalen Spitze.
- **Seiten:** beide Seiten oder eine Seite mit flacher Rückseite.
- **Detail:** der Abstand der Punkte. Kleiner ist glatter und erzeugt viel mehr Dreiecke; Formen, die schmaler sind als der Abstand, werden flach.
- **Kurve folgen:** solange angehakt, baut das Bearbeiten der Kurve die Form neu auf. Das Bearbeiten der Form selbst im Arbeitsbereich {{ui:Netz}} oder {{ui:Bildhauen}} fragt zuerst nach und beendet dann die Verbindung (sie kann nicht erneut verbunden werden).

Umrisse mit Löchern (ein Ring, der Buchstabe O) bleiben in der Mitte offen. Das Ergebnis ist ein geschlossenes Netz ohne offene Kanten, sodass die Druckprüfung es annimmt. Die Flächen sind Dreiecke, auch am Rand. {{ui:Aufblasen}} lehnt eine Kurve ab, die offen ist, aus ihrer Ebene gebogen ist oder sich selbst schneidet; es zeigt eine Meldung und erzeugt nichts.

Nicht umgesetzt: unterschiedliche Höhen an markierten Punkten. Nicht getestet: Umrisse mit mehr als 5.000 Punkten und Text mit vielen kleinen Inseln.

## In ein Netz umwandeln

{{ui:In Netz}} (im Arbeitsbereich {{ui:Kurve}} oder in {{ui:Objektinfo}} {{ui:Kurve zu Netz}}) macht das Kurvenobjekt zu dem Netz, das es jetzt zeigt; seine Modifikatoren bleiben obenauf. Danach bearbeiten Sie es im Arbeitsbereich {{ui:Netz}}. {{ui:Rückgängig}} macht die Umwandlung wieder rückgängig.

Um Kurven aus einem Volumenkörper zu gewinnen, schneiden Sie ihn auf Höhen mit [Konturen](topic:contours-from-objects).

Siehe auch [Netze](topic:meshes) und [Ein Netz bearbeiten](topic:mesh-edit).
