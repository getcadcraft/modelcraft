---
title: Dinge wählen
summary: Klicken, Doppelklicken und Dreifachklicken, einen Fensterrahmen oder Kreuzrahmen ziehen, mit Zusatztasten hinzufügen und entfernen, filtern, was gewählt werden kann (Flächen, Kanten, Eckpunkte, Objekte), und löschen.
keywords: wählen, Auswahl, Auswahlfilter, Filter, Eckpunkte, Flächen, Kanten, Objekte, Fenster, Kreuzen, zur Auswahl hinzufügen, Auswahl aufheben, dreifach klicken, doppelklicken, löschen, radieren, ähnlich, gleiches Aussehen, nach Größe wählen, Doppelgänger
from: b9689534
---

{{ui:Wählen}} ({{key:Space}}) ist das Werkzeug, mit dem ModelCraft startet, und das, zu dem {{key:Esc}} Sie zurückbringt. Gewählte Dinge werden blau, und {{ui:Objektinfo}} rechts sagt, was sie sind.

## Klicken

| So | Wählt |
|---|---|
| Auf eine Fläche oder Kante klicken | Diese Fläche oder Kante |
| Auf eine Gruppe oder Komponente klicken | Die ganze Gruppe oder Komponente |
| Auf eine Fläche doppelklicken | Die Fläche und ihre Kanten |
| Auf eine Kante doppelklicken | Die Kante und die Flächen auf beiden Seiten |
| Auf eine Gruppe oder Komponente doppelklicken | Öffnet sie zum Bearbeiten (siehe [Gruppen und Komponenten](topic:groups-components)) |
| Auf eine Fläche oder Kante dreifach klicken | Alles, was damit verbunden ist: das ganze Objekt |
| Auf leeren Raum klicken | Nichts (hebt die Auswahl auf) |
| Auf leeren Raum doppelklicken, während eine Gruppe bearbeitet wird | Schließt die Gruppe |

Kanten sind leichter zu treffen als Flächen: wenn der Zeiger wenige Pixel von einer Kante entfernt ist, trifft der Klick die Kante.

## Einen Rahmen ziehen

- **Von links nach rechts** zieht einen vollen Rahmen: eine **Fensterauswahl**. Nur Dinge, die ganz darin liegen, werden gewählt.
- **Von rechts nach links** zieht einen gestrichelten Rahmen: eine **Kreuzauswahl**. Alles, was der Rahmen berührt, wird gewählt, und eine Fläche wird gewählt, wenn der Rahmen ganz in ihr liegt.

Eine Gruppe oder Komponente zählt als ein Ding: ein Fensterrahmen muss sie ganz enthalten, eine Kreuzauswahl muss sie nur berühren.

## Hinzufügen und entfernen

Halten Sie eine Taste beim Klicken oder Ziehen:

| Taste | Wirkung |
|---|---|
| {{key:Shift}} | Schaltet um: fügt hinzu, was nicht gewählt ist, und entfernt, was gewählt ist |
| {{key:Mod}} | Fügt hinzu |
| {{key:Shift}} und {{key:Mod}} zusammen | Entfernt |

Um alles im Modell zu wählen (oder alles in der Gruppe, die Sie bearbeiten), drücken Sie {{key:Mod+A}}.

## Auswahl aufheben

Drücken Sie {{key:Esc}} (mit {{ui:Wählen}} als Werkzeug) oder klicken Sie auf leeren Raum.

## Gewähltes löschen

Drücken Sie {{key:Delete}} oder {{key:Backspace}}. Flächen, Kanten, Gruppen und Hilfslinien in der Auswahl werden in einem Schritt entfernt; {{key:Mod+Z}} bringt sie zurück.

Das Löschen einer Kante entfernt die Flächen, die sie braucht, es sei denn, die Kante hat nur zwei Flächen in derselben Ebene getrennt: dann verbinden sich die beiden Flächen zu einer. Das Löschen einer Fläche lässt ihre Kanten stehen. Siehe [Löschen und aufräumen](topic:erase).

## Filtern, was der Zeiger wählen kann

