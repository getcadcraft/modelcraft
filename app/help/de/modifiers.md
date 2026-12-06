---
title: Modifikatoren an einem Netz, einer Gruppe oder einer Komponente
summary: Ein Netz skalieren, spiegeln, anordnen, glätten, abschrägen, verfestigen, schneiden und biegen, ohne es zu verändern; eine Gruppe oder Komponente mit demselben Stapel wiederholen oder skalieren; permanent machen, wenn Sie bereit sind.
keywords: Modifikator, Modifikatoren, Stapel, Gruppe, Komponente, skalieren, backen, Quelle bearbeiten, nicht destruktiv, spiegeln, Anordnung, Radialanordnung, Unterteilung, Unterteilungsfläche, glätten, Fase, verfestigen, Dicke, boolesch, schneiden, verdrängen, Rauschen, verschweißen, dezimieren, vereinfachen, Gitter, Käfig, Kurvenverformung, biegen, Schrumpfumhüllung, verformen, verdrehen, verjüngen, strecken, anwenden
from: 5ce97d5a
---

Ein **Modifikator** ändert, was ein Netz zeigt, ohne das Netz selbst zu verändern. Spiegeln Sie eine Hälfte eines Bauteils und modellieren Sie nur diese Hälfte; runden Sie einen Kasten mit einer Unterteilungsfläche ab und bearbeiten Sie weiter den Kasten. Modifikatoren sitzen in einem **Stapel** und wirken der Reihe nach von oben nach unten. Was Sie sehen, exportieren, drucken und rendern, ist das Netz mit jedem eingeschalteten Modifikator.

## Einen Modifikator hinzufügen

1. Wählen Sie ein Netz. Im Arbeitsbereich {{ui:Modell}} steht sein Bereich **Modifikatoren** in {{ui:Objektinfo}}; im Arbeitsbereich {{ui:Netz}} steht er im Bedienfeld rechts.
2. Wählen Sie einen aus {{ui:Modifikator hinzufügen…}}. Er kommt unten in den Stapel.
3. Ändern Sie seine Einstellungen unter seinem Namen. Längen nehmen dieselben Werte wie das Wertefeld, sodass `600mm`, `2'6"` und `(6m)/4` alle funktionieren.

Jede Änderung ist ein Schritt von {{ui:Rückgängig}}: {{key:Mod+Z}} nimmt sie zurück.

## Die Schaltflächen an jedem Modifikator

- Das Kästchen schaltet ihn ein oder aus.
- Die Bildschirm-Schaltfläche zeigt oder verbirgt ihn in der Ansicht (er bleibt im Stapel).
- Die Kamera-Schaltfläche zeigt oder verbirgt ihn in gerenderten Bildern und Videos, sodass ein Modifikator nur für Renderings (oder nur für die Ansicht) sein kann.
- Die Pfeile bewegen ihn im Stapel nach oben oder unten. Die Reihenfolge zählt: Spiegeln, dann unterteilen ergibt eine glatte Naht; unterteilen, dann spiegeln nicht.
- {{ui:Anwenden}} macht die Form zum Teil des Netzes: die Modifikatoren darüber und dieser werden auf das Netz selbst angewendet und verlassen den Stapel. Es ist ein Schritt von {{ui:Rückgängig}}.
- Das Kreuz entfernt ihn.

## Die Modifikatoren

| Modifikator | Was er tut |
| --- | --- |
| Skalieren | Skaliert um den Ursprung des Objekts, mit einem Faktor für Rot, Grün und Blau. Auch auf einer Gruppe oder Komponente. |
| Spiegeln | Fügt eine gespiegelte Kopie über Rot, Grün oder Blau durch den Ursprung des Netzes hinzu und verbindet die Hälften, wo sie sich treffen. |
| Anordnung | Kopiert in einer Reihe (ein Schritt seiner eigenen Größe mal den Zahlen, die Sie angeben, plus ein fester Schritt), rund um eine Achse oder entlang einer Kurve im Modell. Eine Gruppe oder Komponente nimmt die Reihe. |
| Unterteilungsfläche | Glättet das Netz durch Catmull-Clark-Unterteilung. Scharfe Kanten bleiben gefaltet. Renderings können mehr Stufen nutzen als die Ansicht. |
| Fase | Rundet jede Kante, die schärfer ist als der Winkel, den Sie angeben. |
| Verfestigen | Gibt einer Fläche eine Dicke und schließt den Rand. |
| Boolesch | Schneidet weg, verbindet oder behält die Überlappung mit einem anderen Objekt im Modell. Beide müssen geschlossene Volumenkörper sein. |
| Verdrängen | Verschiebt die Fläche durch glattes Rauschen nach innen oder außen. Dieselbe Startzahl ergibt jedes Mal dieselben Unebenheiten. |
| Verschweißen | Verbindet Eckpunkte, die näher als ein Abstand beieinanderliegen. |
| Dezimieren | Behält einen Anteil der Dreiecke und entfernt die, die die Form am wenigsten verändern. |
| Glätten | Entspannt die Eckpunkte in Richtung ihrer Nachbarn. |
| Gitter | Biegt das Netz mit einem Käfig: bewegen Sie die Punkte des Käfigs, und das Netz folgt. |
| Kurvenverformung | Biegt das Netz entlang einer Kurve im Modell, entlang von Rot, Grün oder Blau. |
| Schrumpfumhüllung | Verschiebt jeden Eckpunkt auf den nächsten Punkt eines anderen Objekts. |
| Verformen | Verdreht, biegt, verjüngt oder streckt das Netz entlang von Rot, Grün oder Blau um einen Winkel oder Faktor, den Sie eintippen. Siehe unten. |

