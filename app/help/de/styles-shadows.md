---
title: Stile und Sonnenschatten
summary: Das Modell schattiert, als verdeckte Linien, als Drahtmodell oder durchsichtig zeigen und die Schatten studieren, die es zu jedem Datum, jeder Uhrzeit und an jedem Ort wirft.
keywords: Präsentationsansicht, saubere Ansicht, Hilfslinien ausblenden, Achsen ausblenden, Stil, schattiert, verdeckte Linien, Drahtmodell, Röntgen, Kanten, Schatten, Sonne, Sonnenstudie, Solar, Datum, Uhrzeit, Breitengrad, Längengrad, Zeitzone, Norden
from: b8a19d44
---

Das Feld {{ui:Stil}} rechts ändert, wie das Modell gezeichnet wird. Nichts darin ändert das Modell selbst, und es gehört nicht zu {{ui:Rückgängig}}. Jede [Szene](topic:scenes) merkt sich ihren eigenen Stil, und die Datei merkt sich den Stil, den Sie beim Speichern hatten.

## Flächen

Wählen Sie einen in der Liste {{ui:Flächen}}:

| Stil | Sieht aus wie |
| --- | --- |
| {{ui:Schattiert}} | Volle Flächen, weich beleuchtet. Flächen, die man von hinten sieht, sind blaugrau. Importierte Farben werden angezeigt. |
| {{ui:Verdeckte Linien}} | Flächen in der Hintergrundfarbe mit Kanten in Tinte: eine saubere Strichzeichnung mit entfernten verdeckten Linien. Weiß auf {{ui:Papier}}, dunkel auf {{ui:Modell}}. |
| {{ui:Drahtmodell}} | Nur Kanten. Flächen werden nicht gezeichnet, zählen aber beim Klicken und Einrasten: Sie können nicht durch sie hindurch wählen. |
| {{ui:Röntgen}} | Durchsichtige Flächen, um zu sehen, was dahinter oder darin liegt. Wie beim Drahtmodell bleiben Klicks und Einrastungen an der nächsten Fläche hängen. |

{{ui:Kanten anzeigen}} schaltet die Kanten in jedem Stil außer {{ui:Drahtmodell}} ein oder aus. Ist es aus, zeigt {{ui:Verdeckte Linien}} fast nichts, da seine Flächen mit dem Hintergrund übereinstimmen. Weiche Kanten, etwa die Seiten eines gezogenen Kreises, werden nie gezeichnet.

## Sonnenschatten einschalten

1. Haken Sie {{ui:Sonnenschatten}} an. Die Sonneneinstellungen darunter werden aktiv, und das Modell wirft Schatten auf sich selbst und auf den Boden.
2. Legen Sie den Ort fest:
   - {{ui:Breitengrad}}: Norden ist positiv, Süden negativ (New York ist etwa 40.7, Sydney etwa -33.9).
   - {{ui:Längengrad}}: Osten ist positiv, Westen negativ (New York ist etwa -74.0).
   - {{ui:UTC-Versatz}}: der Versatz des Orts gegenüber UTC in Stunden, etwa `-5` für New York im Winter. ModelCraft wendet keine Sommerzeit an; verwenden Sie `-4` für New York im Sommer.
3. Legen Sie das {{ui:Datum}} (Monat und Tag) fest und ziehen Sie den Schieberegler {{ui:Uhrzeit}}. Die Zeit springt in 15-Minuten-Schritten und wird neben dem Schieberegler angezeigt, etwa „3:00 pm“.

Eine Zeile unter den Einstellungen sagt, wo die Sonne steht, etwa „Sonne 52° hoch, 250° von Norden. Norden ist die grüne Achse.“ Nachts steht dort „Die Sonne ist zu dieser Zeit untergegangen.“

Ein neues Modell beginnt mit der Sonne am 21. Juni um 3:00 pm, bei Breitengrad 40, Längengrad -105, UTC-Versatz -7.

## Das Modell nach Norden ausrichten

Der Norden von ModelCraft ist immer die **grüne Achse**. Um einen echten Standort zu studieren, drehen Sie das Modell so, dass seine Nordseite entlang Grün zeigt: Wählen Sie alles ({{key:Mod+A}}), drücken Sie {{key:Q}}, klicken Sie auf einen Mittelpunkt auf dem Boden und drehen Sie es um den Winkel des Standorts zum Norden (siehe [Drehen und skalieren](topic:rotate-scale)).

## Eine Sonnenstudie

