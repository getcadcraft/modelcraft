---
title: Tastenkürzel und Mausaktionen
summary: Jedes Tastenkürzel, jede Mausaktion, jede Trackpad-Geste und jede Touch-Geste in ModelCraft, nach Zweck gruppiert.
keywords: Tastatur, Tastenkürzel, Tasten, Hotkeys, Maus, Trackpad, Touch, Gesten, Spickzettel, Strg, Befehl, Pfeiltasten
from: bfb46e42
---

Dies sind die Drücken/Ziehen-Tasten, mit denen ModelCraft startet. Für die andere Art siehe [Modellierer-Tasten](topic:keyboard#modeler-keys) unten und [ModelCraft-Einstellungen](topic:settings).

Tastenkürzel funktionieren, wenn die 3D-Ansicht oder eine Schaltfläche der Werkzeugleiste den Fokus hat. Haben Sie gerade in ein Feld im Panel getippt oder eine Liste in {{ui:Stil}} geändert, klicken Sie zuerst in die 3D-Ansicht, sonst gehen Ihre Tasten in dieses Feld. Siehe [Tasten, Maus und Trackpads](common:keys), wie Tasten auf jedem Computer geschrieben werden.

## Werkzeuge

| Taste | Werkzeug |
|---|---|
| {{key:Space}} | {{ui:Wählen}} |
| {{key:L}} | {{ui:Linie}} |
| {{key:R}} | {{ui:Rechteck}} |
| {{key:C}} | {{ui:Kreis}} |
| {{key:N}} | {{ui:Polygon}} |
| {{key:A}} | {{ui:Bogen}} |
| {{key:F}} | {{ui:Versetzen}} |
| {{key:B}} | {{ui:Farbeimer}} |
| {{key:P}} | {{ui:Drücken/Ziehen}} |
| {{key:M}} | {{ui:Verschieben}} |
| {{key:Q}} | {{ui:Drehen}} |
| {{key:S}} | {{ui:Skalieren}} |
| {{key:E}} | {{ui:Radierer}} |
| {{key:T}} | {{ui:Maßband}} |
| {{key:D}} | {{ui:Bemaßung}} |
| {{key:O}} | {{ui:Orbit}} |
| {{key:H}} | {{ui:Pan}} |
| {{key:Z}} | {{ui:Zoom}} |

Werkzeugbuchstaben funktionieren nur ohne Zusatztasten: {{key:Shift}} mit einem Buchstaben tut nichts, außer den unten genannten.

## Modell und Datei

| Taste | Wirkung |
|---|---|
| {{key:G}} | Komponente aus der Auswahl erstellen |
| {{key:Shift+G}} | Gruppe aus der Auswahl erstellen |
| {{key:Shift+Z}} | Zoom auf Grenzen (das ganze Modell) |
| {{key:Shift+F}} | Auswahlfilter: durch Flächen, Kanten, Eckpunkte, Objekte und zurück zu allem schalten. {{key:Shift+Alt+F}} schaltet ihn aus. Siehe [Dinge wählen](topic:select) |
| {{key:Shift+L}} | Alles unter dem Zeiger auflisten, durch das Modell hindurch sehen zu dem, was dahinter liegt, und es auswählen (oder die linke Taste eine halbe Sekunde ruhig halten). Siehe [Dinge wählen](topic:select) |
| {{key:Mod+Z}} | Rückgängig |
| {{key:Mod+Y}} oder {{key:Mod+Shift+Z}} | Wiederholen |
| {{key:Mod+S}} | Speichern (lädt die `.modelcraft`-Datei herunter) |
| {{key:Mod+O}} | Modell öffnen |
| {{key:Mod+A}} | Alles auswählen (in der geöffneten Gruppe, falls eine offen ist) |
| {{key:Mod+C}} | Auswahl kopieren |
| {{key:Mod+X}} | Auswahl ausschneiden |
| {{key:Mod+V}} | Einfügen: die Kopie folgt dem Zeiger, klicken Sie, wo sie hin soll |
| {{key:Mod+Shift+V}} | An gleicher Position einfügen (wo sie kopiert wurde) |
| {{key:Mod+D}} | Duplizieren: eine Kopie bewegt sich mit dem Zeiger, klicken Sie zum Absetzen |
| {{key:Delete}} oder {{key:Backspace}} | Auswahl löschen |
| {{key:PageDown}} / {{key:PageUp}} | Nächste / vorherige Szene |
| {{key:F1}} | Diese Hilfe öffnen oder schließen (auch {{ui:Hilfe}} in der App-Leiste; {{key:Esc}} in der Hilfe schließt sie) |
| {{key:Ctrl+Shift+F}} | Bildschirmmodus: Vollbild, dann Leisten ausgeblendet, dann normal (auf dem Mac ebenfalls Control) |

Das Menü Datei (und das Menü Hilfe der Menüstile) enthält außerdem {{ui:Über ModelCraft}}, das die laufende Version und Edition zeigt, einen Link zur Seite der App und eine Schaltfläche {{ui:Problem melden}}; die Befehlspalette findet es ebenfalls.

## Esc

{{key:Esc}} geht bei jedem Drücken eine Ebene zurück:

1. Bricht ab, was das Werkzeug gerade tut (eine Linie, die gezeichnet wird, ein Drücken/Ziehen, ein Verschieben). Alles geht zurück.
2. Wechselt zu {{ui:Wählen}}.
3. Hebt die Auswahl auf.
4. Schließt die Gruppe, die Sie bearbeiten.

Es stoppt auch Szenen, die laufen. Im Wertefeld leert {{key:Esc}}, was Sie getippt haben, und kehrt zur Ansicht zurück.

## Während ein Werkzeug arbeitet

| Taste | Wirkung |
|---|---|
| Eine Ziffer oder eines von `. , - ' " [ < * /` | Beginnt das Tippen im Wertefeld |
| {{key:Enter}} | Wendet an, was Sie im Wertefeld getippt haben |
| {{key:Right}} | Rastet auf die rote Achse ein (erneut drücken zum Lösen) |
| {{key:Left}} | Rastet auf die grüne Achse ein |
| {{key:Up}} | Rastet auf die blaue Achse ein |
| {{key:Down}} | Rastet parallel zur letzten Kante ein, über die Sie vor dem ersten Klick gefahren sind |
| {{key:Shift}} halten | Hält die Richtung, auf die Sie eingerastet sind, solange sie gehalten wird |
| {{key:Ctrl}}, {{key:Mod}} oder {{key:Alt}} (Verschieben) | Wechselt zwischen Verschieben und Kopieren |

Pfeiltasten-Sperren funktionieren bei {{ui:Linie}}, {{ui:Rechteck}}, {{ui:Kreis}}, {{ui:Polygon}}, {{ui:Verschieben}}, {{ui:Skalieren}} und {{ui:Maßband}} (beim Messen ab einem Punkt), nach dem ersten Klick. {{ui:Drücken/Ziehen}} bewegt sich immer in Richtung der Fläche und hat keine Sperren. Bei {{ui:Drehen}} zeigen die Pfeiltasten nach dem ersten Klick eine Meldung „Gesperrt“, ändern aber die Drehung nicht.

## Pfeiltasten zu anderen Zeiten

Wenn kein Werkzeug gerade etwas macht, bewegen die Pfeiltasten die Kamera:

| Taste | Wirkung |
|---|---|
| {{key:Left}} {{key:Right}} {{key:Up}} {{key:Down}} | Orbit |
| {{key:Shift}} mit einem Pfeil | Pan |

## Maus

| Aktion | Wirkung |
|---|---|
| Klick | Verwendet das aktuelle Werkzeug |
| Drücken, ziehen, loslassen | Wie zwei Klicks (für Zeichenwerkzeuge); eine Rahmenauswahl (für {{ui:Wählen}}); löscht unterwegs (für {{ui:Radierer}}) |
| Doppelklick | {{ui:Wählen}}: Fläche mit ihren Kanten, Kante mit ihren Flächen, öffnet eine Gruppe; leerer Raum schließt die Gruppe. {{ui:Drücken/Ziehen}}: wiederholt die letzte Distanz |
| Dreifachklick | {{ui:Wählen}}: alles Verbundene |
| {{key:Shift}} + Klick | {{ui:Wählen}}: in die Auswahl hinein und heraus umschalten |
| {{key:Mod}} + Klick | {{ui:Wählen}}: zur Auswahl hinzufügen |
| {{key:Shift}} + {{key:Mod}} + Klick | {{ui:Wählen}}: aus der Auswahl entfernen |
| Mittlere Taste ziehen | Orbit, mit jedem Werkzeug |
| {{key:Shift}} + mittlere Taste ziehen | Pan, mit jedem Werkzeug |
| Rechte Taste ziehen | Pan, mit jedem Werkzeug |
| Rad | Zoom zum Zeiger |

Es gibt kein Kontextmenü mit der rechten Maustaste.

## Trackpad

Was eine Zwei-Finger-Wischgeste bewirkt, hängt von {{ui:Einstellungen}} › {{ui:ModelCraft}} › {{ui:Scrollen}} ab:

| Geste | Trackpad (oder abgeleitet) | Mausrad |
|---|---|---|
| Zwei-Finger-Wischen | Orbit | Zoom zum Zeiger |
| {{key:Shift}} + Zwei-Finger-Wischen | Pan | Zoom |
| Zusammenziehen (Pinch) | Zoom zum Zeiger | Zoom zum Zeiger |
| Zwei Finger drücken und ziehen (sekundärer Klick gehalten) | Pan | Pan |

Siehe [Orbit, Pan und Zoom](topic:orbit-pan-zoom#on-a-trackpad) und [ModelCraft-Einstellungen](topic:settings#scrolling-mouse-wheel-or-trackpad).

## Modellierer-Tasten

Mit {{ui:Einstellungen}} › {{ui:ModelCraft}} › Steuerung auf den Stil Modellierer gestellt:

| Taste | Wirkung |
|---|---|
| {{key:W}} oder {{key:Space}} | {{ui:Wählen}} |
| {{key:L}} / {{key:B}} / {{key:C}} / {{key:N}} | {{ui:Linie}} / {{ui:Rechteck}} / {{ui:Kreis}} / {{ui:Polygon}} |
| {{key:E}} | {{ui:Drücken/Ziehen}} (Extrudieren) |
| {{key:T}} | {{ui:Maßband}} |
| {{key:D}} | {{ui:Bemaßung}} |
| {{key:G}} | Verschiebt die Auswahl sofort, vom Zeiger aus |
| {{key:R}} | Dreht die Auswahl um ihre Mitte (blaue Achse) |
| {{key:S}} | Skaliert die Auswahl um ihre Mitte |
| {{key:X}} / {{key:Y}} / {{key:Z}} beim Verschieben oder Drehen | Sperrt die rote / grüne / blaue Achse (erneut zum Lösen) |
| Klick oder {{key:Enter}} | Absetzen |
| {{key:Esc}} oder Rechtsklick | Zurücklegen |
| {{key:Shift+D}} | Duplizieren und die Kopie verschieben |
| {{key:X}} oder {{key:Delete}} | Auswahl löschen |
| {{key:A}} / {{key:Alt+A}} | Alles wählen / nichts wählen |
| {{key:Tab}} | Die gewählte Gruppe oder Komponente öffnen; erneut zum Schließen |
| {{key:Mod+G}} / {{key:Mod+Shift+G}} | Gruppe erstellen / Komponente erstellen |
| Ziffernblock {{key:1}} / {{key:3}} / {{key:7}} | Vorne / rechts / oben ({{key:Mod}} für hinten / links / unten) |
| Ziffernblock {{key:5}} | Perspektive ein oder aus |
| Ziffernblock {{key:.}} | Auf die Auswahl zoomen |
| {{key:Home}} oder {{key:Shift+C}} | Zoom auf Grenzen |
| {{key:Shift+Tab}} | Fang ein oder aus |
| Mittlere Taste ziehen / mit {{key:Shift}} / mit {{key:Mod}} | Orbit / Pan / Zoom |
| {{key:Alt}} + ziehen / {{key:Alt+Shift}} + ziehen | Orbit / Pan (ohne mittlere Taste) |

Kopieren, Einfügen, Rückgängig, Speichern und Öffnen behalten die oben genannten Tasten. Getippte Werte, das Wertefeld und {{ui:Drücken/Ziehen}} funktionieren in beiden Stilen gleich.

## Touchscreen

| Geste | Wirkung |
|---|---|
| Tippen | Ein Klick mit dem aktuellen Werkzeug |
| Doppeltippen | Ein Doppelklick |
| Drücken, ziehen, loslassen | Wie Drücken, Ziehen, Loslassen mit der Maus |
| Zwei Finger: zusammenziehen | Zoom |
| Zwei Finger: gemeinsam bewegen | Pan (Einstellungen › ModelCraft › Touchscreen kann es auf Orbit stellen) |
| Drei Finger: gemeinsam bewegen | Orbit (Pan, wenn zwei Finger orbiten) |
| Einen Finger eine Weile ruhig halten | Beendet das Werkzeug, wie Enter; ohne laufende Aktion dann ziehen, um zu orbiten |
| Zweiter Finger während einer Ein-Finger-Aktion | Bricht diese Aktion ab |
| Werkzeug {{ui:Orbit}}, dann einen Finger ziehen | Orbit |

Um auf einem Touchscreen einen Wert einzugeben, tippen Sie unten auf das Wertefeld, tippen Sie und drücken Sie auf der Tastatur die Taste Enter (oder Los).

## Wo Verschieben zu finden ist

{{ui:Verschieben}} liegt im Werkzeug {{ui:Verschieben}}, Taste {{key:M}}: wählen Sie, was verschoben werden soll, klicken Sie auf einen Basispunkt, dann auf einen zweiten Punkt oder tippen Sie eine Distanz. Siehe [Verschieben, kopieren und Anordnungen erstellen](topic:move-copy).