## Verformen: verdrehen, biegen, verjüngen, strecken

Wählen Sie {{ui:Verformen (verdrehen, biegen, verjüngen, strecken)}}, dann eine **Art** und eine **Achse**, und tippen Sie den Winkel oder Faktor. Das Netz behält seine eigene Form, bis Sie {{ui:Anwenden}} drücken.

- **Verdrehen** dreht jede Scheibe um die Achse um einen Anteil des Winkels, von nichts am Anfang bis zum ganzen Winkel am Ende. 90 auf Blau dreht die Oberseite gegen die Unterseite um ein Viertel; die Höhe ändert sich nicht.
- **Biegen** krümmt die Achse zu einem Kreisbogen des Winkels, den Sie eintippen, zur ersten der beiden anderen Achsen hin (für Blau ist das Rot, für Rot Grün, für Grün Blau), und behält die Länge entlang der Mitte. 180 auf einem langen Balken dreht die Enden einander zu.
- **Verjüngen** skaliert den Querschnitt von 1 am Anfang bis zum **Faktor** am Ende: 0.5 macht das Ende halb so breit und tief, 1 ändert nichts.
- **Strecken** macht die Achse um den Faktor länger und quer dünner, sodass das Volumen gleich bleibt: 0.5 macht sie 1.5-mal so hoch, 0 ändert nichts.
- **Beginnt bei** und **Endet bei** (0 bis 1 entlang der Achse) begrenzen, wo es wirkt. Der Teil davor bleibt, wie er ist; der Teil danach wird ohne weitere Änderung mitgeführt.
- **… in Ruhe lassen** hält eine der beiden anderen Achsen auf ihrem alten Wert.

Verdrehen, Verjüngen und Strecken wirken um die eigene Achse des Objekts durch seinen Ursprung, wie Skalieren. Der Winkel reicht von −3600 bis 3600 Grad. Ein Netz ohne Länge entlang der Achse wird so angezeigt, wie es ist, mit einem Hinweis. Verformen wird für eine Gruppe oder Komponente nicht angeboten (diese nehmen nur Skalieren und Anordnung).

Noch nicht erprobt: das Animieren der Einstellungen, sehr dichte Netze, Touch. Eine Kopie von ModelCraft von vor diesem Modifikator lässt ein Verformen aus einer Datei weg, die sie öffnet.

## Auf einer Gruppe oder Komponente

Eine Gruppe oder Komponente kann ebenfalls ein Rezept behalten, sodass der Schirm einer Lampe ein **Skalieren** und eine **Anordnung** eines Schirms sein kann, und das Ändern einer Zahl die Lampe ändert.

1. Wählen Sie eine Gruppe oder Komponente. In {{ui:Objektinfo}} listet ihr Bereich **Modifikatoren** den Stapel (anfangs leer).
2. Wählen Sie {{ui:Skalieren}} oder {{ui:Anordnung}} aus {{ui:Modifikator hinzufügen…}}. Die Gruppe wird zu einer Komponente, die **das Original ist, vom Stapel platziert**. Das Original bleibt erhalten: bearbeiten Sie es, und jede Kopie folgt sofort.
3. Skalieren nimmt einen Faktor für Rot, Grün und Blau (`1, 1, 2` verdoppelt die Höhe). Anordnung nimmt die Anzahl der Kopien, einen Schritt als Anteil der bisherigen Größe des Ergebnisses und einen zusätzlichen Schritt in Längen.

Der Stapel läuft von oben nach unten auf den eigenen Achsen des Originals um seinen Ursprung, sodass die Reihenfolge zählt: eine Anordnung von drei Kopien im Abstand von 3 m, dann Skalieren 2 auf Rot, setzt die Kopien 6 m auseinander; zuerst skalieren und dann anordnen hält sie 3 m auseinander. Das Kästchen, die Pfeile und das Kreuz funktionieren wie bei einem Netz; die Ansichts- und Kamera-Schaltflächen sowie Anwenden bei einem einzelnen Modifikator tun es nicht, weil ein Stapel auf einer Gruppe eine einzige Sache ist.

