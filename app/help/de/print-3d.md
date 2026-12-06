---
title: Ein Modell für den 3D-Druck vorbereiten
summary: Prüfen, ob ein Modell geschlossen ist und richtig herum zeigt, Größe, Auflage und Überhänge sehen, Probleme beheben und es als STL oder 3MF für Ihren Slicer herunterladen.
keywords: 3D-Druck, Drucker, drucken, Slicer, stl, 3mf, wasserdicht, geschlossen, mannigfaltig, Volumenkörper, Löcher, falsch herum, Überhang, Stützen, Auflage, Druckbett, Millimeter, exportieren, beheben, reparieren, aushöhlen, Bettgröße, Einsteiger, Wandstärke, Druck-Werkzeuge
from: c03f59b2
---

Der Slicer eines 3D-Druckers braucht eine geschlossene Form: keine Löcher, jede Fläche zeigt nach außen, nichts geht durch sich selbst hindurch. {{ui:Exportieren}} › {{ui:Auf 3D-Druck prüfen (STL oder 3MF)…}} prüft genau das, bevor Sie die Datei herunterladen.

## Prüfen und herunterladen

1. Wählen Sie, was Sie drucken wollen: eine oder mehrere Gruppen oder Komponenten, oder einige Flächen. Ist nichts gewählt, wird alles Sichtbare gedruckt.
2. Klicken Sie in der Gruppe {{ui:Datei}} auf {{ui:Exportieren}}, dann auf {{ui:Auf 3D-Druck prüfen (STL oder 3MF)…}}.

   Der Dialog beginnt mit einer Zeile: „Bereit zum Drucken“, wie viele Dinge vor dem Drucken zu beheben sind oder wie viele Sie zuerst ansehen sollten. Jedes Problem hat drei Teile: was falsch ist, warum es wichtig ist und was zu tun ist. Dann folgen die Größe in Millimetern, das Volumen, die Anzahl der Dreiecke und Ihr Druckbett.

3. Wenn der Dialog Dinge zum Beheben auflistet, klicken Sie auf {{ui:Behebbares beheben}} (siehe unten). Die Prüfung läuft dann von selbst erneut.
4. Klicken Sie auf {{ui:Download 3MF}} oder {{ui:Download STL}}.

Gedruckt wird, was Sie sehen: ausgeblendete Flächen, ausgeblendete Gruppen und Komponenten sowie alles auf einem ausgeblendeten Tag werden weggelassen. Größen sind immer in Millimetern, der Einheit, die Slicer erwarten, unabhängig davon, welche Einheit das Modell zeigt.

:::tip
Nehmen Sie 3MF, wenn Ihr Slicer es liest: es behält die Farben und die Einheiten. STL hat beides nicht, und Slicer nehmen Millimeter an.
:::

## Was die Prüfung sucht

Diese Dinge verhindern einen Druck oder verderben ihn und lassen den Dialog „Nicht bereit zum Drucken“ sagen:

| Problem | Was es bedeutet | Was zu tun ist |
|---|---|---|
| Eine Fläche nur auf einer Seite | Ein Loch: eine Kante hat eine Fläche auf einer Seite und nichts auf der anderen | Zeichnen Sie die fehlende Fläche (oft schließt eine Linie quer über die Lücke sie), oder verwenden Sie {{ui:Beheben}} (unten) |
| Von drei oder mehr Flächen geteilt | Flächen treffen sich an einer Finne oder Wand innerhalb eines Volumenkörpers | Löschen Sie die innere Fläche |
| Flächen zeigen in entgegengesetzte Richtungen | Manche Flächen zeigen nach innen, manche nach außen | Wählen Sie die Flächen, die nach innen zeigen, und klicken Sie in {{ui:Objektinfo}} auf {{ui:Fläche umkehren}} |
| Innen nach außen | Ein ganzes geschlossenes Teil zeigt nach innen | Wählen Sie seine Flächen und kehren Sie sie um |
| Geht durch sich selbst hindurch | Ein Teil faltet sich durch sich selbst | {{ui:Bearbeiten}} › {{ui:Mehr}} › {{ui:Mit Modell schneiden}}, dann löschen Sie, was innen liegt. Siehe [Flächen schneiden](topic:intersect) |

Dies sind Warnungen: das Modell druckt, aber sehen Sie vorher nach.