Die Schaltfläche **Wählen: Alle** oben links in der Ansicht begrenzt das Werkzeug {{ui:Wählen}} auf die Arten, die Sie wählen: **Flächen**, **Kanten**, **Eckpunkte** und **Objekte** (Gruppen und Komponenten). Klicken Sie darauf für ein Menü mit einem Kästchen für jede Art, oder drücken Sie {{key:Shift+F}}, um sie einzeln durchzuschalten und wieder zu Alle zu kommen. {{key:Shift+Alt+F}} geht direkt zurück zu Alle.

Während der Filter an ist, wird die Schaltfläche ausgefüllt und zeigt **Wählen: Nur Kanten**, ein Umriss läuft um die Ansicht, und die Meldungszeile sagt, was gewählt werden kann. Überfahren und Klicken folgen ihm: was unter dem Zeiger aufleuchtet, ist das, was ein Klick nimmt, und ein Rahmenziehen nimmt nur diese Arten.

| Art | Was sie tut |
|---|---|
| Flächen | Nur Flächen. Eine Kante nahe dem Zeiger wird übersprungen, und die Fläche dahinter wird genommen |
| Kanten | Nur Kanten. Eine Kante, die hinter einer Fläche verborgen ist, wird nicht angeboten |
| Eckpunkte | Die Enden von Kanten, innerhalb weniger Pixel des Zeigers, als Punkt gezeichnet (ein Ring, solange Sie nur darüberfahren). Ein gewählter Eckpunkt hat keine Größe zum Verschieben oder Kopieren; er markiert einen Ort. Ein Rahmen nimmt jeden Eckpunkt innerhalb |
| Objekte | Nur Gruppen und Komponenten: ein Klick auf irgendeine Fläche oder Kante von einer nimmt die ganze Gruppe |

## Etwas hinter etwas anderem wählen

Drücken Sie {{key:Shift+L}}, wenn der Zeiger über der Stelle steht, oder drücken Sie die linke Taste und halten Sie sie eine halbe Sekunde ruhig, um eine Liste von allem unter dem Zeiger zu öffnen, das nächste zuerst: **Fläche**, **Kante**, **Ecke** (ein Eckpunkt) und **Objekt**. Es ist das 3D-Gegenstück zu {{ui:Liste am Zeiger}} in CadCraft. Es arbeitet mit dem Werkzeug {{ui:Wählen}}, in der geöffneten Gruppe.

- Die Zeile, auf der Sie sind, wird in der Ansicht umrandet. {{key:Down}} und {{key:Up}} (oder {{key:Tab}} und {{key:Shift+Tab}}) bewegen sich durch die Liste, und das Zeigen auf eine Zeile auch.
- Auf einer Zeile, vor der etwas liegt, wird das Modell durchsichtig gezeichnet (der Röntgenstil), damit Sie die Fläche, Kante oder Ecke sehen, auf der Sie sind. Der Stil kehrt zurück, wenn die Liste schließt.
- {{key:Enter}} oder ein Klick auf eine Zeile wählt sie. {{key:Esc}} oder ein Klick woanders schließt die Liste und wählt nichts.
- Sie folgt dem Auswahlfilter oben: mit eingeschaltetem Filter werden nur diese Arten aufgelistet; ohne ihn wird jede Art aufgelistet. Kanten und Ecken, die eine Fläche verdeckt, werden auch aufgelistet. Eine Gruppe, die Sie nicht geöffnet haben, ist ein einzelnes Objekt.

Flächen, Kanten und Eckpunkte werden aus dem geöffneten Zusammenhang genommen: eine Gruppe, die Sie nicht geöffnet haben, zählt als ein Objekt. Der Filter funktioniert im Werkzeug {{ui:Wählen}}; die Zeichen- und Bearbeitungswerkzeuge nehmen, was sie brauchen. Nichts wird gemerkt: eine neue Sitzung beginnt mit ausgeschaltetem Filter.

## Innerhalb einer Gruppe wählen

Ein Klick auf eine Gruppe wählt die ganze Gruppe. Um eine Fläche darin zu wählen, doppelklicken Sie auf die Gruppe, um sie zu öffnen, dann klicken Sie. Während eine Gruppe geöffnet ist, erreichen Klicks nur, was darin ist; alles andere ist verblasst. Drücken Sie {{key:Esc}} bei nichts Gewähltem oder doppelklicken Sie auf leeren Raum, um sie zu schließen.

