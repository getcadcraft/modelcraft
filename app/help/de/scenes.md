---
title: Ansichten als Szenen speichern
summary: Eine Kamera und einen Stil als Szene speichern, sie aktualisieren und umbenennen, und durch Szenen schrittweise oder abspielend gehen, um einen Entwurf vorzustellen.
keywords: Szene, Ansicht, gespeicherte Ansicht, Kamera, Präsentation, Animation, abspielen, Diashow, Bild auf, Bild ab, Tabs, Rundgang
from: d8fbfd3e
---

Eine **Szene** merkt sich eine Kameraposition, einen Stil und was ausgeblendet ist: woher Sie blicken, perspektivisch oder parallel, den Flächenstil, Kanten, die Sonneneinstellungen, ausgeblendete Gruppen, ausgeschaltete Tags und den Schnitt. Szenen werden in der Datei `.modelcraft` gespeichert.

## Eine Szene hinzufügen

1. Richten Sie die Ansicht ein: orbiten, zoomen, einen Stil wählen, die Sonne einstellen.
2. Klicken Sie im Bereich {{ui:Szenen}} rechts auf {{ui:Szene hinzufügen}}.

   Die Szene erscheint in der Liste, benannt „Scene 1“, „Scene 2“ und so weiter, und als Reiter quer über der 3D-Ansicht. Die Statuszeile sagt „Scene 1 gespeichert: diese Kamera, dieser Stil und was ausgeblendet ist.“

## Zu einer Szene gehen

- Klicken Sie auf ihren Reiter über der 3D-Ansicht oder auf ihren Namen in der Liste {{ui:Szenen}}.
- Oder drücken Sie {{key:PageDown}} für die nächste Szene und {{key:PageUp}} für die vorherige. {{ui:Weiter}} und {{ui:Zurück}} unter der Liste tun dasselbe.

Die Kamera gleitet in etwas mehr als einer halben Sekunde zur Szene. Ist Ihr Computer so eingestellt, dass Bewegung reduziert wird, springt sie direkt dorthin.

## Eine Szene ändern, umbenennen oder löschen

Jede Szene in der Liste hat drei kleine Schaltflächen nach ihrem Namen:

- **Aktualisieren** (die kreisförmigen Pfeile): speichert die aktuelle Kamera, den Stil und was ausgeblendet ist, in diese Szene. „Scene 2 aktualisiert.“
- **Umbenennen** (der Stift): öffnet einen Dialog „Szene umbenennen“. Tippen Sie den neuen Namen und klicken Sie auf {{ui:Speichern}}.
- **Löschen** (der Papierkorb): entfernt die Szene. „Scene 2 gelöscht. Ctrl+Z bringt sie zurück.“

Eine Szene hinzuzufügen, zu aktualisieren, umzubenennen und zu löschen sind Schritte von {{ui:Rückgängig}}, wie Änderungen am Modell.

Eine Szene, die mit [Foto angleichen](topic:match-photo) entstand, hält außerdem ein Foto hinter dem Modell. Wenn Sie sie wählen, kommt das Foto zurück; wenn Sie orbiten, verschwindet es.

## Die Kamera einer Szene sperren

Wenn Sie dieselbe Ansicht immer wieder rendern, während sich der Entwurf ändert, sperren Sie die Kamera dieser Szene, damit die Ansicht nie aus Versehen wandert.

1. Klicken Sie in der Liste {{ui:Szenen}} auf die Schaltfläche **Sperren** (das offene Vorhängeschloss) nach dem Namen der Szene. Sie schließt sich, und der Reiter der Szene über der 3D-Ansicht zeigt ein kleines Vorhängeschloss. Die Statuszeile sagt „Scene 2: Kamera gesperrt.“
2. Gehen Sie zur Szene, wann immer Sie rendern wollen: die Kamera kehrt genau zur gespeicherten Ansicht zurück, sodass Bilder, die daraus entstehen, mit den früheren übereinstimmen.

