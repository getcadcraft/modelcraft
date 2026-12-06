---
title: Drehen und skalieren
summary: Dinge um einen Punkt drehen, indem Sie klicken oder Grad eintippen, und gleichmäßig um einen Faktor in der Größe ändern.
keywords: Skalierungsgriffe, strecken, ungleichmäßig, pro Achse, spiegeln, gespiegelte Kopie, spiegeln entlang, drehen, wenden, Winkel, Grad, Winkelmesser, skalieren, Größe ändern, vergrößern, verkleinern, Faktor, gleichmäßige Skalierung, jedes skalieren, zufällige Größe, Verlauf, Anordnung variieren
from: e9c5ccde
---

## Drehen

{{ui:Drehen}} ({{key:Q}}) dreht die Auswahl um einen Mittelpunkt. Es braucht drei Klicks: den Mittelpunkt, eine Startrichtung und die Endrichtung.

1. Wählen Sie, was Sie drehen wollen. Ist nichts gewählt, nimmt Drehen das, worauf Sie zuerst klicken.
2. Drücken Sie {{key:Q}}. Ein Ring folgt dem Zeiger und zeigt die Ebene, in der Sie drehen.
3. Klicken Sie auf den Drehmittelpunkt.
   - Auf dem Boden oder im leeren Raum liegt der Ring flach (blau): die Drehung erfolgt um eine senkrechte Achse, wie das Drehen eines Gebäudes auf seinem Grundstück.
   - Auf einer Fläche liegt der Ring in der Ebene dieser Fläche: die Drehung erfolgt um die eigene Richtung der Fläche. Klicken Sie auf eine Wand, um etwas um eine waagerechte Achse zu drehen.
4. Klicken Sie auf einen Punkt, der den Startwinkel festlegt, zum Beispiel entlang einer Kante des Dings, das Sie drehen.
5. Bewegen Sie den Zeiger um den Mittelpunkt. Der Winkel erscheint im Tipp und im Wertefeld ({{ui:Winkel}}). Er rastet in 15°-Schritten ein, wenn Sie nahe genug kommen.
6. Klicken Sie, um abzuschließen, oder tippen Sie den Winkel in Grad und drücken Sie {{key:Enter}}: `90`, `45`, `-30`.

   Positive Winkel drehen gegen den Uhrzeigersinn, von der Seite gesehen, zu der der Ring zeigt.

Drücken Sie {{key:Ctrl}} (oder {{key:Alt}}) während des Drehens, um eine **Kopie** zu drehen und das Original stehen zu lassen, wie beim Verschieben; der Tipp sagt, ob die Kopie an ist, und ein erneutes Drücken der Taste schaltet es aus. Tippen Sie `3x` direkt nach einer gedrehten Kopie für weitere Kopien um denselben Mittelpunkt.

Wie beim Verschieben verdreht das Drehen eines Teils verbundener Geometrie die daran hängenden Flächen. Gruppieren Sie die Dinge zuerst, um sie ganz zu drehen.

:::note
Der Tipp sagt, dass Pfeiltasten die Drehachse wählen, aber in diesem Build orbiten sie vor dem ersten Klick stattdessen die Ansicht. Um die Achse zu wählen, klicken Sie den Mittelpunkt auf einer Fläche, die in die gewünschte Richtung zeigt. Siehe [Noch nicht umgesetzt](topic:not-built-yet).
:::

## Skalieren

{{ui:Skalieren}} ({{key:S}}) ändert die Größe der Auswahl. Wählen Sie zuerst, was Sie in der Größe ändern wollen, dann drücken Sie {{key:S}}: kleine Quadrate (Griffe) erscheinen auf den Ecken, den Kanten und den Mitten der Seiten seines Kastens.

### Strecken oder skalieren mit den Griffen

- Ein **Eckgriff** skaliert gleichmäßig in alle Richtungen, um die gegenüberliegende Ecke.
- Der Griff in der Mitte einer **Seite** streckt nur in diese Richtung, um die gegenüberliegende Seite: machen Sie einen Kasten länger, ohne ihn höher zu machen.
- Der Griff in der Mitte einer **Kastenkante** streckt in die beiden Richtungen quer dazu.
- Halten Sie {{key:Ctrl}}, wenn Sie auf einen Griff klicken, um stattdessen um die Mitte des Kastens zu skalieren.

Klicken Sie auf einen Griff, bewegen Sie den Zeiger und klicken Sie erneut; oder klicken Sie auf den Griff und tippen Sie einen Faktor (`2` verdoppelt, `0.5` halbiert) und drücken Sie {{key:Enter}}. Um jeder Richtung einen eigenen Faktor zu geben, tippen Sie drei, für Rot, Grün und Blau: `2,1,0.5`. Innerhalb einer geöffneten Gruppe sind die Richtungen die eigenen der Gruppe.

### Um einen beliebigen Punkt skalieren

Klicken Sie irgendwo außer auf einen Griff, um gleichmäßig um einen eigenen Punkt zu skalieren. Das braucht drei Klicks:

