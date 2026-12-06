---
title: Verschieben, kopieren und Anordnungen erstellen
summary: Dinge durch Klicken oder um einen genauen Abstand verschieben, sie mit einer Zusatztaste kopieren und eine Reihe gleichmäßig verteilter Kopien erstellen.
keywords: verschieben, kopieren, duplizieren, Anordnung, Reihe, Abstand, teilen, Versatz, strecken, Spalten, wiederholen, mehrfach kopieren, streuen, zufällig, Startwert, Sonnenblume, Spirale, verteilen
from: 295e569e
---

{{ui:Verschieben}} ({{key:M}}) verschiebt alles, was gewählt ist, von einem Punkt zu einem anderen. Mit einer Zusatztaste wird daraus eine Kopie, und nach einer Kopie können Sie eintippen, wie viele weitere Sie wollen.

## Etwas verschieben

1. Wählen Sie, was Sie verschieben wollen (siehe [Dinge wählen](topic:select)). Ist nichts gewählt, nimmt Verschieben das, worauf Sie klicken.
2. Drücken Sie {{key:M}}.
3. Klicken Sie auf einen Punkt, von dem aus verschoben wird. Wählen Sie etwas Bedeutsames, etwa eine Ecke: dieser Punkt landet genau dort, wo Sie als Nächstes klicken.
4. Bewegen Sie den Zeiger. Die Auswahl folgt. Sie rastet auf Punkte, Kanten und die roten, grünen und blauen Richtungen ein, wie eine Linie es tut.
5. Klicken Sie dorthin, wo der Punkt hin soll, oder tippen Sie eine Distanz und drücken Sie {{key:Enter}}.

   Der Tipp der Statusleiste springt für den nächsten Verschiebevorgang zurück zu „Klicken Sie auf einen Punkt, von dem aus verschoben wird…“.

Eine eingetippte Distanz geht in die Richtung, in die Sie zeigen. Sie können auch einen genauen Versatz tippen, `<2m,0,0>` (2 m entlang Rot), oder ein genaues Ziel für den Punkt, den Sie gewählt haben, `[0,0,0]` (der Ursprung). Siehe [Genaue Maße im Wertefeld eingeben](topic:value-box).

Um nur entlang einer Achse zu verschieben, drücken Sie nach dem ersten Klick eine Pfeiltaste: {{key:Right}} sperrt auf Rot, {{key:Left}} auf Grün, {{key:Up}} auf Blau. Drücken Sie dieselbe Pfeiltaste erneut zum Entsperren.

## Einen Teil einer Form verschieben streckt sie

Geometrie, die nicht gruppiert ist, ist verbunden. Wählen Sie eine Fläche oder einige Kanten und verschieben Sie sie, werden die an ihnen hängenden Flächen mitgestreckt. Verschieben Sie die Deckfläche eines Kastens zur Seite, und der Kasten neigt sich; verschieben Sie eine Kante des Dachs, und das Dach ändert die Neigung. Flächen, die nicht mehr flach bleiben können, falten sich zu Dreiecken.

Um ein ganzes Objekt zu verschieben, ohne es zu strecken, wählen Sie zuerst alles (dreifach klicken) oder besser: machen Sie es zu einer Gruppe oder Komponente (siehe [Gruppen und Komponenten](topic:groups-components)).

## Etwas kopieren

1. Wählen Sie, was Sie kopieren wollen.
2. Drücken Sie {{key:M}}.
3. Halten Sie {{key:Ctrl}} (oder {{key:Alt}}) und klicken Sie auf den Punkt, von dem aus verschoben wird. Auf einem Mac tut {{key:Mod}} oder {{key:Alt}} dasselbe. Der Tipp sagt „Ctrl verschiebt stattdessen“, was bedeutet, dass Sie kopieren.

   Sie können nach dem ersten Klick auch {{key:Ctrl}} oder {{key:Alt}} drücken und loslassen, um zwischen Verschieben und Kopieren umzuschalten.

4. Klicken Sie dorthin, wo die Kopie hin soll, oder tippen Sie eine Distanz und drücken Sie {{key:Enter}}.

   Das Original bleibt, wo es war, und die Kopie ist gewählt.

## Kopieren, Ausschneiden, Einfügen und Duplizieren

