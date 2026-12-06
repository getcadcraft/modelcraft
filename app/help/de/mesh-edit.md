---
title: Ein Netz im Arbeitsbereich Netz bearbeiten
summary: Eckpunkte, Kanten und Flächen eines Netzes wählen, sie verschieben und extrudieren, einsetzen, abschrägen, schneiden, zusammenführen, füllen und überbrücken, mit beiden Tastenstilen.
keywords: Netz, Bearbeitungsmodus, Netz-Arbeitsbereich, Eckpunkt, Eckpunkte, Kante, Kanten, Fläche, Flächen, extrudieren, einsetzen, Fase, Schleife schneiden, Messer, halbieren, schwenken, zusammenführen, auflösen, füllen, Rasterfüllung, überbrücken, unterteilen, gleiten, proportionale Bearbeitung, Abfall, Arbeitsbereich
from: 4f44e48e
---

Der Arbeitsbereich {{ui:Netz}} bearbeitet ein [Netz](topic:meshes) Punkt für Punkt: seine Eckpunkte, Kanten und Flächen. Geometrie zum Drücken und Ziehen bleibt im Arbeitsbereich {{ui:Modell}}.

## Öffnen

- Wählen Sie {{ui:Netz}} in der Liste {{ui:Arbeitsbereich}} in der Werkzeugleiste, nach Datei, Bearbeiten und Kamera. Das gewählte Netz öffnet sich zum Bearbeiten; eine gewählte Gruppe oder Komponente wird vorher zu einem Netz (ein Schritt von {{ui:Rückgängig}}).
- Oder doppelklicken Sie auf ein Netz oder wählen Sie es mit den Modellierer-Tasten aus und drücken Sie {{key:Tab}}.
- Ist nichts gewählt, bietet das Bedienfeld Netze zum Hinzufügen an: Ebene, Gitter, Würfel, Kreis, Zylinder, Kegel, Kugel, Ico-Kugel und Torus. Ein neues landet dort, wohin die Ansicht blickt, und öffnet sich zum Bearbeiten.

{{ui:Zurück zum Modell}} (oder die Liste, {{key:Tab}} mit den Modellierer-Tasten, {{key:Esc}} bei nichts Gewähltem mit den Drücken/Ziehen-Tasten) geht zurück zu {{ui:Modell}} mit dem gewählten Netz. Während der Arbeitsbereich {{ui:Netz}} offen ist, verblasst der Rest des Modells, und die Zeichenwerkzeuge von {{ui:Modell}} sind weggeräumt.

## Wählen

| Tun | Um |
|---|---|
| {{key:1}} {{key:2}} {{key:3}} | Eckpunkte, Kanten oder Flächen wählen |
| Klick | Eines wählen; {{key:Shift}}+Klick fügt hinzu oder entfernt |
| Rahmen ziehen | Alles wählen, was innen liegt und sichtbar ist; {{key:Shift}} fügt hinzu, {{key:Ctrl}} entfernt |
| {{key:Alt}}+Klick auf eine Kante oder Doppelklick darauf | Ihre Kantenschleife (eine Flächenschleife im Flächenmodus; der ganze Rand bei einer offenen Kante) |
| {{key:Ctrl}}+{{key:Alt}}+Klick auf eine Kante | Ihr Kantenring |
| Dreifachklick | Alles, was damit verbunden ist |

Die Gruppe {{ui:Wählen}} hat außerdem {{ui:Alle}}, {{ui:Verbunden}}, {{ui:Schleife}}, {{ui:Ring}}, {{ui:Mehr}} und {{ui:Weniger}}.

## Verschieben, drehen, skalieren