- {{ui:Quelle bearbeiten}} öffnet das Original an Ort und Stelle. Änderungen erscheinen in jeder Kopie; beim Schließen kehren Sie dorthin zurück, wo Sie waren.
- {{ui:Modifikatoren backen}} macht das Ergebnis zu einfachen Kanten und Flächen und nimmt den Stapel weg, in einem Schritt von {{ui:Rückgängig}}. Kopien, die sich überlappen, bleiben als getrennte Geometrie: Backen ist keine Vereinigung.
- Kopien der Komponente teilen das Rezept; {{ui:Eindeutig machen}} trennt es (das Original bleibt geteilt).
- Der Stapel wird in der Datei gespeichert, mit Kopieren und Einfügen sowie mit Rückgängig mitgeführt, und Ungenutzte entfernen behält das Original. Ein Programm, das Modifikatoren nicht kennt, zeigt die Kopien trotzdem.
- Bis zum Backen kann das Ergebnis nicht betreten, zerlegt, in der Größe geändert oder gestreckt werden: es würde bei der nächsten Änderung neu aufgebaut. Jede Stelle sagt es.
- Die Grenzen sind 32 Modifikatoren und 1,000 Kopien. Eine Komponente, die gestreckt werden soll (Strecken), und ein Stapel können noch keine Definition teilen.

## Unterteilungsfläche

Unterteilung glättet ein Netz nach Catmull-Clark: jede Fläche wird zu vierseitigen Flächen, und jede Stufe macht viermal so viele. Ein Kasten mit zwei oder drei Stufen wirkt schon wie eine abgerundete Form, und Sie bearbeiten weiter den Kasten.

- **Stufen in der Ansicht** legen fest, wie glatt es ist.
- **Stufen in Renderings** legen fest, wie glatt gerenderte Bilder und Videos sind; Renderings können mehr Stufen nutzen als die Ansicht.
- **Renderings auf der echten glatten Oberfläche** setzt die Punkte eines gerenderten Netzes auf die Grenzfläche, der die Stufen zustreben, sodass schon zwei Stufen so glatt rendern wie viele.
- **Falten** halten Kanten scharf: wählen Sie im Arbeitsbereich {{ui:Netz}} Kanten und verwenden Sie {{ui:Falte}} (1 bleibt scharf, 0.5 rundet ein wenig, 0 ist glatt). Siehe [Ein Netz bearbeiten](topic:mesh-edit).
- **Die Stufe in der Ansicht bei einem großen Netz senken:** wenn die verlangten Stufen mehr Flächen ergeben würden, als dieser Computer in der Ansicht gut verarbeitet, zeigt die Ansicht eine niedrigere Stufe und sagt, welche. {{ui:Anwenden}} nutzt immer alle Stufen. Wie viele Flächen es sein dürfen, legt die Klasse Ihres Computers unter {{ui:Einstellungen}} › {{ui:Rendering}} › {{ui:Ihr Rechner}} fest.
- Offene Ränder behalten ihre Ecken und bleiben auf der Linie ihrer Kanten.

## Mit einem Gitterkäfig biegen

1. Fügen Sie einen Modifikator {{ui:Gitter}} hinzu und drücken Sie {{ui:Gitterkäfig um das Netz legen}}. Ein Käfig aus 3 × 3 × 3 Punkten erscheint um das Netz, als Drähte gezeichnet.
2. Öffnen Sie den Käfig im Arbeitsbereich {{ui:Netz}} (doppelklicken Sie darauf) und verschieben Sie seine Punkte. Das Netz folgt weich.

:::tip
Ein Käfig ist ein Netz wie jedes andere: blenden Sie ihn mit seinem Tag aus, wenn Sie fertig sind.
:::

## Große Netze

Kleine Stapel werden sofort berechnet. Ein großer wird im Hintergrund auf jedem Kern Ihres Computers berechnet: die Ansicht zeigt das letzte Ergebnis, bis das neue fertig ist. Boolesche Operationen laden den Volumenmodellierer beim ersten Mal; die Ansicht sagt es kurz.

## Was Modifikatoren noch nicht tun

- Gewichte je Eckpunkt (ein auf das Netz gemalter Abfall) für Verdrängen, Glätten und Schrumpfumhüllung.
- Modifikatoren außer Skalieren und der linearen Anordnung auf Drücken/Ziehen-Geometrie (Gruppen und Komponenten): wandeln Sie es zuerst in ein Netz um ({{ui:In Netz umwandeln}}). Spiegeln, eine runde oder Kurven-Anordnung, Biegen und Verjüngen für Gruppen folgen später.
