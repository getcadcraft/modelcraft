---
title: Gruppen und Komponenten
summary: Verhindern, dass Objekte aneinander haften, eine Kopie bearbeiten, um alle zu ändern, und die Bereiche Gliederung und Komponenten nutzen.
keywords: Gruppe, Komponente, Gruppe erstellen, Komponente erstellen, zerlegen, eindeutig machen, Gliederung, Instanzen, Kopien, Block, verschachtelt, Gruppe bearbeiten, platzieren
from: 72a6b6ce
---

Lose Geometrie in ModelCraft haftet aneinander: Linien, die sich berühren, teilen sich gegenseitig, und Flächen, die eine Kante teilen, bewegen sich zusammen. Das macht das Zeichnen auf Flächen möglich, bedeutet aber auch, dass ein Kasten, der an einen anderen gezeichnet wird, mit ihm verschmilzt. **Gruppen** und **Komponenten** halten Dinge getrennt.

- Eine **Gruppe** umschließt Geometrie, sodass sie als ein Objekt wirkt. Nichts außerhalb kann daran haften.
- Eine **Komponente** ist eine Gruppe, die viele Male platziert werden kann. Jede Kopie teilt denselben Inhalt: Bearbeiten Sie eine, ändern sich alle. Verwenden Sie Komponenten für alles, was sich wiederholt: Fenster, Stützen, Schreibtische, Bäume.

## Eine Gruppe oder Komponente erstellen

1. Wählen Sie die Geometrie. Ein Dreifachklick auf eine Fläche wählt das ganze verbundene Objekt; ein Fensterziehen wählt alles im Rahmen.
2. Drücken Sie {{key:Shift+G}} für eine Gruppe oder {{key:G}} für eine Komponente. Sie können auch in der Werkzeugleiste in der Gruppe {{ui:Organisieren}} auf {{ui:Gruppe}} oder {{ui:Komponente}} klicken oder in {{ui:Objektinfo}} auf {{ui:Gruppe erstellen (Shift+G)}} oder {{ui:Komponente erstellen (G)}}.

   Die Statusleiste sagt „Als Group#1 gruppiert.“ oder „Komponente Component#1 erstellt.“, das neue Objekt ist gewählt, und es erscheint in der {{ui:Gliederung}}.

3. Zum Benennen tippen Sie einen Namen in das Feld {{ui:Name}} von {{ui:Objektinfo}} und drücken {{key:Enter}} oder klicken daneben.

Wählen Sie eine Fläche, werden ihre Kanten mitgewählt. Ist nichts gewählt, sagt die Statusleiste: „Wählen Sie zuerst Geometrie (Rahmen ziehen oder dreifach klicken, um alles Verbundene zu wählen).“

Sie können auch Gruppen gruppieren: wählen Sie mehrere Gruppen und drücken Sie {{key:Shift+G}}. Die {{ui:Gliederung}} zeigt die Verschachtelung.

:::note
Die Tastenbuchstaben entsprechen den Standardeinstellungen von SketchUp: {{key:G}} erstellt eine Komponente, {{key:Shift+G}} eine Gruppe.
:::

## In einer Gruppe oder Komponente bearbeiten

1. Doppelklicken Sie darauf (in der Ansicht oder in der {{ui:Gliederung}}) oder wählen Sie sie und klicken Sie in {{ui:Objektinfo}} auf {{ui:Bearbeiten}}.

   Der Rest des Modells verblasst, die Achsen wechseln zu den eigenen Achsen der Gruppe, und die {{ui:Gliederung}} zeigt „Bearbeitung: Modell › Group#1“. Die Statusleiste sagt „Bearbeitung von Group#1. Esc oder Doppelklick außerhalb schließt sie.“

2. Zeichnen, Drücken/Ziehen, Verschieben und Löschen wie gewohnt. Alles, was Sie tun, bleibt in der Gruppe.
3. Schließen: drücken Sie {{key:Esc}} (zweimal, wenn etwas gewählt ist), doppelklicken Sie auf leeren Raum oder klicken Sie in der {{ui:Gliederung}} auf {{ui:Gruppe schließen}}.

Solange eine Komponente geöffnet ist, ändert sich jede Kopie davon, während Sie arbeiten.

## Weitere Kopien einer Komponente platzieren

- Kopieren Sie sie mit {{ui:Verschieben}} und {{key:Ctrl}} (siehe [Verschieben und kopieren](topic:move-copy)). Jede Kopie ist eine weitere Platzierung derselben Komponente.
- Oder klicken Sie neben ihr im Bereich {{ui:Komponenten}} auf {{ui:Platzieren}} und klicken Sie dann, wo sie hin soll. Ihr Ursprung, die unterste Ecke des Kastens um das Gewählte beim Erstellen, landet dort, wo Sie klicken. Das Werkzeug kehrt danach zu {{ui:Wählen}} zurück.

