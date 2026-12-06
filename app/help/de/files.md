---
title: Öffnen, Speichern, Importieren und Exportieren
summary: Die ModelCraft-Datei, was Sie hereinholen und hinausschicken können, wohin Dateien gehen und was sich offline und zwischen Browsern ändert.
keywords: Dateigröße, große Datei, Größenkarte, was die Datei groß macht, öffnen, speichern, importieren, exportieren, Datei, 3dm, skp, wiederherstellen, automatisch speichern, zuletzt verwendet, Desktop, in 3D öffnen, Übergabe, herunterladen, ModelCraft-Datei, dae, collada, obj, gltf, glb, stl, step, stp, ifc, dwg, dxf, Formate, offline, speichern unter
from: 942d09b3
---

ModelCraft liest und schreibt Dateien auf Ihrem Computer. Nichts wird hochgeladen: eine Datei, die Sie öffnen, wird im Browser gelesen, und eine Datei, die Sie speichern, ist ein Download. Siehe [Wo Ihre Dateien liegen](common:your-files).

## Formate auf einen Blick

| Format | Öffnen | Importieren | Exportieren | Wofür |
|---|---|---|---|---|
| ModelCraft (`.modelcraft`) | ja | nein | {{ui:Speichern}} | Ihre Arbeitsdatei. Behält alles. |
| USD (`.usd`, `.usda`, `.usdc`, `.usdz`) | ja | ja | {{ui:Speichern unter}}, {{ui:Exportieren}} | Rendering- und Szenenzusammenstellungsprogramme. Das eigene USD von ModelCraft behält alles. Siehe [USD speichern, öffnen und exportieren](topic:usd). |
| SketchUp (`.skp`) | nein | ja | nein | Modelle aus SketchUp übernehmen. Behält Gruppen, Komponenten, Farben, Texturen auf Flächen, Tags und weiche Kanten. Siehe [Ein SKP-Modell übernehmen](topic:import-sketchup-files). |
| Collada (`.dae`) | nein | ja | ja | Modelle mit anderen 3D-Modellierern austauschen. Behält Gruppen, Komponenten und Farben. |
| OBJ (`.obj`) | nein | ja | ja | Render- und Visualisierungsprogramme. |
| glTF (`.glb`, `.gltf`) | nein | ja | nur `.glb` | Web-Betrachter, Spiel-Engines, AR. |
| STL (`.stl`) | nein | ja | ja | 3D-Druck (in Millimetern). |
| PLY (`.ply`) | nein | ja | ja | Netze mit Farben: Scans, Farbdruck. |
| FBX (`.fbx`) | nein | ja | ja | Modelle aus und für Animations- und Spielprogramme (lesen: FBX 2011 und neuer; schreiben: binäres FBX 7.4). |
| Alembic (`.abc`) | nein | ja | nein | Geometrie-Caches, bei ihrem ersten Abtastwert. |
| STEP (`.step`, `.stp`) | nein | ja | nein | Teile aus Teilemodellierern und von Lieferanten, als geschlossene Netze in ihrer echten Größe. Siehe [Dateiformate](topic:formats). |
| SolidCraft (`.sc`, `.solidcraft`) | nein | ja | nein | Die gespeicherten Volumenkörper eines Entwurfs, jeder Körper eine eigene Form, geschlossen, wo der Körper geschlossen ist, bereit für die Druckstufe. Maße und Verlauf bleiben in der Datei: öffnen Sie sie in PartCraft, um sie zu ändern. Siehe [Dateiformate](topic:formats). |
| `.3dm` | nein | ja | nein | NURBS-Modelle: Polyflächen, Netze, Kurven, Blöcke und Layer, als Netze, Kanten, Komponenten und Tags. Siehe [Ein .3dm-Modell übernehmen](topic:import-3dm-files). |
| 3MF (`.3mf`) | nein | nein | ja | 3D-Druck, mit Farben (in Millimetern). Aus {{ui:Auf 3D-Druck prüfen (STL oder 3MF)…}}: siehe [Ein Modell für den 3D-Druck vorbereiten](topic:print-3d). |
| IFC (`.ifc`) | nein | nein | ja | BIM-Programme und BimCraft. |
| DWG (`.dwg`) | nein | ja | ja | Ein Lageplan oder Grundriss zum Modellieren; Senden des Modells an ein CAD-Programm. |
| DXF (`.dxf`) | nein | ja | ja | Dasselbe, für jedes CAD-Programm. |

