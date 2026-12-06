---
title: Volumenkörper-Werkzeuge: vereinigen, abziehen, schneiden
summary: Geschlossene Gruppen und Komponenten zu einer verbinden, eine aus einer anderen herausschneiden oder nur behalten, was sie gemeinsam haben.
keywords: Volumenkörper, Volumenkörper-Prüfung, kein Volumenkörper, Volumenkörper reparieren, Loch, lose Kante, von innen nach außen, vereinigen, verbinden, kombinieren, zusammenführen, abziehen, Differenz, schneiden, Schnittmenge, boolesch, Außenhülle, stanzen, Ausstanzung, durchschneiden, Ausstechform, Blöcke, Ziegel, Würfel, Voxel, Noppen, Legosteine
from: 8b6d3e8b
---

Die Volumenkörper-Werkzeuge verbinden **Volumenkörper**: Gruppen und Komponenten, deren Flächen ein Volumen schließen, wobei jede Kante genau zwei Flächen verbindet. {{ui:Objektinfo}} zeigt {{ui:Volumenkörper}}: {{ui:Ja}} für einen Volumenkörper, und zeigt sein Volumen.

Sie stehen im Menü {{ui:Volumenkörper}} in der Gruppe {{ui:Organisieren}}.

## Wenn etwas kein Volumenkörper ist

Wählen Sie die Gruppe oder Komponente. Ist sie kein Volumenkörper, sagt {{ui:Objektinfo}} warum, zum Beispiel „Kein Volumenkörper: 4 Kanten grenzen an ein Loch · 1 lose Kante“.

| Problem | Was es bedeutet |
| --- | --- |
| Kanten grenzen an ein Loch | Eine Fläche fehlt |
| Kanten, die von drei oder mehr Flächen geteilt werden | Eine Fläche teilt das Innere, oder zwei Formen berühren sich an einer Kante |
| Flächen im Inneren der Form | Eine Wand, die im Volumen übrig geblieben ist |
| Lose Kanten | Linien, die keine Fläche begrenzen |
| Flächen nach innen gestülpt | Ihre Vorderseiten zeigen nach innen, gegen ihre Nachbarn |

{{ui:Probleme anzeigen}} öffnet die Prüfung mit diesen Kanten und Flächen gewählt, damit Sie sie sehen. {{ui:Reparieren}} behebt die einfachen Fälle in einem Schritt von {{ui:Rückgängig}}: Es entfernt lose Kanten und Flächen im Inneren der Form, dreht Flächen richtig herum und schließt Löcher, deren Rand flach liegt. Was es nicht sicher beheben kann (ein Loch, das nicht flach ist, eine Kante, die von vielen Flächen geteilt wird), lässt es für Sie stehen und sagt, was übrig bleibt.

## Vereinigen

1. Wählen Sie zwei oder mehr Volumenkörper (klicken Sie auf einen, dann {{key:Ctrl}}+Klick auf die anderen).
2. {{ui:Volumenkörper}} › {{ui:Vereinigen}}.

Sie werden zu einem Volumenkörper in einer Gruppe. Wo sie sich überschnitten, sind die Flächen im Inneren verschwunden.

## Abziehen

1. {{ui:Volumenkörper}} › {{ui:Abziehen}}.
2. Klicken Sie auf den Volumenkörper, der **weggenommen** wird (das Schneidwerkzeug).
3. Klicken Sie auf den Volumenkörper, der **geschnitten** wird.

Was vom zweiten Volumenkörper übrig bleibt, bleibt erhalten; das Schneidwerkzeug wird verbraucht. Um zum Beispiel ein Loch durch einen Block zu machen, zeichnen Sie einen Pfosten hindurch, machen den Pfosten zu einer Gruppe und ziehen dann den Pfosten vom Block ab.

## Stanzen

Wählen Sie zwei oder mehr Volumenkörper: Der **erste**, den Sie anklicken, ist der Stempel, die anderen werden geschnitten. Dann {{ui:Volumenkörper}} › {{ui:Stanzen…}}.

Der **Schatten** des Stempels ist der Umriss, den Sie sehen, wenn Sie ihn gerade entlang einer Achse betrachten. Ein Ring hat einen ringförmigen Schatten, er schneidet also einen Ring aus und lässt den mittleren Stopfen als losgelöstes Stück in derselben Gruppe. Wählen Sie die {{ui:Richtung}} (entlang X, Y oder Z), dann wird der Schatten von Ende zu Ende durch jeden der anderen Volumenkörper geschnitten, wo immer der Stempel vor ihm steht: oben, unten, daneben oder halb im Inneren.

- {{ui:Spalt}} vergrößert den Umriss ringsum (abgerundete Ecken), für ein Loch, das etwas größer ist als der Stempel.
- {{ui:Stanzwerkzeug behalten}} (an) lässt den Stempel dort, wo er ist, damit Sie ihn verschieben und erneut stanzen können. Aus wird er entfernt.
- Das Fenster sagt, wie viele Volumenkörper geschnitten werden und wie viel Volumen weggenommen wird, und nennt die Volumenkörper, die der Umriss verfehlt. Diese bleiben unverändert.
- Jeder geschnittene Volumenkörper behält seine Gruppe, seinen Namen, seine Farbe, sein Tag und seinen Platz. Der ganze Stanzvorgang ist ein Schritt von {{ui:Rückgängig}}.