1. Richten Sie den Ort und das Datum ein.
2. Fügen Sie eine Szene hinzu ({{ui:Szene hinzufügen}} in {{ui:Szenen}}).
3. Bewegen Sie den Zeitschieberegler, dann fügen Sie eine weitere Szene hinzu. Wiederholen Sie das für jede Stunde, die Sie wollen.
4. Klicken Sie auf {{ui:Abspielen}}, um durch sie zu schalten. Siehe [Ansichten als Szenen speichern](topic:scenes).

## Wissenswertes

- Schatten können bei einem sehr großen Modell gezackt aussehen, da eine Schattenkarte das ganze Modell abdeckt.
- Schatten werden im {{ui:Drahtmodell}} nicht gezeichnet.
- Die Sonnenposition folgt der Berechnung der NOAA und ist auf einen Bruchteil eines Grades genau, was für Massenstudien mehr als genug ist. Die atmosphärische Brechung wird ignoriert, daher können sehr flache Sonnenwinkel nahe Sonnenauf- und -untergang leicht abweichen.

## Präsentationsansicht

{{ui:Ansichten}} › {{ui:Präsentationsansicht}} (oder {{key:Shift+P}}) zeigt nur das Modell: Die Achsen, Hilfslinien und Hilfspunkte, die Umrisse der Schnittebenen (der Schnitt bleibt), die Markierungen der Lampen, den Rahmen einer geöffneten Gruppe, die Einrastmarkierungen und Hinweise sowie die Auswahlhervorhebung verschwinden. Verwenden Sie sie, um das Modell deutlich zu sehen oder vor einem Bildschirmfoto. Die Werkzeuge funktionieren weiter und rasten weiterhin ein; Sie sehen nur die Markierungen nicht. Drücken Sie {{key:Shift+P}} erneut, um sie zurückzuholen. Bemaßungen bleiben, da sie Teil der Zeichnung sind. Während Sie innerhalb einer Gruppe bearbeiten, verblasst der Rest des Modells nicht mehr: Er wird so gezeigt, wie er ist, einschließlich Texturen.

## Rot-Cyan-3D-Ansicht

Nur im Labor: {{ui:Ansichten}} › {{ui:Rot-Cyan-3D}} zeigt das Modell mit Tiefe für jemanden, der Papierbrillen trägt, mit einem **roten Glas über dem linken Auge und einem cyanfarbenen über dem rechten**. Orbit, Pan und Zoom wie gewohnt: Das Modell tritt beim Bewegen aus dem Bildschirm heraus. Ohne Brille sehen Sie rote und cyanfarbene Säume entlang der Kanten.

Solange der Eintrag an ist, erscheinen unter ihm zwei Schieberegler und eine Auswahl:

- {{ui:Augenabstand}}: wie weit die beiden Augen auseinander sind, als Anteil des üblichen Werts (100 % ist ein Dreißigstel der Tiefe). Drehen Sie ihn höher für mehr Tiefe, auf 0 % für ein flaches Bild ohne Säume.
- {{ui:Tiefe}}: die Entfernung, bei der ein Objekt keinen Saum hat, als Anteil der Entfernung zu dem Punkt, um den Sie orbiten. Dinge, die näher liegen, kommen aus dem Bildschirm heraus; weiter entfernte gehen dahinter. Verschieben Sie ihn, bis der Teil, den Sie zeigen, auf dem Bildschirm sitzt.
- {{ui:Farben}}: {{ui:Grau}} zeichnet jedes Auge in Grau, was das Bild durch die Brille sauber hält. {{ui:Farbe}} behält ein wenig von den Farben des Modells.

Gut zu wissen:

- Sie braucht die **perspektivische** Ansicht ({{ui:Ansichten}} › {{ui:Perspektive}}). Wechseln Sie zu einer Parallelansicht, schaltet sie sich aus und sagt es; sie lässt sich nicht einschalten, solange die Ansicht parallel ist.
- Sie funktioniert mit den {{ui:Flächen}}-Stilen schattiert, verdeckte Linien, Drahtmodell und Röntgen sowie mit Schatten. Das Modell wird pro Bild zweimal gezeichnet, daher zeichnet ein sehr großes Modell damit langsamer; ist sie aus, ändert sich nichts.
- So sehen Sie das Modell jetzt: Sie bleibt für diese Sitzung erhalten, wird nicht in der Datei gespeichert und nicht in Szenen. Klicken, Einrasten und die Markierungen auf der Zeichnung wirken auf die mittlere Ansicht, sodass sie dort landen, wo der Zeiger ist.
- {{ui:Bild der Ansicht (.png)}} speichert, was gezeigt wird, einschließlich der Säume. Schalten Sie die Ansicht aus, ist das Bild wieder das einfache.
- Nicht enthalten: Stereo nebeneinander oder mit Headset, andere Brillenfarben und das Vieransichtsfenster (seine übrigen Ansichten werden flach gezeichnet).