[Dateiformate im Detail](topic:formats) listet genau auf, was jedes Format behält und weglässt.

## Die ModelCraft-Datei

{{ui:Schließen}} in der Gruppe {{ui:Datei}} schließt das geöffnete Modell und lässt ein leeres zurück; es fragt zuerst, wenn es nicht gespeicherte Änderungen gibt.

Eine `.modelcraft`-Datei behält das ganze Modell: Geometrie, Gruppen, Komponenten, Hilfslinien, Szenen, die Einheiten sowie die Kamera und den Stil, die Sie beim Speichern verwendet haben. Sie behält nicht den Verlauf für Rückgängig.

### Ein Modell öffnen

1. Klicken Sie in der Gruppe {{ui:Datei}} auf {{ui:Öffnen}} oder drücken Sie {{key:Mod+O}}.
2. Wenn das Modell auf dem Bildschirm nicht gespeicherte Änderungen hat, fragt ModelCraft: „Dieses Modell hat nicht gespeicherte Änderungen. Zuerst eine Kopie speichern?“ Wählen Sie {{ui:Kopie speichern}}, {{ui:Änderungen verwerfen}} oder {{ui:Abbrechen}}.
3. Wählen Sie die Datei `.modelcraft`.

Das Modell öffnet sich in den Einheiten, in denen es gespeichert wurde, mit der Kamera, mit der es gespeichert wurde. Sie können eine Datei `.modelcraft` auch auf die 3D-Ansicht ziehen oder in der Liste der zuletzt verwendeten Dateien auf der Startkarte anklicken (Browser, die eine Datei erneut öffnen können, und die Desktop-App).

:::desktop
In der Desktop-App öffnet ein Doppelklick auf eine Datei `.modelcraft` sie in ModelCraft, und ebenso **Öffnen mit** bei einer Collada-, OBJ-, glTF-, DWG- oder DXF-Datei (sie wird in ein neues Modell importiert).
:::

### Ein Modell speichern

Klicken Sie auf {{ui:Speichern}} oder drücken Sie {{key:Mod+S}}. Der Browser lädt `<name>.modelcraft` herunter, wobei der Name die geöffnete Datei ist oder „Untitled“ für ein neues Modell.

:::desktop
In der Desktop-App schreibt {{ui:Speichern}} die geöffnete Datei an derselben Stelle. Ein neues Modell fragt, wohin es gespeichert werden soll.
:::

- {{ui:Speichern unter}} ({{key:Mod+Shift+S}}) speichert eine Kopie als `.modelcraft`-Datei oder als [USD](topic:usd); wo der Browser es kann, fragt er nach Namen und Ort. Andernfalls benennen Sie die heruntergeladene Datei um: das nächste Speichern nach dem Öffnen der umbenannten Datei verwendet den neuen Namen.
- Jedes Speichern ist ein neuer Download. Je nach Einstellung des Browsers landet er direkt in Ihrem Downloads-Ordner oder fragt, wohin. Ist eine Datei mit diesem Namen schon da, hängen die meisten Browser eine Nummer an, etwa `Untitled (1).modelcraft`.

:::chromium
Um jedes Mal den Ordner zu wählen, öffnen Sie die Einstellungen des Browsers, suchen Sie nach „Downloads“ und schalten Sie „Vor dem Herunterladen jeder Datei nachfragen, wo sie gespeichert werden soll“ ein.
:::

:::firefox
Um jedes Mal den Ordner zu wählen, öffnen Sie **Einstellungen**, dann **Allgemein**, und wählen Sie unter „Downloads“ die Option „Immer nachfragen, wo Dateien gespeichert werden sollen“.
:::

