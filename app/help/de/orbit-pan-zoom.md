---
title: Orbit, Pan und Zoom
summary: Mit der Maus, dem Trackpad, einem Touchscreen oder der Tastatur um das Modell fahren und zu Standardansichten springen.
keywords: Orbit, Pan, Zoom, langes Drücken, drei Finger, zwei Finger, tippen, navigieren, Kamera, Ansicht, Ansicht drehen, Trackpad, Touch, Zusammenziehen, mittlere Taste, Zoom auf Grenzen, Perspektive, Parallel, Draufsicht, Iso
from: 076bb1ec
---

Sie können die Kamera jederzeit bewegen, sogar mitten im Zeichnen einer Linie oder beim Drücken einer Fläche: das Werkzeug wartet an der Stelle, an der es war.

## Mit einer Maus mit drei Tasten

| Um | Tun Sie dies |
|---|---|
| Orbit | Mit der mittleren Taste (das Rad drücken) ziehen |
| Pan | Mit der rechten Taste ziehen, oder {{key:Shift}} halten und mit der mittleren Taste ziehen. Das Drücken oder Loslassen von {{key:Shift}} während eines Ziehens wechselt zwischen Orbit und Pan |
| Zoom | Am Rad drehen. Es zoomt zur Fläche unter dem Zeiger oder zum Punkt darunter in der Tiefe der Mitte der Ansicht |
| Das ganze Modell sehen | {{key:Shift+Z}} oder {{ui:Grenzen}} |

Orbit dreht die Ansicht um den Teil des Modells unter dem Zeiger, sodass dieser Punkt stehen bleibt, während sich alles darum dreht. Über leerem Raum dreht es um die Mitte der Ansicht. Pan hält den Punkt, den Sie gegriffen haben, unter dem Zeiger.

Um immer um die Mitte der Ansicht zu orbiten oder um Orbit und Pan schneller oder langsamer zu machen, öffnen Sie {{ui:Einstellungen}} ({{key:Mod+,}}), Reiter {{ui:ModelCraft}}, **Orbit und Pan**. Die Geschwindigkeiten gelten für die Maus, das Trackpad, Touch und die Pfeiltasten.

Ein Rechtsklick ohne Ziehen tut nichts; ModelCraft hat kein Kontextmenü mit der rechten Maustaste.

## Ohne mittlere Taste

Verwenden Sie die Kamerawerkzeuge in der Werkzeugleiste oder die Tastatur:

1. Drücken Sie {{key:O}} (oder klicken Sie auf {{ui:Orbit}}) und ziehen Sie mit der linken Taste, um zu orbiten. Halten Sie {{key:Shift}} während des Ziehens, um zu schwenken.
2. Drücken Sie {{key:H}} (oder klicken Sie auf {{ui:Pan}}) und ziehen Sie, um zu schwenken.
3. Drücken Sie {{key:Z}} (oder klicken Sie auf {{ui:Zoom}}) und ziehen Sie nach oben, um hineinzuzoomen, nach unten, um herauszuzoomen.
4. Drücken Sie {{key:Space}}, um zu {{ui:Wählen}} zurückzukehren, oder drücken Sie die Taste des nächsten Werkzeugs, das Sie brauchen.

Die Kamerawerkzeuge ersetzen das Werkzeug, das Sie gerade benutzt haben. Um sich mitten in einer Operation umzusehen, ohne sie zu verlieren, verwenden Sie stattdessen die Tastatur:

- Die Pfeiltasten orbiten.
- {{key:Shift}} mit den Pfeiltasten schwenkt.

