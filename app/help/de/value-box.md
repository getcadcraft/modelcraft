---
title: Genaue Maße in das Wertfeld eintippen
summary: Alle Arten, Längen, Größen, Punkte, Versätze, Winkel, Seiten und Kopien einzutippen, und wie Einheiten und nackte Zahlen gelesen werden.
keywords: Wertfeld, Maßfeld, VCB, eintippen, genau, Maß, Länge, Einheiten, Fuß, Zoll, metrisch, Millimeter, Koordinaten, Versatz, Anordnung, Seiten, Winkel, Dezimalkomma
from: 4f09e09d
---

Das Wertfeld sitzt in der Statusleiste unten, mit einer Beschriftung, die sich mit dem Werkzeug ändert. Während Sie arbeiten, zeigt es die Live-Größe; jederzeit können Sie eine genaue eintippen.

## So tippen Sie

1. Beginnen Sie die Aktion mit einem Klick (die erste Ecke, die Fläche, der Punkt, von dem aus Sie verschieben).
2. Tippen Sie. Sie müssen das Wertfeld nicht anklicken: Eine Ziffer oder eines der Zeichen `. , - ' " [ < * /` schickt Ihre Eingabe dorthin.
3. Drücken Sie {{key:Enter}}.

Drücken Sie {{key:Esc}} im Wertfeld, um es zu leeren und zur Ansicht zurückzukehren. Auf einem Touchscreen tippen Sie auf das Wertfeld, um die Tastatur einzublenden.

Kann ModelCraft nicht lesen, was Sie eingetippt haben, sagt die Statusleiste: „Geben Sie eine Länge ein, zum Beispiel 3m oder 10'6" oder 4m,3m.“ Kann das Werkzeug es nicht verwenden, sagt es „Das hat nicht funktioniert: …“ mit dem Grund.

## Längen

| Eingabe | Bedeutet |
| --- | --- |
| `3m` `320cm` `3200mm` | Meter, Zentimeter, Millimeter |
| `10'` `10ft` `10 feet` | Fuß |
| `6"` `6in` `6 inches` | Zoll |
| `10'6"` `10' 6"` `10'-6 1/2"` | Fuß und Zoll, mit Bruch |
| `6 1/2"` `6-1/2"` `3/4"` | Zoll mit Bruch |
| `1.5ft` `.5m` | Dezimalzahlen mit Einheit |
| `120` | Eine nackte Zahl, in der Einheit des Modells |

**Eine nackte Zahl verwendet die Einheit des Modells**, wie sie im Auswahlfeld unten rechts angezeigt wird: Zoll in einem Fuß-und-Zoll-Modell (also ist `120` 10 Fuß), Millimeter in einem Millimeter-Modell, und so weiter. Eine eingetippte Einheit gewinnt immer, unabhängig von der Einheit des Modells. Typografische Anführungszeichen und Striche (’ ” ′ ″) werden ebenfalls als Fuß und Zoll gelesen.

:::warning
Verwenden Sie für Dezimalstellen immer einen **Punkt**: `2.5m`. Ein Komma trennt zwei Werte, also bedeutet `2,5` 2 und 5 (zwei Werte), unabhängig von Ihren Spracheinstellungen.
:::

## Berechnungen

Jede Länge kann eine Berechnung sein: Addieren Sie mit `+`, subtrahieren Sie mit `-`, multiplizieren Sie mit `*`, dividieren Sie mit `/`, und verwenden Sie Klammern. Kein Taschenrechner nötig.

| Eingabe | Bedeutet |
| --- | --- |
| `2.5/3` | Ein Drittel von 2.5 (in der Einheit des Modells) |
| `12'6"+3/4"` | 12' 6 3/4" |
| `(24'-0")/3` | 8' |
| `2*450mm` | 900 mm |
| `4+7/16` | 4 7/16" in einem Fuß-und-Zoll-Modell |
| `3m-25cm` | 2.75 m |

Eine nackte Zahl steht in der Einheit des Modells, wenn sie eine Länge ist (`2.5/3` ist in einem Meter-Modell 0.833 m), und ein schlichter Faktor, wenn sie eine Länge multipliziert oder dividiert (`2*450mm`). Winkel und Faktoren nehmen Berechnungen ebenfalls an: `90/2` ist 45°. Zwei Längen miteinander multipliziert ergeben eine Fläche, keine Länge, daher wird `2m*3m` abgelehnt.

Kann ModelCraft es nicht berechnen, sagt die Statusleiste, was falsch ist und wo, zum Beispiel „Division durch null (Zeichen 4).“ Eine Klammer startet ebenfalls das Wertfeld, sodass Sie mit `(` beginnen können.

Diese behalten ihre eigene Bedeutung: `/3`, `3x` und `*3` nach einer Kopie, `24s` für Seiten, und `/3` bei gewählter Kante (es [unterteilt die Kante](topic:divide)).

## Je Werkzeug