:::safari
Um zu ändern, wohin Downloads gehen, öffnen Sie **Safari**, dann **Einstellungen**, dann **Allgemein**, und stellen Sie „Speicherort für Dateidownloads“ ein.
:::

### Ein neues Modell beginnen

Klicken Sie auf {{ui:Neu}}. Gibt es nicht gespeicherte Änderungen, fragt ModelCraft zuerst. Ein neues Modell beginnt leer, in der Einheit Ihrer Sprache (Fuß und Zoll in den Vereinigten Staaten, Millimeter sonst), ohne Szenen.

### Wenn der Browser schließt, bevor Sie speichern

ModelCraft behält eine Kopie nicht gespeicherter Arbeit in Ihrem Browser, wenige Sekunden nach jeder Änderung. Die Kopie wird im Hintergrund geschrieben, sodass ein großes Modell Sie nicht aufhält. Schließen der Tab oder der Browser, bevor Sie speichern, fragt ModelCraft beim nächsten Öffnen „Ihre Arbeit wiederherstellen?“. Mit Wiederherstellen öffnet sich das Modell, wie es war, aber noch nicht als Datei gespeichert: speichern Sie es, um es zu behalten. Siehe [Ihre Arbeit wiederherstellen](common:recover).

### Aus CadCraft: In ModelCraft öffnen

Im Zeichenprogramm CadCraft übergibt **Ansicht**, dann **Mehr**, dann **In ModelCraft öffnen** die geöffnete Zeichnung als DWG in einem neuen Tab an ModelCraft. Sie kommt so an, wie eine importierte DWG ankommt: Linien auf dem Boden, in einer Gruppe, bereit zum Modellieren. Nichts wird hochgeladen; die Datei läuft durch den eigenen Speicher Ihres Browsers.

### Was die Datei groß macht

Ein großes Modell braucht lange zum Speichern, und es hilft zu wissen, warum. **Modellinfo**, dann **Größe** zeichnet die Datei als Kästchen: je größer das Kästchen, desto mehr der gespeicherten Datei nimmt es ein. Bilder, Komponenten, Gruppen, Netze, Materialien, Szenen und die lose Geometrie auf oberster Ebene bekommen je eine Farbe, und unter der Karte steht eine Legende. Eine Komponente, die fünfzigmal platziert ist, ist ein einziges Kästchen mit der Markierung „50-mal platziert“, weil die Datei sie einmal behält.

- **Klicken Sie auf ein Kästchen**, um es zu wählen. Bei einer Gruppe oder Komponente werden ihre Platzierungen auch im Modell gewählt und in der {{ui:Gliederung}} angezeigt. Das Größenfenster blockiert das Modell nicht, solange dieser Tab offen ist, sodass Sie daneben weiterarbeiten können.
- **Doppelklicken Sie auf ein Kästchen** oder drücken Sie {{key:Enter}}, um hineinzugehen und seine Teile zu sehen. Die Zeile über der Karte zeigt, wo Sie sind; klicken Sie auf einen früheren Schritt oder drücken Sie {{key:Backspace}}, um wieder herauszugehen.
- **Pfeiltasten** bewegen sich zwischen den Kästchen. Jedes Kästchen hat einen gesprochenen Namen mit seiner Größe und seinem Anteil am umgebenden Teil.
- **Größte Dinge** listet die zwanzig größten Dinge mit Name, Art, Größe und Anteil. Klicken Sie auf eine Überschrift, um nach Größe, Name oder Art zu sortieren; klicken Sie auf eine Zeile, um ihr Kästchen in der Karte zu markieren.
- **Wo verwendet** wählt die Platzierungen der gewählten Gruppe oder Komponente. **Ungenutzte entfernen** löscht Gruppen und Komponenten, die nirgends platziert sind; **Rückgängig** holt sie zurück.