Er unterscheidet sich von {{ui:Abziehen}} in einem Satz: Abziehen nimmt nur die Überschneidung weg und verbraucht das Schneidwerkzeug, Stanzen schneidet den Umriss ganz durch und behält den Stempel.

Die Löcher erinnern sich nicht an den Stempel: Verschieben Sie ihn später, bleiben die alten Löcher. Stanzen Sie erneut für ein neues. Die Auswahl behält die Reihenfolge, in der Sie geklickt haben, also klicken Sie zuerst auf den Stempel.

## Aus Blöcken bauen

Wählen Sie einen oder mehrere Volumenkörper, dann {{ui:Mehr}} › {{ui:Aus Blöcken bauen…}} (oder suchen Sie nach Blöcke, Ziegel, Würfel, Voxel, Pixel oder Noppen). Es baut den Volumenkörper als **Kopie** aus kleinen Teilen neu, in einer neuen Gruppe, die wie das Original heißt, mit „, Blöcke“ oder „, Ziegel“ dahinter. Wählen Sie die {{ui:Art}}:

- **Blöcke**: ein Stapel gleich großer Würfel. Die {{ui:Größe}} ist die Kante eines Würfels; sie beginnt bei der längsten Seite geteilt durch 40.
- **Ziegel**: Noppenziegel in Lagen verlegt, wobei jede Lage um eine Vierteldrehung gegen die darunterliegende gedreht ist, mit einer Liste: wie viele Ziegel jeder Größe. {{ui:Noppenabstand}}, {{ui:Lagenhöhe}}, {{ui:Noppe quer}} und {{ui:Noppe hoch}} beginnen bei 8 mm, 9.6 mm, 4.8 mm und 1.7 mm; es sind Startgrößen, ändern Sie sie passend zu Ihren Ziegeln. {{ui:Maßstab}} multipliziert alle vier. Noppen stehen nur dort, wo nichts über einem Ziegel liegt.

Das Fenster zeigt die Zellen entlang X, Y und Z, wie viele Blöcke oder Ziegel und wie viele Dreiecke, und berechnet sie 300 ms nachdem Sie aufgehört haben zu tippen neu. {{ui:Liste kopieren}} legt die Zeilen in die Zwischenablage; {{ui:Liste als CSV speichern}} speichert eine Datei mit den Spalten Breite, Länge und Anzahl.

- Eine Zelle ist gefüllt, wenn ihre **Mitte** im Volumenkörper liegt. Eine Wand, die dünner als eine Zelle ist, kann deshalb Lücken bekommen, und eine dünne Platte kann verschwinden. Verwenden Sie eine kleinere Größe.
- Mehr als 200 Zellen entlang der längsten Seite werden abgelehnt; das Fenster nennt die kleinste Größe, die Sie eingeben können. Ebenso ein Ergebnis, das zu groß ist, um als Volumenkörper behalten zu werden.
- {{ui:Ein Volumenkörper je Ziegel}} macht jeden Ziegel zu einem eigenen Volumenkörper (gleich geformte Ziegel teilen sich eine Form). Über 2000 Ziegel ist es aus und ausgegraut: Jede Lage ist dann ein Volumenkörper mit ihren Noppen. In dieser Form sind die Noppen getrennte geschlossene Prismen, die ein Haar tief in die Platte ragen, und kein Netz mit ihr.
- Würfel, die sich nur an einer Kante oder an einer Ecke berühren, würden nicht als ein Stück gedruckt: Sie werden als getrennte Volumenkörper gebaut, und das Fenster sagt es.
- {{ui:Original ausblenden}} blendet das Original im selben Schritt aus, sodass ein Rückgängig es zurückbringt und die Kopie entfernt.

Die Kopie folgt dem Original nicht: Ändern Sie das Original und bauen Sie danach neu. Nicht erzeugt werden: Schrägen, dünne Platten und andere Spezialziegel, Farben des Originals, Baustufen und eine Prüfung, ob die Ziegel zusammenhalten.

## Schnittmenge

Wählen Sie zwei oder mehr Volumenkörper, dann {{ui:Volumenkörper}} › {{ui:Schnittmenge}}. Nur der Teil, den alle gemeinsam haben, bleibt erhalten.

## Holzverbindungen

Zwei Bretter, die sich treffen, lassen sich mit einem Zapfen und seinem Zapfenloch, einer Verkämmung oder einem Falz verbinden: siehe [Holzverbindung](topic:wood-joints).

## Wissenswertes

- Das Ergebnis ist eine neue Gruppe. Sie behält Namen, Farbe und Tag des ersten Volumenkörpers (bei Abziehen: den, den Sie geschnitten haben). Auf ihre Flächen gemalte Farben bleiben nicht erhalten.
- Ebene Seiten des Ergebnisses sind einzelne Flächen. Runde Seiten erscheinen als die flachen Facetten, mit denen sie gezeichnet wurden.
- Ist eine Gruppe oder Komponente kein Volumenkörper, sagt das Werkzeug welche und ändert nichts. Suchen Sie nach einer fehlenden Fläche oder einer losen Fläche im Inneren.
- Innerhalb einer geöffneten Gruppe arbeiten die Werkzeuge mit den Gruppen und Komponenten in dieser Gruppe.
- Jedes Werkzeug ist ein Schritt von {{ui:Rückgängig}}.
- Beim ersten Einsatz eines Volumenkörper-Werkzeugs wird seine Engine (manifold-3d) geladen, was einen Moment dauern kann.