- {{key:Mod+C}} kopiert die Auswahl, {{key:Mod+X}} schneidet sie aus (kopiert, dann löscht sie). {{ui:Kopieren}} und {{ui:Einfügen}} sind auch Schaltflächen in der Gruppe {{ui:Bearbeiten}} der Werkzeugleiste, und {{ui:Mehr}} daneben hat Ausschneiden, An gleicher Position einfügen und Duplizieren.
- {{key:Mod+V}} fügt ein: ein Umriss der Kopie folgt dem Zeiger, rastet wie jedes Werkzeug ein, und ein Klick setzt sie mit ihrer untersten Ecke dort ab. {{key:Esc}} bricht ab.
- {{key:Mod+Shift+V}} fügt an Ort und Stelle ein, genau dort, wo die Kopie herkam – nützlich, um etwas in eine geöffnete Gruppe zu verschieben.
- {{key:Mod+D}} ({{key:Shift+D}} im Stil Modellierer) dupliziert: eine Kopie wird erstellt und bewegt sich sofort mit dem Zeiger; klicken Sie zum Absetzen, tippen Sie eine Distanz oder drücken Sie {{key:Esc}}, um sie fallen zu lassen. Direkt danach tippen Sie `3x` für weitere Kopien hintereinander.

Eine eingefügte Gruppe wird eine neue Gruppe. Eine eingefügte Komponente ist eine weitere Platzierung derselben Komponente, sodass das Ändern einer sie alle weiter ändert. Kopien lassen sich auch in einen anderen ModelCraft-Tab in diesem Browser einfügen; sie kommen dort als neue Definitionen an.

## Eine Reihe von Kopien

Direkt nach einem Kopieren, solange {{ui:Verschieben}} noch das Werkzeug ist:

- Tippen Sie `3x` (oder `*3`) und drücken Sie {{key:Enter}} für drei Kopien hintereinander, jede im selben Abstand wie die erste Kopie. Sie bekommen drei neue Kopien neben dem Original.
- Tippen Sie `/3` und drücken Sie {{key:Enter}}, um stattdessen zu teilen: drei Kopien, gleichmäßig vom Original bis dorthin verteilt, wo Sie die erste Kopie hingesetzt haben, die letzte genau an dieser Stelle. Nutzen Sie das, um eine Spanne zu füllen: setzen Sie eine Kopie am fernen Ende, dann teilen.

Sie können danach sofort eine andere Zahl tippen: `5x` ersetzt die `3x`-Reihe. Der Tipp erinnert Sie: „Kopiert. Tippen Sie 3x für weitere Kopien hintereinander oder /3, um die Distanz zu teilen.“

### Beispiel: Stützen alle 6 Meter

1. Machen Sie eine Stütze und machen Sie sie zu einer Komponente ({{key:G}}), damit sich alle Kopien später zusammen ändern.
2. Drücken Sie {{key:M}}, halten Sie {{key:Ctrl}} und klicken Sie auf die Basisecke der Stütze.
3. Bewegen Sie sich entlang der roten Achse und tippen Sie `6m`, dann {{key:Enter}}.
4. Tippen Sie `4x` und {{key:Enter}}. Sie haben fünf Stützen im Abstand von 6 m.

Eine Anordnung identischer Kopien kann unterschiedlich gemacht werden: wählen Sie alle und verwenden Sie {{ui:Jedes skalieren…}} (siehe Drehen und skalieren), um jede um ihre eigene Mitte zu ändern – zufällig oder als Verlauf.

## Kopien streuen

Ein Kiesel, ein Noppen oder eine kleine Pflanze, und Sie wollen zweihundert davon über einer Fläche, nicht in Reihen. Machen Sie das Ding zu einer Gruppe oder Komponente, wählen Sie die Flächen, auf denen es stehen soll (oder nichts), und wählen Sie {{ui:Kopien streuen…}} (in den Menüs Bearbeiten und Objekt). Das Fenster listet die Gruppen und Komponenten der Gruppe auf, die Sie bearbeiten: markieren Sie, was kopiert werden soll, und geben Sie jedem eine Gewichtung (Gewichte 3 und 1 ergeben etwa drei Kopien des ersten für jede des zweiten). Was Sie gewählt hatten, ist schon markiert. Die gewählten Flächen sind das Gebiet; ohne Auswahl stehen die Kopien auf dem Boden, auf einem Kreis oder einem Rechteck um den eigenen Ursprung der Gruppe.

Drei Anordnungen:

- **Zufällig**: Plätze werden zufällig über dem Gebiet gewählt, mit mehr dort, wo die Flächen größer sind. Geben Sie eine Anzahl Kopien oder Kopien je Quadratmeter an und einen kleinsten Abstand, wenn keine zwei zu nah stehen dürfen. Ist im Gebiet kein Platz, sagt das Fenster, wie viele nicht untergebracht werden konnten.
- **Sonnenblume**: das Muster eines Blütenkopfes. Kopie Nummer k steht bei k × 137.5° und in einem Abstand von Abstand × √k von der Mitte des Gebiets; Kopien, die außerhalb der Flächen fielen, werden weggelassen, und das Fenster sagt, wie viele.
- **Spirale**: Kopien entlang einer Spirale mit einer Anzahl Windungen, von einem Radius zum anderen, einen Schritt auseinander (der gerade Abstand zu den Nachbarn). Mit einem Anstieg je Windung klettert die Spirale in die Luft; bei Anstieg 0 werden die Kopien auf die Flächen gesetzt.