| Werkzeug | Beschriftung | Eingabe |
| --- | --- | --- |
| {{ui:Linie}} | {{ui:Länge}} | Eine Länge (in Richtung des Zeigers), oder ein Punkt oder Versatz (unten) |
| {{ui:Rechteck}} | {{ui:Maße}} | Zwei Längen: `4m,3m`, `12',10'`. Ein Semikolon funktioniert ebenfalls: `4m;3m` |
| {{ui:Kreis}}, {{ui:Vieleck}} | {{ui:Seiten}}, dann {{ui:Radius}} | Vor dem ersten Klick die Anzahl der Seiten: `12s` oder `12` (3 bis 999). Danach den Radius |
| {{ui:Drücken/Ziehen}} | {{ui:Abstand}} | Eine Länge. Eine negative geht in die andere Richtung |
| {{ui:Verschieben}} | {{ui:Abstand}} | Eine Länge (in Richtung des Zeigers), oder ein Punkt oder Versatz. Nach einer Kopie: `3x`, `*3`, `/3` |
| {{ui:Drehen}} | {{ui:Winkel}} | Grad: `90`, `-45`, `22.5` |
| {{ui:Skalieren}} | {{ui:Skalierung}} | Ein Faktor über 0: `2`, `0.5`, `1.25` |
| {{ui:Maßband}} | {{ui:Versatz}} oder {{ui:Länge}} | Eine Länge |
| {{ui:Teilen}} | {{ui:Teile}} | Wie viele gleiche Teile: `5`, `5s` oder `/5` (2 bis 1000). Siehe [Eine Kante oder Kurve in gleiche Teile teilen](topic:divide) |
| {{ui:Schleifenschnitt}} | {{ui:Schnitte}} | `40%` (ein Anteil der Kante), eine Distanz, `3s` (drei Schnitte) oder `/4` (vier gleiche Teile). Siehe [Ein Band von Kanten mit Schleifenschnitt hinzufügen](topic:loop-cut) |
| {{ui:Bemaßung}} | {{ui:Versatz}}, dann {{ui:Länge}} | Wo die Maßlinie hingeht; direkt nach dem Setzen ändert eine neue Länge die Größe des Modells |
| {{ui:Wählen}} | {{ui:Wert}} | Mit einer gewählten Bemaßung oder Kante ändert eine neue Länge die Größe des Modells. Siehe [Bemaßen und Größe ändern](topic:dimensions) |

## Punkte und Versätze

Für {{ui:Linie}} und {{ui:Verschieben}}, nach dem ersten Klick:

- `[x,y,z]` geht zu diesem genauen Punkt im Modell (in den eigenen Achsen der Gruppe, wenn Sie innerhalb einer Gruppe bearbeiten). Beispiel: `[0,0,3m]` ist 3 m gerade über dem Ursprung.
- `<dx,dy,dz>` geht so weit vom ersten Punkt entlang Rot, Grün und Blau. Beispiel: `<0,0,10'>` ist 10 Fuß gerade nach oben.

Jeder der drei Werte kann seine eigene Einheit haben: `<12',0,6">`.

## Kopien nach einem Verschieben

Direkt nach einer Kopie mit {{ui:Verschieben}}:

| Eingabe | Erzeugt |
| --- | --- |
| `3x` oder `*3` | 3 Kopien in einer Reihe im gleichen Abstand |
| `/3` | 3 Kopien, gleichmäßig verteilt vom Original bis zur ersten Kopie |

Bis zu 500 Kopien. Siehe [Verschieben, kopieren und Anordnungen erstellen](topic:move-copy#a-row-of-copies).

## Eingetippte Längen brauchen eine Richtung

Eine einzelne eingetippte Länge geht in die Richtung, in die der Zeiger vom ersten Klick aus zeigt. Tippen Sie direkt nach dem Klicken, bevor Sie überhaupt bewegt haben, gibt es noch keine Richtung, und nichts passiert. Bewegen Sie den Zeiger ein wenig in die Richtung, in die Sie wollen, dann tippen Sie.

## Die Einheit des Modells

Ändern Sie die Einheit im Auswahlfeld unten rechts: {{ui:ft und in}}, in, ft, yd, mi, mil, µm, mm, cm, m oder km, soweit sie in {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Einheiten}} eingeschaltet sind (die eigene Einheit des Modells ist immer da). Eine Länge, die mit dem Zeichen einer beliebigen Einheit eingetippt wird, wird in dieser Einheit gelesen. Siehe [Einheiten, eingetippte Werte und die Einheitenlisten](common:unit-lists). Sie ändert, wie Längen angezeigt und wie nackte Zahlen gelesen werden; das Modell bleibt gleich groß. Die Einheit wird in der Datei gespeichert.

So werden Größen angezeigt:

| Einheit | Längen | Flächen | Volumen |
| --- | --- | --- | --- |
| ft und in | `10' 6 1/2"` (auf 1/16") | sq ft | cu ft |
| in | `126 1/2"` | sq in | cu in |
| m | `3.2 m` | m² | m³ |
| cm | `320 cm` | cm² | cm³ |
| mm | `3200 mm` | m² ab 0.01 m², sonst mm² | m³ ab 0.01 m³, sonst mm³ |

Ein neues Modell beginnt in Fuß und Zoll, wenn die Sprache des Browsers auf eine US-Region eingestellt ist (sowie Liberia und Myanmar), und sonst überall in Millimetern. Eine in {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Einheiten}} mit Stern markierte Einheit wird stattdessen verwendet, wenn ModelCraft sie hat. Oder ändern Sie das Auswahlfeld nach {{ui:Neu}}.
