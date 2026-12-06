---
title: Tags: Mengen von Dingen ein- und ausblenden
summary: Gruppen und Komponenten einen Tag geben, etwa Möbel oder Wände, und alles mit diesem Tag auf einmal ausblenden oder einblenden.
keywords: Tags, Tag, Layer, Ebenen, anzeigen, ausblenden, Sichtbarkeit, ordnen, Möbel, Wände, ohne Tag, Tag umbenennen, Tag löschen
from: 88066aac
---

Ein Tag ist ein Name, den Sie Gruppen und Komponenten geben, etwa **Möbel**, **Wände** oder **Gelände**, damit Sie alles mit diesem Tag auf einmal ausblenden oder einblenden können. Tags sind das, was CAD-Programme Layer nennen. Um eine Sache auf einmal auszublenden, siehe [Ausblenden, isolieren und einblenden](topic:hide-isolate).

## Ein Tag erstellen

1. Klicken Sie rechts in {{ui:Tags}} auf {{ui:Tag hinzufügen}}.
2. Tippen Sie seinen Namen und drücken Sie {{key:Enter}}.

Um ein Tag umzubenennen, klicken Sie in {{ui:Tags}} auf seinen Namen, tippen Sie den neuen und drücken Sie {{key:Enter}}. Zwei Tags können keinen gleichen Namen haben.

## Gruppen und Komponenten taggen

1. Wählen Sie eine oder mehrere Gruppen oder Komponenten.
2. Wählen Sie in {{ui:Objektinfo}} das Tag unter {{ui:Tag}}. {{ui:Neuer Tag…}} erstellt ein neues und versieht die Auswahl damit.

{{ui:Ohne Tag}} entfernt das Tag. Die Zahl neben jedem Tag in {{ui:Tags}} sagt, wie viele Gruppen und Komponenten es haben.

Taggen Sie Gruppen und Komponenten, nicht lose Flächen und Kanten: Zeichnen Sie die Dinge, die Sie taggen wollen, zuerst als Gruppen (wählen Sie sie und drücken Sie {{key:Shift+G}}).

## Ausblenden und einblenden

Klicken Sie auf das Auge neben einem Tag. Alles mit diesem Tag verschwindet aus der Sicht, wo immer es im Modell liegt (auch in anderen Gruppen), und Klicks und Einrastungen gehen an ihm vorbei. Klicken Sie erneut auf das Auge, um es wieder einzublenden. Dinge {{ui:ohne Tag}} werden immer angezeigt.

Bearbeiten Sie innerhalb einer Gruppe, deren Tag Sie ausblenden, schließt sich die Gruppe.

## Die Baumansicht nach Tag sortieren

Die {{ui:Gliederung}} hat oberhalb ihrer Liste eine Sortierauswahl: {{ui:Wie gebaut}}, {{ui:Name}} oder {{ui:Tag}}. Mit {{ui:Tag}} liest sich die Liste als Überschriften, eine pro Tag in der Reihenfolge des Felds {{ui:Tags}}, jede mit ihrer Anzahl und den Objekten darunter nach Namen (Stuhl 2 vor Stuhl 10). {{ui:Ohne Tag}} steht zuletzt. Ein Tag ohne Objekte auf dieser Ebene hat keine Überschrift.

- Die Überschrift eines ausgeblendeten Tags ist ausgegraut, ihre Objekte bleiben aufgelistet. Ihr Auge zeigt es wieder an.
- Klicken Sie auf eine Überschrift oder drücken Sie {{key:Enter}} darauf, um alle ihre Objekte auf dieser Ebene zu wählen. Die Pfeiltasten gehen durch Überschriften und Zeilen.
- Ziehen Sie ein Objekt auf eine Überschrift, und es erhält dieses Tag. Lassen Sie es auf {{ui:Ohne Tag}} fallen, und das Tag wird entfernt. Jedes Ablegen ist ein Schritt von {{ui:Rückgängig}}.
- Innerhalb einer Gruppe, die Sie geöffnet haben, wird diese Ebene genauso gruppiert. Gruppen unter einer Zeile bleiben, wie gebaut.

Die Auswahl wird nur in diesem Browser gespeichert, nicht in der Datei: Eine Datei öffnet sich auf einem anderen Computer mit {{ui:Wie gebaut}}. Sortieren ändert das Modell oder die Reihenfolge nicht, in der die Objekte erstellt wurden.

## Ein Tag löschen

Klicken Sie auf den Papierkorb daneben. Was das Tag hatte, wird {{ui:ohne Tag}} und wird angezeigt.

## Wissenswertes

- Tags, ihre Namen und welche ausgeblendet sind, werden in der ModelCraft-Datei gespeichert. Das Kopieren einer getaggten Gruppe in ein anderes Modell bringt ihr Tag mit.
- Das Aus- und Einblenden eines Tags und jede andere Änderung an Tags ist ein Schritt von {{ui:Rückgängig}}.
- Exporte enthalten alles, auch ausgeblendete Tags, wie sie es für ausgeblendete Dinge tun.
- Layer in DWG- und DXF-Lageplänen kommen noch nicht als Tags an: Die ganze Zeichnung kommt als eine Gruppe an.