{{ui:Verschieben}}, {{ui:Drehen}} und {{ui:Skalieren}} beginnen am Zeiger: bewegen Sie ihn, dann klicken Sie oder drücken {{key:Enter}}, um die Auswahl abzusetzen, oder {{key:Esc}}, um abzubrechen. {{key:X}}, {{key:Y}} oder {{key:Z}} (oder die Pfeiltasten) sperren eine Achse. Tippen Sie eine Distanz, einen Winkel oder einen Faktor für einen genauen Wert – [Berechnungen](topic:value-box#calculations) funktionieren auch.

**Proportionale Bearbeitung** ({{ui:Proportional}} oder im Bedienfeld): Eckpunkte in der Nähe der Auswahl folgen einer Verschiebung, umso weniger, je weiter sie entfernt sind, bis zur Reichweite, die Sie einstellen, mit dem Abfall, den Sie wählen. Schalten Sie {{ui:Nur entlang des Netzes}} ein, um entlang der Kanten statt gerade zu messen.

{{ui:Gleiten}} verschiebt eine gewählte Kantenschleife entlang der Kanten daneben.

## Die Form ändern

| Werkzeug | Wirkung |
|---|---|
| {{ui:Extrudieren}} | Zieht die gewählten Flächen entlang ihrer Normalen heraus, mit neuen Seitenflächen (oder macht Flächen aus offenen Randkanten). Tippen Sie die Distanz |
| {{ui:Einsetzen}} | Ein Band innerhalb des Umrisses der gewählten Flächen; drücken Sie {{key:I}} erneut für jede Fläche einzeln |
| {{ui:Fase}} | Schneidet die gewählten Kanten (oder mit {{key:Ctrl}}+{{key:Shift}}+{{key:B}} Eckpunkte) auf eine Breite; das Rad oder die Plus- und Minustasten fügen Segmente für eine gerundete Kante hinzu |
| {{ui:Schleife schneiden}} | Zeigen Sie auf eine Kante: neue Schleifen quer über den Ring vierseitiger Flächen; das Rad legt fest, wie viele; Klick zum Schneiden |
| {{ui:Messer}} | Klicken Sie Punkte auf Kanten oder Ecken; {{key:Enter}} schneidet gerade quer über die Flächen dazwischen, so wie Sie sie sehen |
| {{ui:Halbieren}} | Zeichnen Sie eine Linie auf dem Bildschirm: die gewählten Flächen (oder alle) werden entlang ihr geschnitten |
| {{ui:Schwenken}} | Dreht die gewählten Flächen oder offenen Kanten in Schritten um die blaue Achse (das Rad legt sie fest); eine volle Umdrehung schließt |
| {{ui:Unterteilen}} | Teilt die gewählten Kanten in zwei; ganze Flächen werden zu einem Gitter |
| {{ui:Zusammenführen}} | Die gewählten Eckpunkte werden in ihrer Mitte zu einem |
| {{ui:Auflösen}} | Nimmt die Auswahl heraus, behält aber die Oberfläche: Flächen verbinden sich |
| {{ui:Füllen}} | Eine Fläche über einem gewählten offenen Rand (oder zwischen zwei offenen Kanten) |
| {{ui:Rasterfüllung}} | Füllt einen offenen Rand mit einer geraden Anzahl Kanten mit einem Gitter aus Vierecken |
| {{ui:Brücke}} | Verbindet zwei gewählte offene Kantenschleifen mit Flächen |
| {{ui:Falte}} | Wie scharf die gewählten Kanten bleiben, wenn das Netz durch eine Unterteilungsfläche geglättet wird: vom Zentrum weg bewegen, das Rad nutzen (Schritte von 0.1) oder 0 bis 1 eintippen. Das Bedienfeld zeigt die Falte der gewählten Kanten und nimmt auch einen getippten Wert an. Gefaltete Kanten werden magenta gezeichnet |
| {{ui:Spiegeln}}, {{ui:Glätten}}, {{ui:Löschen}} | Flächen umdrehen; Eckpunkte zu ihren Nachbarn glätten; löschen nach dem Auswahlmodus |

Jedes ist ein Schritt von {{ui:Rückgängig}}. Texturkoordinaten, Farben und Gewichte folgen auf die neuen Flächen und Eckpunkte.

## Neu vernetzen

{{ui:Neu vernetzen}} erstellt das ganze Netz neu als gleichmäßige Dreiecke einer Größe, die Sie beim Drücken angeben (kleiner ist feiner und langsamer). Es schließt Löcher, verbindet sich überlappende Teile und gleicht ein Netz aus, das das Bildhauen gestreckt hat. Scharfe Kanten werden ganz leicht gerundet. UVs, Anstriche und Falten beginnen von vorn. Ein Schritt von {{ui:Rückgängig}}.

## Retopologie

Um ein neues, saubereres Netz über einem detaillierten zu bauen (eine Skulptur, ein Scan), wählen Sie das detaillierte unter {{ui:Retopologie}} › **Aufbauen auf** im Bedienfeld, dann:

- **Verschobene Punkte auf es einrasten:** Punkte, die Sie verschieben, und Kanten, die Sie extrudieren, landen auf seiner Oberfläche.
- **Die gewählten Punkte darauf setzen** verschiebt die gewählten Punkte jetzt auf es (ein Schritt von {{ui:Rückgängig}}).
- **Die Kanten dieses Netzes vorn anzeigen** zeichnet das Netz, das Sie aufbauen, über der Oberfläche, damit Sie es sehen.

## Letzte Operation anpassen

Nach {{ui:Einsetzen}}, {{ui:Fase}}, {{ui:Schleife schneiden}}, {{ui:Unterteilen}}, {{ui:Glätten}}, {{ui:Rasterfüllung}} oder {{ui:Schwenken}} zeigt das Bedienfeld ihre Einstellungen (Breite, Segmente, Profil, Schnitte …). Ändern Sie eine, und die Operation wird von ihrem Anfang aus neu ausgeführt, weiterhin als ein Schritt von {{ui:Rückgängig}}.

## Tasten

| | Drücken/Ziehen-Tasten | Modellierer-Tasten |
|---|---|---|
| Verschieben, drehen, skalieren | {{key:M}} {{key:Q}} {{key:S}} | {{key:G}} {{key:R}} {{key:S}} ({{key:G}} zweimal gleitet) |
| Extrudieren, einsetzen | {{key:P}}, {{key:F}} | {{key:E}}, {{key:I}} |
| Löschen | {{key:E}} oder {{key:Delete}} | {{key:X}} oder {{key:Delete}} |
| Falte | {{key:Shift+C}} | {{key:Shift+E}} |
| Alles, nichts, invertieren | {{key:Ctrl+A}}, {{key:Esc}}, {{key:Ctrl+I}} | {{key:A}}, {{key:Alt+A}}, {{key:Ctrl+I}} |
| Beide | {{key:Ctrl+B}} Fase, {{key:Ctrl+R}} Schleife schneiden, {{key:K}} Messer | dasselbe, und {{key:F}} füllen, {{key:M}} zusammenführen, {{key:Ctrl+X}} auflösen, {{key:L}} / {{key:Ctrl+L}} verbunden, {{key:Alt+N}} spiegeln, {{key:O}} proportional, {{key:Shift+V}} Eckpunkt-Gleiten |

Siehe auch [Netze](topic:meshes), [Modifikatoren an einem Netz](topic:modifiers) und [Noch nicht umgesetzt](topic:not-built-yet).
