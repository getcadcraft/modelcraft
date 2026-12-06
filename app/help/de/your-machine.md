---
title: Womit Ihr Rechner rendert
summary: Einstellungen › Rendern zeigt die Grafik, die Prozessorkerne und den Speicher, die dieser Browser der App erlaubt, und die Stufe, die festlegt, wo das Rendern beginnt.
keywords: Ihr Rechner, Grafikkarte, GPU, WebGPU, WebGL, Prozessor, CPU, Kerne, Threads, Speicher, RAM, gemeinsamer Speicher, Isolation, Stufe, Tempo, Geschwindigkeit, langsam, Rendergeschwindigkeit, Laptop, fps, Bildrate, Geschwindigkeitsanzeige, Leistung, Grafikspeicher, langsame Ansicht
from: f17b3dff
---

Öffnen Sie {{ui:Einstellungen}} ({{key:Mod+,}}), bleiben Sie im eigenen Reiter dieser App und scrollen Sie zu {{ui:Rendern}}. {{ui:Ihr Rechner}} listet auf, was dieser Browser der App fürs Rendern erlaubt. Nichts davon verlässt Ihren Computer.

| Zeile | Was sie bedeutet |
| --- | --- |
| {{ui:Grafik}} | Die Grafikkarte, die der Browser meldet. „WebGPU“ bedeutet, dass sie die ganze Renderarbeit leisten kann; „Nur WebGL 2“ bedeutet, dass die Live-Ansicht und {{ui:Ein Bild rendern…}} sie verwenden (hohe Qualität mit dem WebGL-Pfadverfolger), während das Rendern in der Ansicht und die Renderwarteschlange, die WebGPU brauchen, nicht angeboten werden; ein Software-Ersatz bedeutet, dass alles auf dem Prozessor läuft |
| {{ui:Prozessor}} | Wie viele Prozessorkerne der Browser meldet |
| {{ui:Speicher}} | Ungefähr wie viel Arbeitsspeicher der Computer hat, wenn der Browser es angibt. Manche Browser tun es nicht |
| {{ui:Gemeinsamer Speicher}} | Ob die Seite Speicher zwischen ihren Workern teilen darf. An: Jeder Kern kann an einer Kopie der Szene arbeiten; aus: Jeder braucht eine eigene Kopie, sodass eine große Szene auf weniger Kernen gleichzeitig Platz findet |
| {{ui:Schneller Prozessorcode}} | Ob der Browser den schnelleren WebAssembly-Code ausführt. Ohne ihn wird ein langsamerer Ersatz verwendet |
| {{ui:Stufe}} | {{ui:Grafikkarte, hoch}}, {{ui:Grafikkarte, einfach}} oder {{ui:Nur Prozessor}}, mit dem Grund darunter |

## Die Stufe

Die Stufe legt fest, wo die [Live-Ansicht](topic:live-view) beginnt ({{ui:Für diesen Computer}}), wie viele gestreute Objekte sie zeichnet und wie viele Flächen eine [Unterteilungsfläche](topic:modifiers#subdivision-surface) in der Ansicht zeigen darf, damit ein Laptop mit eingebautem Grafikchip oder ganz ohne Grafikkarte reaktionsschnell bleibt. Ein eingebauter oder Telefon-Grafikchip oder 4 GB Speicher oder weniger bekommen nie {{ui:Grafikkarte, hoch}}.

:::note
Browser unterscheiden sich. Derselbe Computer kann in einem Browser WebGPU und in einem anderen „Nur WebGL 2“ zeigen. Unter Linux haben die meisten Browser noch kein WebGPU.
:::

## Geschwindigkeitsanzeige

Wenn sich das Orbit langsam anfühlt, wählen Sie {{ui:Ansicht}} › {{ui:Geschwindigkeitsanzeige}} (oder suchen Sie nach fps, Bildrate, Geschwindigkeit, Leistung oder Grafikspeicher). Unten links in der 3D-Ansicht erscheint ein kleines Feld. Sie ist zu Beginn aus, und Ihre Wahl wird auf diesem Computer gespeichert.

| Zeile | Was sie bedeutet |
| --- | --- |
| {{ui:Bilder pro Sekunde}} | Wie viele Bilder die Ansicht jede Sekunde zeichnet, während Sie orbiten, schwenken oder bearbeiten. Sie wird bei unter 30 in der Warnfarbe und bei unter 15 in der Fehlerfarbe angezeigt, und ihr Tooltip sagt dasselbe in Worten |
| {{ui:Langsamstes Bild}} | Die längste Zeit, die ein Bild in den letzten fünf Sekunden brauchte |
| {{ui:Dreiecke}}, {{ui:Zeichenaufrufe}} | Was das letzte Bild gezeichnet hat. Weniger von beidem macht ein Bild günstiger |
| {{ui:Geometrien}}, {{ui:Texturen}} | Wie viele von jedem die Grafikseite hält |
| {{ui:Grafikspeicher}} | Eine Schätzung: die Größe der Puffer und Texturen des Modells zusammengezählt. Es ist nicht das, was die Grafikkarte hat oder nutzt, da ein Browser das einer Seite nicht mitteilt |

Die Zeile sagt {{ui:Ruhend}}, wenn eine halbe Sekunde lang nichts gezeichnet wurde. Die Ansicht zeichnet nur, wenn sich etwas ändert, daher gibt es bei einem stillstehenden Modell keine Bildrate; das ist nicht „0“. Die kleine Kurve unter den Zeilen zeigt die Bildzeiten der letzten zehn Sekunden. {{ui:Kopieren}} legt die Zeilen als Text in die Zwischenablage, mit der App-Version und dem Grafik-Renderer, den der Browser meldet, zum Einfügen in einen Bericht. Das Kreuz schließt das Feld. Das Feld nimmt der Ansicht die Maus nie weg, außer bei seinen zwei Schaltflächen.

Ist die Bildrate niedrig, schauen Sie auf die Stufe oben und die Zeile Grafik: Ein Software-Ersatz oder {{ui:Nur Prozessor}} ist von Natur aus langsam. Weniger Dreiecke und Zeichenaufrufe (verbergen Sie, was Sie nicht brauchen, verwenden Sie Komponenten für wiederholte Teile) helfen am meisten.

Nicht umgesetzt: der tatsächliche Speicherverbrauch der Karte, die Anzeige in den anderen Apps, ein in eine Datei gespeichertes Protokoll.