Während die Kamera gesperrt ist, speichert **Aktualisieren** weiterhin den Stil und was ausgeblendet ist in der Szene, aber die Kamera bleibt, wo sie war, auch wenn Sie weggeorbitet haben. Klicken Sie das Vorhängeschloss erneut an, um zu entsperren; Aktualisieren speichert dann wieder die aktuelle Ansicht. Sperren und Entsperren sind Schritte von {{ui:Rückgängig}}, und die Sperre wird in der Datei `.modelcraft` gespeichert.

## Vorführen

1. Fügen Sie zwei oder mehr Szenen hinzu.
2. Klicken Sie unter der Liste auf {{ui:Wiedergabe}}. ModelCraft geht alle paar Sekunden zur nächsten Szene und nach der letzten wieder zur ersten.
3. Klicken Sie auf {{ui:Stopp}} (dieselbe Schaltfläche) oder drücken Sie {{key:Esc}}, um anzuhalten.

Für eine Sonnenstudie fügen Sie eine Szene pro Stunde hinzu, nur mit geänderter {{ui:Uhrzeit}}, und spielen Sie sie dann ab. Siehe [Stile und Sonnenschatten](topic:styles-shadows#a-sun-study).

Um ohne Leisten vorzuführen, drücken Sie zweimal {{key:Ctrl+Shift+F}}: erst Vollbild, dann Vollbild mit ausgeblendeten Leisten. Die Szenenreiter bleiben über der Ansicht.

## Was eine Szene zeigt

Eine Szene merkt sich, was beim Speichern ausgeblendet war: Gruppen und Komponenten, die Sie [ausgeblendet](topic:hide-isolate) haben, [Tags](topic:tags), die Sie ausgeschaltet haben, und welche [Schnittebene](topic:sections) schneidet. Zu der Szene zu gehen, blendet diese Dinge wieder aus und ein. So kann eine Szene das ganze Haus zeigen, die nächste das Haus mit ausgeschaltetem Tag des Dachs, die nächste einen Schnitt durch es.

Ausgeblendete lose Flächen und Kanten sind nicht Teil von Szenen. Zu einer Szene zu gehen, erzeugt keinen Schritt von {{ui:Rückgängig}}. Szenen, die von einem früheren Build von ModelCraft gespeichert wurden, lassen das Ausgeblendete, wie es ist; klicken Sie auf Aktualisieren, um es in sie zu speichern.

## Eine Animation exportieren

{{ui:Animation exportieren}} unter der Liste spielt die Szenen von der ersten bis zur letzten ab, bewegt die Kamera sanft zwischen ihnen und speichert den Film als **WebM**-Video (zwei Sekunden Bewegung und eine kurze Pause je Szene). Es zeichnet die Ansicht auf, wie Sie sie sehen, in ihrer Größe auf dem Bildschirm, in der [Präsentationsansicht](topic:styles-shadows#presentation-view) (ohne Achsen, Hilfslinien oder Auswahl). Drücken Sie {{key:Esc}} oder klicken Sie erneut auf die Schaltfläche, um ohne Speichern anzuhalten. WebM spielt in Browsern und VLC, und Videoeditoren wandeln es um.

Für einen gerenderten Rundgang (Himmel, Sonne, Schatten, Materialien) in einer Größe, die Sie wählen, verwenden Sie stattdessen {{ui:Video rendern…}}: ohne Animationsschlüssel nimmt es die Szenen in der Reihenfolge als Weg der Kamera. Siehe [Die Kamera und Objekte animieren](topic:animation).

## Wissenswertes

- Eine Änderung des Stils oder das Bewegen der Kamera nach dem Gehen zu einer Szene ändert die Szene nicht, bis Sie auf Aktualisieren klicken.
- Szenen werden nicht nach Collada, OBJ, glTF, STL oder IFC exportiert.
