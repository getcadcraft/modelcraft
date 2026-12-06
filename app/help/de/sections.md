---
title: Schnittebenen: das Modell aufschneiden
summary: Eine Schnittebene setzen, um in das Modell zu sehen, sie hindurchschieben, umkehren oder den Schnitt ausschalten.
keywords: Schnitt, Schnittebene, Schnittansicht, Schnitt, Ausschnitt, Ausschneiden, innen, Grundriss, Scheibe, Querschnitt, Clip
from: 46935400
---

Eine Schnittebene schneidet das Modell auf, sodass Sie innen sehen und arbeiten können: einen Grundriss eines Hauses, das Innere eines Schranks. Das Modell wird nicht verändert; der Schnitt ist nur eine Ansicht.

## Eine setzen

1. Klicken Sie in der Gruppe {{ui:Kamera}} auf {{ui:Schnitt}}.
2. Klicken Sie auf eine Fläche. Die Ebene wird auf dieser Fläche platziert, mit vier Pfeilen, die auf Sie zeigen.

   Klicken Sie neben einer Fläche, um eine Ebene zu setzen, die quadratisch zu der Richtung steht, in die Sie am meisten blicken. Drücken Sie vorher eine Pfeiltaste, um sie stattdessen quadratisch zu Rot ({{key:Right}}), Grün ({{key:Left}}) oder Blau ({{key:Up}}) zu stellen.

Die Seite, auf die die Pfeile zeigen, wird **weggeschnitten**. Eine auf einer Fläche platzierte Ebene schneidet noch nichts: schieben Sie sie in das Modell.

## Verschieben, umkehren, ausschalten

Klicken Sie auf den Umriss der Ebene, um sie zu wählen. In {{ui:Objektinfo}}:

- {{ui:Entlang ihrer Pfeile}} zeigt, wo sie sitzt. Tippen Sie eine neue Distanz und drücken Sie {{key:Enter}}, um sie durch das Modell zu schieben; das Tippen von `-1m` bei einer Ebene, die Sie auf einer vorderen Fläche platziert haben, verschiebt sie 1 m ins Modell.
- {{ui:Umkehren}} dreht die Pfeile um, sodass die andere Seite weggeschnitten wird.
- {{ui:Aktiv (schneidet das Modell)}}: eine Ebene schneidet jeweils. Haken Sie das Kästchen einer anderen Ebene an oder setzen Sie eine neue, und diese schneidet stattdessen.
- Benennen Sie sie in {{ui:Name}} um; löschen Sie sie mit {{key:Delete}} oder dem {{ui:Radierer}}.

Wo die Ebene einen geschlossenen Volumenkörper durchquert, wird der Schnitt in einer dunklen Farbe gefüllt. Nicht geschlossene Geometrie (eine einzelne Fläche, ein offener Kasten) wird geschnitten, aber nicht gefüllt.

## Anzeigen und ausblenden

In {{ui:Ansichten}}:

- {{ui:Schnittebenen anzeigen}} blendet die Umrisse und Pfeile der Ebenen aus (der Schnitt bleibt).
- {{ui:Schnitte anzeigen}} schaltet den Schnitt aus und zeigt das ganze Modell, ohne die Ebenen zu löschen.

Die [Präsentationsansicht](topic:styles-shadows#presentation-view) blendet die Umrisse ebenfalls aus.

## Wissenswertes

- Was weggeschnitten wird, kann nicht angeklickt oder eingerastet werden, sodass Sie auf dem zeichnen können, was der Schnitt zeigt.
- Schnittebenen, welche davon aktiv ist und die beiden Schalter werden in der ModelCraft-Datei gespeichert. Jede Änderung ist ein Schritt von {{ui:Rückgängig}}.
- Exporte enthalten immer das ganze Modell: ein Schnitt ist eine Ansicht, keine Bearbeitung.
- Um den Schnitt als Kurven zu behalten, verwenden Sie [Konturen](topic:contours-from-objects).
