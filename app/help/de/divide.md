---
title: Eine Kante oder Kurve in gleiche Teile teilen
summary: Eine Linie in gleich große Stücke teilen oder einem Bogen oder Kreis eine neue Anzahl von Segmenten geben, mit dem Werkzeug Teilen.
keywords: teilen, Kante teilen, gleiche Teile, gleiche Segmente, Kante aufteilen, Segmente, unterteilen, Kanten unterteilen, Bogensegmente, Kreissegmente, Punkte entlang einer Linie
from: d98282af
---

{{ui:Teilen}} schneidet eine Kante in gleich große Stücke, mit einer Ecke an jedem Schnitt. Nutzen Sie die Ecken zum Einrasten, um Linien von dort zu beginnen oder um Teile einer Fläche zu drücken und zu ziehen.

## Eine Kante teilen

1. Klicken Sie in der Werkzeugleiste auf {{ui:Teilen}} oder wählen Sie eine Kante und klicken Sie in {{ui:Objektinfo}} auf {{ui:Teilen…}}.
2. Zeigen Sie auf die Kante. Markierungen zeigen, wo die Schnitte liegen werden: über der Mitte der Kante sind es zwei Teile; bewegen Sie sich zu einem Ende hin für mehr.
3. Klicken Sie, um sie in die gezeigten Teile zu teilen. Oder geben Sie eine Zahl ein, etwa `5` (oder `5s`, oder `/5`), und drücken Sie {{key:Enter}}: sie teilt sofort.

Die Teile bleiben ausgewählt, und es ist ein Schritt von {{ui:Rückgängig}}. Eine Fläche, zu der die Kante gehört, behält ihre Form und erhält die neuen Ecken.

## Einen Bogen oder Kreis teilen

Zeigen Sie auf ein beliebiges Segment eines Bogens oder Kreises: er wird als Ganzes geteilt.

- Ein Bogen oder Kreis, dessen Ecken sonst niemand verwendet und der flach auf seiner Fläche liegt, wird **mit der gewünschten Anzahl Segmente neu gezeichnet** auf dem echten Bogen. Seine Enden bleiben, wo sie sind, und er bleibt eine Kurve, sodass Sie ihn weiterhin mit einem Klick wählen und seinen Radius in {{ui:Objektinfo}} ändern können. Ein 24-seitiger Kreis, geteilt in 8, wird zu einem Achteck.
- Jede andere Kurve – der Rand eines gezogenen Zylinders, eine mit {{ui:Kurve}} gezeichnete Kurve, ein Bogen mit an seinen Ecken angesetzten Linien – erhält neue Ecken in gleichen Längen entlang der Kurve, und nichts bewegt sich.

## Mit den Modellierer-Tasten

Das Werkzeug ist mit den Modellierer-Tasten dasselbe (Einstellungen › ModelCraft › Tasten oder der Stil Modellierer). Dort steht es im Menü {{ui:Netz}} als {{ui:Kanten unterteilen}}.

## Wissenswertes

- Eingetippte Zahlen gehen von 2 bis 1000; das Bewegen des Zeigers ergibt bis zu 100.
- Eine mit {{ui:Kurve}} gezeichnete Kurve behält ihre Punkte: nach {{ui:Punkte bearbeiten}} wird sie aus ihnen neu gezeichnet, und die neuen Ecken sind weg.

Um einen ganzen Ring von Flächen statt einer Kante zu schneiden, siehe [Ein Band von Kanten mit Schleife schneiden hinzufügen](topic:loop-cut). Siehe auch [Flächen mit Linien, Rechtecken, Kreisen und Bögen zeichnen](topic:draw-faces) und [Genaue Maße im Wertefeld eingeben](topic:value-box).