Die Größen sind die des Textes, den Speichern schreibt, der nicht komprimiert ist; die Summe ist also die Größe der gespeicherten Datei (der Abschnitt Datei zeigt dieselbe Zahl). Sehr kleine Teile, unter 0.2% des Kastens, in dem sie liegen, werden in einem Kasten **Sonstiges** zusammengefasst. ModelCraft kann Bilder noch nicht verkleinern; ein großes Bild lässt sich von hier aus also nicht schrumpfen – ersetzen Sie es durch ein kleineres.

## Importieren

Importieren fügt eine Datei dem geöffneten Modell hinzu; es ersetzt es nicht.

1. Klicken Sie in der Gruppe {{ui:Datei}} auf {{ui:Importieren}} oder ziehen Sie die Datei auf die 3D-Ansicht.
2. Wählen Sie eine Datei aus SketchUp, Collada, OBJ, glTF, FBX, PLY, STL, Alembic, STEP, `.3dm`, USD, DWG oder DXF.

   Die Datei kommt als **eine Gruppe** an, ausgewählt, und die Ansicht zoomt darauf. Die Statusleiste sagt, was angekommen ist, und listet alles auf, was nicht importiert werden konnte, etwa „Nicht importiert: 2 Texturen“.

3. Um direkt an ihrer Geometrie zu arbeiten, doppelklicken Sie auf die Gruppe, um darin zu bearbeiten, oder klicken Sie auf {{ui:Zerlegen}}.

Einiges ist zu wissen:

- **Größe und Oben-Richtung:** Collada-Dateien geben ihre Einheit und ihre Hochachse an, und ModelCraft rechnet sie um. glTF ist immer in Metern. OBJ-Dateien tragen keine Einheit: ModelCraft liest sie als Meter, mit Y nach oben. Kommt ein OBJ 1000-mal zu groß oder zu klein an, verwenden Sie [Skalieren](topic:rotate-scale) mit einem Faktor wie `0.001` oder `1000`.
- **DWG und DXF** kommen als Linien (Kanten) auf dem Boden an, nicht als Flächen. Sagt die Zeichnung ihre Einheit nicht, fragt ein Dialog mit dem Titel „Zeicheneinheiten“, was eine Zeicheneinheit ist. Siehe [Modellieren auf einem Lageplan](topic:site-plan).
- **Grenzen:** Dateien über 300 MB werden zum Import abgelehnt und über 200 MB zum Öffnen. Dateien mit mehr als 2 Millionen Eckpunkten oder Flächen werden als zu groß abgelehnt. Eine OBJ-Datei über 64 MB wird abgelehnt, bevor sie gelesen wird. Textdateien (Collada, OBJ, ASCII-STL, USD-Text) werden stückweise gelesen, etwa 4 MB auf einmal, sodass kein einzelner Textblock eine ganze Datei hält; eine 16-MB-OBJ-Datei brauchte in unserem Test beim Öffnen etwa 0.5 GB Speicher.

## Exportieren

1. Klicken Sie in der Gruppe {{ui:Datei}} auf {{ui:Exportieren}}.
2. Wählen Sie ein Format: {{ui:glTF binary (.glb)}}, {{ui:Collada (.dae)}}, {{ui:OBJ (.obj)}}, {{ui:STL für den Druck (.stl, Millimeter)}}, {{ui:PLY mit Farben (.ply)}}, {{ui:USD (.usda, .usdc, .usdz)…}}, {{ui:IFC für BimCraft (.ifc)}}, {{ui:DWG für CAD (.dwg, 2004)}} oder {{ui:DXF für CAD (.dxf, R12)}}.

Der Browser lädt die Datei herunter, benannt wie das Modell. Das ganze Modell wird exportiert, nicht nur die Auswahl. glTF-, Collada- und OBJ-Dateien werden im Hintergrund geschrieben, sodass ModelCraft weiterarbeitet, während ein großes Modell exportiert wird; der Download startet, wenn die Datei fertig ist. Ein leeres Modell wird nicht exportiert: „Das Modell ist leer: Zeichnen Sie zuerst etwas.“ Siehe [Ein Modell für andere Programme exportieren](topic:export-model).

## Online und offline