Während ein Zeichenwerkzeug mitten in einer Operation steckt (nach seinem ersten Klick), sperren die Pfeiltasten Richtungen, statt zu orbiten. Siehe [Einrasten und Fang](topic:inference#lock-a-direction).

## Auf einem Trackpad

Der einfachste Weg: öffnen Sie {{ui:Einstellungen}} ({{key:Mod+,}}), Reiter {{ui:ModelCraft}}, und stellen Sie Scrollen auf **Trackpad** (oder lassen Sie es auf „Selbst ermitteln“). Dann wischen Sie mit zwei Fingern, um zu orbiten, halten Sie {{key:Shift}} und wischen Sie, um zu schwenken, und ziehen Sie zusammen, um zu zoomen – ganz ohne Kamerataste. Siehe [ModelCraft-Einstellungen](topic:settings#scrolling-mouse-wheel-or-trackpad).

Mit Scrollen auf **Mausrad**:

:::mac
- **Zoom:** mit zwei Fingern scrollen oder zusammenziehen. Beides zoomt zum Zeiger.
- **Pan:** mit zwei Fingern drücken (ein sekundärer Klick) und die Finger unten lassen, während Sie ziehen. Aktivieren Sie „Sekundärer Klick“ in den **Systemeinstellungen** unter **Trackpad**, wenn der Zwei-Finger-Klick nichts tut.
- **Orbit:** drücken Sie {{key:O}} und ziehen Sie mit einem Finger, oder verwenden Sie die Pfeiltasten.
- Ein Halten von {{key:Ctrl}} beim Klicken zählt in ModelCraft je nach Browser möglicherweise nicht als Rechtsklick: es kann stattdessen wie ein Klick mit gehaltenem {{key:Ctrl}} wirken. Verwenden Sie zum Schwenken das Drücken mit zwei Fingern.
:::

:::windows linux
- **Zoom:** mit zwei Fingern scrollen. Zusammenziehen zoomt auch, wo der Treiber des Touchpads es als Scrollen mit {{key:Ctrl}} sendet.
- **Pan:** mit der rechten Taste ziehen (auf vielen Touchpads: die untere rechte Ecke drücken und ziehen), oder {{key:H}} drücken und ziehen.
- **Orbit:** drücken Sie {{key:O}} und ziehen Sie, oder verwenden Sie die Pfeiltasten.
:::

Mit dem Mausrad zoomt das Scrollen mit zwei Fingern; es schwenkt nicht. Das ist das Gegenteil vieler Webseiten, und so verhält sich das Mausrad in den meisten 3D-Modellierern.

:::tip
{{key:Space}} wählt in ModelCraft das Werkzeug {{ui:Wählen}}. Das Halten von {{key:Space}} und Ziehen schwenkt nicht, wie es in einigen anderen Apps tut.
:::

## Auf einem Touchscreen

:::touch
- **Ein Finger** verwendet das aktuelle Werkzeug: **tippen** zum Klicken, **drücken und ziehen**, um zu zeichnen oder zu ziehen.
- Während der Finger eines Zeichenwerkzeugs unten ist, zeigt eine **Lupe** darüber, was unter dem Finger liegt, sodass Sie den Endpunkt, den Mittelpunkt oder die Kante sehen, auf die er einrastet, bevor Sie loslassen.
- **Eine halbe Sekunde ruhig halten**, um zu beenden, was das Werkzeug tut, wie es {{key:Enter}} tut: eine Kurve, eine Linienkette. Ohne laufende Aktion orbitet ruhiges Halten und dann Ziehen mit demselben Finger, bis Sie loslassen.
- **Zwei Finger**, zusammen gezogen, **schwenken**; **zusammenziehen**, um zu zoomen. Beides funktioniert in einer Geste.
- **Drei Finger**, zusammen gezogen, **orbiten**.
- Um sie zu tauschen (zwei Finger orbiten, drei schwenken), öffnen Sie {{ui:Einstellungen}}, Reiter {{ui:ModelCraft}}, Touchscreen.
- Setzen eines zweiten Fingers **bricht** ab, was der erste Finger begonnen hat (ein halb gezeichnetes Rechteck, ein Drücken/Ziehen im Gange). Heben Sie die Finger und beginnen Sie erneut.
- Eine kleine Leiste unten in der Ansicht hat **Fertig** ({{key:Enter}}), **Abbrechen** ({{key:Esc}}) und **Rückgängig**, für Situationen ohne Tastatur.
- Einrasten und Auswählen reichen mit dem Finger etwas weiter als mit der Maus, und die Schaltflächen sind größer, damit ein Finger sie trifft.
:::

:::mouse
Auf einem Touchscreen verwendet ein Finger das aktuelle Werkzeug (tippen zum Klicken, ruhig halten zum Beenden oder ruhig halten und ziehen zum Orbiten), zwei Finger schwenken und zoomen mit Zusammenziehen, drei Finger orbiten, und eine kleine Leiste bietet Fertig, Abbrechen und Rückgängig an.
:::

## Standardansichten

1. Klicken Sie in der Werkzeugleiste in der Gruppe {{ui:Kamera}} auf {{ui:Ansichten}}.
2. Wählen Sie {{ui:Iso}}, {{ui:Oben}}, {{ui:Vorne}}, {{ui:Rechts}}, {{ui:Hinten}}, {{ui:Links}} oder {{ui:Unten}}.

Die Ansicht dreht sich in diese Richtung und passt das ganze Modell ein. {{ui:Vorne}} blickt nach Norden, entlang der grünen Achse; {{ui:Oben}} blickt senkrecht nach unten mit Norden oben.

Der Ansichtswürfel oben rechts in der Ansicht tut dasselbe mit einem Klick, dazu Kanten und Ecken, einen Kompassring zum Drehen des Modells und eine Startschaltfläche. Siehe [Der Ansichtswürfel](topic:view-cube).

## Perspektive und Parallelprojektion

Wählen Sie {{ui:Ansichten}}, dann {{ui:Perspektive}}. Ein Häkchen bedeutet, dass die Perspektive an ist. Ist sie aus, ist die Ansicht eine Parallelprojektion (orthografisch): Linien, die im Modell parallel sind, bleiben auf dem Bildschirm parallel, was man für Aufrisse von {{ui:Vorne}} oder {{ui:Rechts}} will. Die Statuszeile sagt „Perspektive.“ oder „Parallelprojektion.“

Jede Szene merkt sich, ob sie perspektivisch war. Siehe [Ansichten als Szenen speichern](topic:scenes).

## Bodenraster, Achsen und der Drehteller

Drei weitere Schalter stehen im Menü {{ui:Ansichten}}. Sie ändern, wie Sie das Modell sehen; keiner von ihnen wird in der Datei gespeichert.

- {{ui:Bodenraster}} zeichnet ein Raster von Linien auf den Boden der Zeichenachsen (die Rot-Grün-Ebene), wobei die beiden Linien durch den Ursprung stärker gezeichnet sind. Die Linien stehen 1, 2 oder 5 mal einer Zehnerpotenz auseinander, gewählt so, dass etwa zehn über das Modell passen, und das Raster reicht auf jeder Seite über das Modell hinaus. Wenn Sie die Achsen verschoben haben (siehe [Die Zeichenachsen verschieben und drehen](topic:axes)), wandert das Raster mit ihnen.
- {{ui:Achsen}} blendet die roten, grünen und blauen Achsenlinien ein oder aus. Sie sind am Anfang an, und eine Präsentationsansicht blendet sie ohnehin aus.
- {{ui:Drehteller}} dreht die Ansicht langsam (15 Grad pro Sekunde) um die Mitte der Ansicht, wie ein Teil auf einem Drehteller, und behält Abstand und Höhe bei. Berühren Sie die Ansicht oder drücken Sie eine beliebige Taste, und er hält an, wo er gerade ist.