**Probieren Sie es.** Zeichnen Sie eine Fläche von 2 m Quadrat und einen kleinen Kegel, und machen Sie den Kegel zu einer Gruppe. Wählen Sie die quadratische Fläche und wählen Sie {{ui:Kopien streuen…}}. Markieren Sie den Kegel, wählen Sie Zufällig, setzen Sie die Anzahl auf 50, den kleinsten Abstand auf 100 mm, den Startwert auf 7, und drücken Sie OK: fünfzig Kegel stehen auf der Fläche, keiner näher als 100 mm, und ein {{ui:Rückgängig}} entfernt sie alle. Tun Sie es erneut mit Startwert 7 für dieselben Plätze, oder mit Startwert 8 für andere. Wählen Sie dann Sonnenblume mit Anzahl 200 und Abstand 60 mm für das Muster des Blütenkopfes um die Mitte der Fläche. Auf einer kleineren Fläche sagt Ihnen das Fenster, wie viele außerhalb fallen, bevor Sie OK drücken.

**Startwert.** Die Plätze und die Unterschiede stammen aus einer Zahl, dem Startwert. Derselbe Startwert und dieselben Einstellungen ergeben dasselbe Ergebnis, sodass Sie dorthin zurückkehren können; {{ui:Neuer Startwert}} wählt einen anderen. Die Plätze und die Variation haben getrennte Ströme, sodass das Ändern des Größenbereichs oder der Drehung keine Kopie verschiebt.

**Wie sich jede Kopie unterscheidet.** Ein Größenfaktor zwischen zwei Zahlen, eine Drehung um die eigene aufrechte Achse (bis zu dem Winkel, den Sie in beide Richtungen angeben), eine Neigung bis zu einem Winkel und „größer nach außen“, um Kopien von der Mitte weg größer (oder kleiner) zu machen. Kopien stehen rechtwinklig zur Fläche; haken Sie Aufrecht an, damit sie auch auf einer schrägen Fläche senkrecht stehen.

Das Fenster berechnet „n Kopien“ bei jeder Änderung, ohne etwas zu bauen. Über 5000 warnt es; über 20000 lehnt es ab und nennt die Zahl. OK baut eine neue Gruppe, die die Kopien enthält, als einen Schritt von {{ui:Rückgängig}}, und wählt sie. {{ui:Erneut streuen}} nimmt einen neuen Startwert und ersetzt die Gruppe, die es gerade gemacht hat (wieder ein Schritt von {{ui:Rückgängig}} je Mal). Eine Gruppe, die Sie kopieren, wird zuerst in eine Komponente umgewandelt, sodass die Kopien Instanzen einer Definition sind und die Datei klein bleibt; das Original bleibt, wo es ist.

Das ist anders als das Streuen der Live-Ansicht, das nur Pflanzen, Felsen und Personen aus der Bibliothek in der Live-Ansicht zeichnet: siehe [Pflanzen, Felsen und Personen streuen](topic:live-view#scatter-plants-rocks-and-people). Kopien streuen macht echte Kopien im Modell.

Nicht umgesetzt: verzweigte Formen wie Bäume und Korallen, Büschel, Streuen entlang einer gezeichneten Kurve, Kopien, die Abstand zu anderen Objekten halten, ein Rauschfeld aus einem Bild. Flächen werden in der Gruppe genommen, die Sie bearbeiten; Flächen einer Gruppe, die Sie nicht geöffnet haben, werden nicht verwendet.

## Wissenswertes

- Drücken Sie {{key:Esc}} vor dem zweiten Klick, um abzubrechen; alles kehrt dorthin zurück, wo es war.
- Verschieben arbeitet innerhalb der Gruppe, die Sie bearbeiten. Um eine ganze Gruppe zu verschieben, schließen Sie sie zuerst und wählen Sie sie von außen.
- Mit eingeschaltetem {{ui:Kollision}} (unten rechts und in den [ModelCraft-Einstellungen](topic:settings#solids-stop-where-they-touch)) hält eine Verschiebung dort an, wo die Auswahl einen anderen Volumenkörper berührt, statt hindurchzugehen. Klicken Sie auf {{ui:Kollision}}, um sie für eine Verschiebung auszuschalten, die hindurchgehen soll.
- Um eine Kopie in eine andere Gruppe zu legen: kopieren Sie sie, öffnen Sie die andere Gruppe und fügen Sie ein ({{key:Mod+Shift+V}} hält sie am selben Ort).