{{ui:Komponenten}} zeigt, wie viele Kopien platziert sind („4×“), und die {{ui:Gliederung}} zeigt die Anzahl nach dem Namen.

## Jede Kopie finden

Um zu sehen, wie oft eine Komponente platziert ist, und alle Kopien zu wählen, öffnen Sie **Modellinfo**, dann **Größe**, wählen Sie den Kasten der Komponente und drücken Sie **Wo verwendet**. Die Kopien werden im Modell gewählt, und die Statuszeile nennt die Anzahl.

## In der Gliederung umordnen

Ziehen Sie eine Zeile in der {{ui:Gliederung}}, um zu ändern, wohin sie gehört. In der Ansicht bewegt sich nichts: eine Gruppe behält ihren Platz im Modell.

- **In eine Gruppe:** legen Sie sie auf die Mitte der Zeile einer Gruppe (die Zeile bekommt einen gestrichelten Rahmen). Sie kommt hinein, als Letzte.
- **In einer anderen Reihenfolge:** legen Sie sie auf die obere oder untere Kante einer Zeile (eine Linie zeigt es). Sie kommt direkt davor oder danach, innerhalb derselben Gruppe wie diese Zeile. So kommt sie auch an einer gewählten Stelle in eine Gruppe.
- **Nach oben auf die oberste Ebene:** legen Sie sie auf die Überschrift der {{ui:Gliederung}}. Sie kommt als Letzte.

Jedes Ablegen ist ein Schritt: {{key:Mod+Z}} stellt es wieder her. {{key:Esc}} während eines Ziehens legt nichts ab. Eine Gruppe kann nicht in sich selbst oder in eine Gruppe, die sie enthält. Ziehen ist aus, solange {{ui:Nach Namen suchen}} Text enthält.

Die Sortierauswahl über der Liste kann eine Ebene nach Tag gruppieren, mit einer Überschrift je Tag; siehe [Tags](topic:tags).

:::touch
Halten Sie einen Finger einen Moment auf eine Zeile und ziehen Sie sie dann. Ein schnelles Wischen scrollt die Liste.
:::

## Eine Kopie anders machen

Wählen Sie die Kopie und klicken Sie in {{ui:Objektinfo}} auf {{ui:Eindeutig machen}} (angezeigt, wenn die Komponente mehr als einmal platziert ist). Diese Kopie erhält ihre eigene Definition, benannt wie das Original mit einer neuen Nummer. Bearbeiten Sie sie, ohne die anderen zu berühren.

## Eine Gruppe in eine Komponente umwandeln

Wählen Sie die Gruppe und klicken Sie in {{ui:Objektinfo}} auf {{ui:Komponente erstellen}}. Sie bekommt einen neuen Namen, etwa Component#2, auch wenn Sie die Gruppe benannt hatten; geben Sie den Namen im Feld {{ui:Name}} erneut ein.

## Zerlegen

Wählen Sie eine Gruppe oder Komponente und klicken Sie auf {{ui:Zerlegen}} (in der Werkzeugleiste oder in {{ui:Objektinfo}}). Ihr Inhalt wird zu loser Geometrie an derselben Stelle und haftet an dem, was sie berührt. Gruppen darin bleiben Gruppen.

## Volumenkörper und Volumen

Wenn Sie eine Gruppe oder Komponente wählen, zeigt {{ui:Objektinfo}} **Volumenkörper: Ja**, wenn ihre Flächen ohne Lücken schließen (jede Kante wird von genau zwei Flächen geteilt) und keine Gruppen darin verschachtelt sind. Dann zeigt es auch das **Volumen**. Ein Kasten, eine Wand mit einem durchgeschnittenen Fenster und ein gezogener Zylinder sind Volumenkörper; ein Kasten, dessen Deckel gelöscht ist, nicht.

## Wenn die letzte Kopie geht

Das Löschen der letzten Kopie einer Komponente entfernt sie auch aus dem Bereich {{ui:Komponenten}}. {{key:Mod+Z}} bringt sie zurück.

## Wissenswertes

- Kopien einer **Gruppe**, die mit {{ui:Verschieben}} gemacht wurden, teilen in diesem Build ihren Inhalt, wie Komponentenkopien: Bearbeiten einer ändert die anderen. Um eine unabhängig zu machen, klicken Sie auf {{ui:Komponente erstellen}} und dann auf {{ui:Eindeutig machen}}. Siehe [Fehlerbehebung](topic:troubleshooting#editing-one-group-changed-another).
- Komponenten schneiden keine Öffnungen in Wände und haften nicht an Flächen, und es gibt keine Bibliothek mit fertigen Komponenten. Sie erstellen Ihre eigenen oder importieren sie.
- Importierte Dateien kommen als Gruppe an. Collada-Dateien behalten ihre eigenen Gruppen und Komponenten darin.