1. Wählen Sie, was Sie in der Größe ändern wollen. Ist nichts gewählt, nimmt Skalieren das, worauf Sie zuerst klicken.
2. Drücken Sie {{key:S}}.
3. Klicken Sie auf den Punkt, der stehen bleibt (nicht auf einen Griff), zum Beispiel eine untere Ecke.
4. Klicken Sie auf einen Referenzpunkt. Sein Abstand vom ersten Punkt zählt als 1×.
5. Bewegen Sie den Zeiger zum ersten Punkt hin oder von ihm weg. Der Faktor erscheint im Tipp und im Wertefeld ({{ui:Skalieren}}).
6. Klicken Sie, um abzuschließen, oder tippen Sie einen Faktor und drücken Sie {{key:Enter}}: `2` verdoppelt die Größe, `0.5` halbiert sie.

### Auf eine genaue Größe skalieren

Um etwas auf eine genaue Länge zu bringen, berechnen Sie den Faktor: neue Länge geteilt durch aktuelle Länge. Im Drei-Klick-Modus rechnet das Wertefeld: tippen Sie `4.2/3.6`, um eine 3.6 m lange Wand 4.2 m lang zu machen. Das Wertefeld eines Griffs nimmt nur einfache Zahlen: berechnen Sie den Faktor zuerst (4.2 geteilt durch 3.6 ist etwa 1.1667). Wählen Sie die Kante zuerst, um ihre aktuelle Länge in {{ui:Objektinfo}} abzulesen.

### Einen falsch großen Import korrigieren

OBJ-Dateien haben keine Einheit, daher kommt ein in Millimetern gezeichnetes Modell 1000-mal zu groß an. Wählen Sie die importierte Gruppe, drücken Sie {{key:S}}, klicken Sie auf einen Eckgriff und tippen Sie `0.001` und drücken Sie {{key:Enter}}. Für ein in Zoll gezeichnetes Modell tippen Sie `0.0254`.

## Wissenswertes

- Gleichmäßiges Skalieren über einen Punkt mit den drei Klicks ist gleichmäßig. Um nur in eine Richtung zu strecken, verwenden Sie einen Seiten- oder Kantengriff (siehe oben).
- Das Skalieren einer Gruppe oder Komponente verändert die Kopie, die Sie skaliert haben; andere Kopien einer Komponente behalten ihre Größe.
- Drücken Sie {{key:Esc}} vor dem letzten Klick, um abzubrechen.

## Jedes skalieren

Wenn vierzig Bäume, Lamellen oder Fliesen, die mit einer Anordnung erstellt wurden, zu gleich aussehen, wählen Sie sie alle und öffnen Sie {{ui:Jedes skalieren…}} (Menü Werkzeuge oder suchen Sie danach). Jede gewählte Gruppe, Komponente oder geschlossene Volumenkörper wird um ihren eigenen Punkt in der Größe geändert, nicht um einen Punkt für die ganze Auswahl.

1. Wählen Sie die Objekte. Lose Flächen, die kein geschlossener Volumenkörper sind, bleiben weg, und der Dialog sagt, wie viele.
2. Öffnen Sie {{ui:Jedes skalieren…}} und wählen Sie, wie: {{ui:Der gleiche Faktor}}, {{ui:Zufällig zwischen zwei Faktoren}} oder {{ui:Verlauf}}. Ein Faktor kann `1.2`, `120%` oder `+20%` sein.
3. Bei zufällig tippen Sie die beiden Faktoren und einen Startwert. Derselbe Startwert ergibt immer dieselben Größen; {{ui:Neuer Startwert}} ergibt andere. Bei einem Verlauf wählen Sie, wo er verläuft: von einem Ende der Auswahl zum anderen, entlang Rot, Grün oder Blau, oder von der Mitte weg (am kleinsten in der Mitte).
4. Wählen Sie {{ui:Alle drei Richtungen}} oder {{ui:Nur Höhe}} und was stehen bleibt: die Mitte des Objekts, die Mitte seiner Basis (es steht weiter auf dem Boden) oder sein eigener Ursprung.
5. Die Größen zeigen sich, während Sie die Felder ändern. {{ui:Abbrechen}} stellt alles wieder her; {{ui:Jedes skalieren}} behält es als einen Schritt von {{ui:Rückgängig}}.

Eine Komponente wird nur an der Stelle skaliert, an der Sie sie skaliert haben: ihre anderen Platzierungen und die Komponente selbst bleiben, wie sie sind. Ein gedrehtes Objekt wird entlang der Achsen der geöffneten Gruppe skaliert, sodass es verzerrt herauskommen kann.

## Spiegeln

{{ui:Bearbeiten}} › {{ui:Mehr}} › {{ui:Entlang Rot spiegeln}}, {{ui:Entlang Grün spiegeln}} oder {{ui:Entlang Blau spiegeln}} spiegelt die Auswahl an Ort und Stelle, durch die Mitte ihres Kastens: eine Treppe für Linkshänder wird zu einer für Rechtshänder. Flächen zeigen weiter nach außen, und eine Gruppe oder Komponente wird als Ganzes gespiegelt (ihr Inneres wird nicht neu geschrieben).

{{ui:Gespiegelte Kopie entlang Rot}} (und Grün, Blau) lässt das Original stehen und setzt eine gespiegelte Kopie daneben, über die gegenüberliegende Seite des Kastens der Auswahl: die andere Tür eines Paares, der andere Flügel eines Gebäudes. Lose Geometrie, die dort berührt, verbindet sich mit dem Original, wie berührende Geometrie es immer tut; machen Sie das Original zuerst zu einer Gruppe, um sie getrennt zu halten.

Innerhalb einer geöffneten Gruppe sind Rot, Grün und Blau die eigenen Achsen der Gruppe.