Die {{ui:Gliederung}} links wählt Gruppen und Komponenten nach Namen, was hilft, wenn sie hinter anderen Dingen versteckt sind.

## Nach Aussehen und nach Schärfe wählen

Zwei Befehle im Menü {{ui:Bearbeiten}} wählen viele Dinge auf einmal, ohne sie zu verändern.

- {{ui:Flächen mit gleichem Aussehen wählen}}: wählen Sie zuerst eine Fläche. Jede Fläche in der geöffneten Gruppe (oder dem Modell), die dieselbe Farbe oder dasselbe Material hat, wird dann gewählt. Flächen ohne Farbe zählen als ein Aussehen, sodass das Wählen einer schlichten Fläche jede schlichte Fläche findet. Ausgeblendete Flächen bleiben weg. Nichts wird angemalt; es wählt nur, sodass Sie sie verschieben, ausblenden oder löschen oder {{ui:Objektinfo}} öffnen können.
- {{ui:Scharfe Kanten wählen…}} fragt nach einem Winkel und wählt jede Kante, an der sich ihre beiden Flächen um mehr als so viele Grad voneinander wegdrehen. 0 ist flach und 90 eine rechtwinklige Ecke, sodass 30 die Ecken findet und sanfte Rundungen übergeht. Der Winkel, den Sie eingegeben haben, wird beim nächsten Mal wieder angeboten. Kanten einer einzelnen Fläche, weiche Kanten, ausgeblendete Kanten und Kanten, an denen drei oder mehr Flächen zusammentreffen, haben keinen einzelnen Winkel und werden nicht gezählt. Ein als Netz erstelltes Objekt sagt es und verweist Sie auf den Arbeitsbereich {{ui:Netz}}.

## Ähnliche Volumenkörper wählen

{{ui:Ähnliche Volumenkörper wählen…}} (in den Menüs Bearbeiten und Wählen; suchen Sie nach ähnlich, gleich, gleiche Form oder nach Größe wählen) wählt Volumenkörper in der geöffneten Gruppe nach dem, was sie sind, nicht wie sie aussehen. Wählen Sie zuerst einen oder mehrere Volumenkörper, dann wählen Sie **Nach**.

- **Gleiche Form** wählt jeden Volumenkörper, dessen Volumen, Oberfläche und drei Hauptgrößen innerhalb der **Toleranz** mit einem gewählten Volumenkörper übereinstimmen (ein Prozentsatz der größeren Zahl; 1 ist ein guter Start). Eine Kopie, ein neu gezeichneter Volumenkörper und ein beliebig gedrehter Volumenkörper sind gleich. Ein mit 2 skalierter Volumenkörper ist es nicht, und auch nicht ein Kasten, der 12 hoch ist neben einem, der 10 hoch ist, bis die Toleranz weit genug ist. Ein Spiegelbild zählt als gleich: die Zahlen können es nicht unterscheiden.
- **Größe** wählt nach Volumen oder nach längster Seite, Kleiner als, Größer als oder Zwischen. Die Werte beginnen beim ersten gewählten Volumenkörper, in den Einheiten des Modells (das Volumen in Kubikeinheiten der angezeigten Einheit). Die längste Seite ist die längste Seite des Kastens um den Volumenkörper, wie er steht, sodass das Drehen eines Volumenkörpers sie ändern kann; das Volumen ändert sich nicht.

Das Fenster sagt, wie viele Volumenkörper gefunden wurden, während Sie es ändern. {{ui:Wählen}} setzt die Auswahl (die Volumenkörper, mit denen Sie begonnen haben, bleiben für Gleiche Form darin); im Modell ändert sich nichts, und es gibt nichts rückgängig zu machen. Gewählte Dinge, die keine geschlossenen Volumenkörper sind, werden weggelassen, und das Fenster sagt, wie viele. Nur Volumenkörper in der geöffneten Gruppe werden betrachtet, nicht Gruppen in Gruppen, und ausgeblendete Volumenkörper bleiben weg.