Alles in ModelCraft läuft auf Ihrem Computer, daher funktionieren Modellieren, Öffnen, Speichern, Importieren und Exportieren ohne Verbindung, sobald die App geladen ist.

Um ModelCraft ganz ohne Verbindung zu öffnen, speichern Sie es für die Offline-Nutzung, während Sie online sind:

1. Klicken Sie in der App-Leiste oben auf {{ui:Für Offline speichern}}.
2. Die Schaltfläche zählt hoch („Speichern: 40 von 212“), während sie speichert. ModelCraft speichert seine eigenen Dateien (darunter den DWG-Leser), diese Hilfe und die 3D-Bibliothek, daher kann es eine Weile dauern.
3. Wenn die Schaltfläche {{ui:Offline bereit}} anzeigt, öffnet sich ModelCraft von derselben Adresse ohne Verbindung, und der DWG-Import funktioniert auch offline.

Klicken Sie später auf {{ui:Offline bereit}} für {{ui:Erneut speichern (neueste Version holen)}} oder {{ui:Offline-Kopie entfernen}}. Zeigt die Schaltfläche {{ui:Speichern nicht möglich}}, wurden einige Dateien nicht geladen: prüfen Sie die Verbindung und klicken Sie erneut. {{ui:Offline nicht verfügbar}} bedeutet, dass dieses Browserfenster keine Kopie behalten kann (private Fenster und einige verwaltete Computer). Siehe [Offline arbeiten](common:offline).

Cloud-Speicherung ist noch nicht verfügbar. Jedes Modell liegt dort, wo Sie es speichern.

:::offline
Sie sind offline. Sie können weiter modellieren und speichern. Solange die App-Leiste nicht {{ui:Offline bereit}} zeigt, laden Sie diesen Tab nicht neu, bis Sie wieder online sind.
:::

## Desktop-App

:::desktop
Sie verwenden ModelCraft in CadCraft Studio, der Desktop-App mit allen acht Apps. Dateien öffnen und speichern sich dort, wo Sie wählen.
:::

## Wiederherstellungspunkte, Zurücksetzen und Wiederholen

- {{ui:Wiederherstellungspunkt speichern...}} (Menü „Bearbeiten“) hält eine benannte Kopie des ganzen Modells in der geöffneten Datei fest. {{ui:Wiederherstellungspunkte…}} listet sie mit Datum, Uhrzeit und Zeitzone; {{ui:Zurückholen}} stellt einen als einzelnen Schritt wieder her, sodass {{ui:Rückgängig}} zu dem Stand zurückführt, an dem Sie waren. Sie können einen Punkt umbenennen oder löschen. Eine Datei hält bis zu 20 Punkte und etwa 6 MB davon; passt ein neuer Punkt nicht hinein, werden Sie informiert und nichts wird verworfen. Punkte werden mit der Datei gespeichert (speichern Sie sie, um sie zu behalten) und gehören nicht zum Verlauf für Rückgängig oder zu Exporten.
- {{ui:Zur gespeicherten Datei zurückkehren}} stellt das Modell so wieder her, wie es beim letzten Speichern oder Öffnen war. Auch das ist ein Schritt, sodass {{ui:Rückgängig}} Ihre Änderungen zurückbringt. Ein nie gespeichertes Modell hat nichts, wohin es zurückgehen könnte. Es stellt das Modell wieder her; Ansicht und Einstellungen bleiben, wie sie sind.
- {{ui:Letzten Befehl wiederholen}} (Menü „Bearbeiten“, Ctrl+Shift+Y) führt den letzten Befehl aus der Werkzeugleiste oder dem Menü erneut aus. {{ui:Rückgängig}}, {{ui:Wiederholen}}, Alles auswählen, {{ui:Abbrechen}} und die Wiederherstellungsbefehle werden nicht wiederholt.

:::web
ModelCraft läuft im Browser auf Mac, Windows und Linux und in CadCraft Studio, der Desktop-App mit allen acht Apps in einer Installation, von getcadcraft.com/download.
:::