- **Getrennte Teile überlappen** oder **treffen Fläche an Fläche**: Slicer verschmelzen sie meist zu einem. Für eine sauberere Datei verbinden Sie sie mit {{ui:Volumenkörper}} › {{ui:Vereinigung}}. Siehe [Werkzeuge für Volumenkörper](topic:solids).
- **Nichts liegt unten flach**: drehen Sie das Modell so, dass eine Fläche auf dem Bett ruht, sonst fügt der Slicer Stützen oder ein Floß hinzu.
- **Neigt sich mehr als 45° von der Senkrechten weg**: diese Flächen brauchen Stütze. Der Dialog sagt, wie viel der Oberfläche das betrifft.
- **Unter 1 mm breit**: wahrscheinlich in der falschen Einheit gezeichnet. Prüfen Sie die Einheit in der Statusleiste.

Ein hohles Teil (eine geschlossene Schale in einer anderen) ist in Ordnung: seine Flächen zeigen in den Hohlraum, und sein Volumen wird abgezogen.

## Die Probleme beheben

Unter **Wo die Probleme liegen** nennt der Dialog jede Gruppe oder Komponente, die etwas Falsches hat (lose Flächen, die nicht in einer Gruppe sind, werden als „Flächen nicht in einer Gruppe“ aufgelistet), mit dem, was dort falsch ist. Eine Komponente, die mehrfach platziert ist, wird einmal aufgelistet: sie zu beheben behebt jede Kopie.

- {{ui:Anzeigen}} öffnet diese Gruppe und wählt die falschen Kanten und Flächen, sodass sie hervorgehoben erscheinen.
- {{ui:Behebbares beheben}} behebt alle auf einmal: es schließt Löcher, deren Kanten flach liegen, entfernt Flächen im Inneren der Form und lose Kanten und dreht Flächen richtig herum nach außen. Es ist ein Schritt: {{key:Mod+Z}} macht es rückgängig. Die Prüfung läuft dann erneut und zeigt, was übrig ist.

Was es nicht beheben kann (ein Loch, dessen Kanten nicht flach liegen, ein Teil, das durch sich selbst hindurchgeht), bleibt in der Liste mit dem, was Sie von Hand tun sollten. {{ui:Reparieren}} unter **Druck-Werkzeuge** geht weiter: es schließt Löcher, die nicht flach sind, entfernt lose Teile und doppelte Flächen und listet jede Korrektur auf. Siehe [Stützen, Wandstärke, Aushöhlen und Reparatur](topic:print-tools#repair). Sie können auch jede Gruppe einzeln beheben: wählen Sie sie und verwenden Sie {{ui:Probleme anzeigen}} und {{ui:Beheben}} in {{ui:Objektinfo}}. Siehe [Werkzeuge für Volumenkörper](topic:solids).

## Ein hohles Teil

{{ui:Aushöhlen}} unter **Druck-Werkzeuge** höhlt ein Teil auf die Wandstärke aus, die Sie angeben, mit Ablauflöchern, wo Sie klicken. Siehe [Aushöhlen](topic:print-tools#hollow).

Sie können die Höhlung auch selbst zeichnen: eine geschlossene Gruppe im Teil, die es nicht berührt, mit allen Flächen umgekehrt, sodass sie in den Hohlraum zeigen. Die Prüfung zählt sie als Hohlraum und zieht ihr Volumen ab; sie wird nicht als etwas zu Behebendes gelistet.

## Die Druckerauflage

Wählen Sie die Auflagengröße Ihres Druckers in {{ui:Einstellungen}} › {{ui:ModelCraft}} › {{ui:3D-Druckerbett}}. Die Prüfung warnt dann, wenn das Modell größer als die Auflage ist, egal in welche Richtung es auf ihr gedreht wird. Siehe [Einstellungen](topic:settings#3d-printer-bed).

## Druck-Werkzeuge

Unter den Ergebnissen des Dialogs öffnet **Druck-Werkzeuge** {{ui:Stützen-Vorschau}} (wo Stützen hingehen und ungefähr wie viel), {{ui:Wandstärke}} (zu dünne Wände zum Drucken), {{ui:Aushöhlen}} und {{ui:Reparieren}}. Siehe [Stützen, Wandstärke, Aushöhlen und Reparatur](topic:print-tools). {{ui:Für den Druck teilen}} schneidet ein Modell, das zu groß für das Bett ist, in Stücke mit Verbindern und nummerierten Verbindungen: siehe [Ein großes Modell für den Druck teilen](topic:print-split). {{ui:Bild zum Drucken…}} macht ein Foto zu einer dünnen Platte für einen Drucker: siehe [Bild zum Drucken](topic:picture-to-print). {{ui:Vase und Topf…}} macht eine druckbare Vase oder einen Blumentopf mit Untersetzer und Deckel: siehe [Vase und Topf](topic:vase-and-pot).

## Nicht geprüft

Die Prüfung schneidet nichts in Schichten: feine Details, die Ihre Düse nicht zeichnen kann, und die echten Stützen sind Sache Ihres Slicers. Siehe [Noch nicht umgesetzt](topic:not-built-yet#3d-printing).
