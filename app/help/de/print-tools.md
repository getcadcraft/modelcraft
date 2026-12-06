---
title: Stützen, Wandstärke, Aushöhlen und Reparatur
summary: Sehen, wo ein Druck Stützen braucht und ungefähr wie viele, Wände finden, die zu dünn zum Drucken sind, ein Teil auf eine Wandstärke aushöhlen mit Ablauflöchern und ein Netz mit jeder aufgelisteten Korrektur reparieren.
keywords: 3D-Druck, Stützrippe, Abbrech-Stütze, geneigter Druck, Druck auf der Kante, Stützen, Stützen-Vorschau, Überhang, Baumstützen, Säulenstützen, Wandstärke, dünne Wände, zu dünn, Düse, aushöhlen, Höhlung, Schale, Ablaufloch, Harz, reparieren, Netz reparieren, nicht mannigfaltig, umgedrehte Flächen, kleine Schalen, Selbstschnitt, Überlappung, verbinden
from: f9845e00
---

Vier Werkzeuge, um ein Modell für einen 3D-Drucker vorzubereiten. Öffnen Sie {{ui:Exportieren}} › {{ui:Auf 3D-Druck prüfen (STL oder 3MF)…}}; die Zeile **Druck-Werkzeuge** im Dialog hat {{ui:Stützen-Vorschau}}, {{ui:Wandstärke}}, {{ui:Aushöhlen}} und {{ui:Reparieren}}. Jedes öffnet sich als Karte über der Ansicht; {{ui:Schließen}} (das Kreuz) nimmt sie und ihre Markierungen weg. Eine Karte wird gleichzeitig angezeigt.

Jedes Werkzeug arbeitet auf dem, was gedruckt wird: der Auswahl, oder alles Sichtbare, wenn nichts gewählt ist. {{ui:Aushöhlen}} und {{ui:Reparieren}} brauchen eine gewählte Gruppe, Komponente oder ein gewähltes Netz, weil sie es verändern.

## Stützen-Vorschau

Die Flächen, die sich mehr als der **Überhangwinkel** von der Senkrechten wegneigen, werden rot schattiert, und einfache Stützen werden von ihnen (orange) hinunter zum Bett gezeichnet oder zu dem Teil des Modells darunter.

- **Überhangwinkel**: 45° ist das, was die meisten Drucker ohne Stütze schaffen. Erhöhen Sie ihn für einen Drucker, der gut Brücken baut.
- **Säulen**: eine gerade Säule alle 3 mm unter jedem Überhang. Die Schätzung zählt sie als ein Stützmuster von 15 %.
- **Baum**: nahe Punkte verbinden sich zu einem Stamm unter ihrer Mitte; kein Ast neigt sich mehr als 45°. Bäume brauchen meist weniger Material und berühren das Bett an weniger Stellen.

Die Karte sagt, wie viel Oberfläche Stütze braucht, wie viele Stützpunkte es gibt und ungefähr wie viel Material sie brauchen. Stützen, die auf dem Modell stehen (nicht auf dem Bett), werden gezählt: sie hinterlassen Spuren dort. Ist in {{ui:Einstellungen}} ein Druckbett gewählt, wird das Bett unter dem Modell gezeichnet.

:::note
Dies ist eine Vorschau, kein Slicer: Ihr Slicer entscheidet über die echten Stützen. Bei einem sehr großen Überhang werden die Stützpunkte weiter verteilt, damit die Vorschau schnell bleibt; die Karte sagt es.
:::

## Stützrippe

Ein Teil, das sich neigt, etwa ein flaches Schild, das auf seiner langen Kante stehend gedruckt und nach hinten gekippt wird um 30°, kann ohne die Stützen des Slicers gedruckt werden, wenn eine dünne Wand darunter steht. Die **Stützrippe** ist diese Wand: sie steht auf dem Bett, hält einen kleinen **Spalt** unter dem Teil und berührt das Teil nur an einer Reihe kleiner Zähne, sodass sie sich nach dem Druck abbrechen lässt.

Wählen Sie einen Volumenkörper und wählen Sie {{ui:Volumenkörper}} › {{ui:Stützrippe…}} (oder suchen Sie nach Stütze, Rippe, Abbrech, geneigt oder Neigung). Die Zeile im Fenster gibt die Länge der Rippe, ihre größte Höhe, ihr Volumen und die Anzahl der Zähne an und wird bei jeder Änderung neu berechnet.

- **Richtung**: entlang der längsten Seite des Teils von oben gesehen, oder entlang X oder Y. Bei einem geneigten Schild wählen Sie die Richtung quer zur Neigung: die Oberseite der Wand neigt sich dann mit der Fläche.
- **Versatz**: verschiebt die Rippe seitlich von der Mitte. **Rippen** und **Abstand** erstellen mehrere, gleichmäßig um den Versatz verteilt.
- **Dicke** und **Fuß**: die Wand ist dünn, damit sie bricht; der Fuß ist ein breiterer, niedriger Streifen auf dem Bett, damit die Wand während des Drucks steht.
- **Spalt** und **Zähne**: die Wand hält einen Spalt unter dem Teil; ein Zahn alle so viele Millimeter überbrückt diesen Spalt und reicht 0.05 mm in das Teil hinein. Haftet die Rippe zu fest, vergrößern Sie den Spalt oder setzen Sie die Zähne weiter oder enger. Löst sie sich zu leicht, machen Sie den Spalt kleiner oder fügen Sie Zähne hinzu.
- **Auf der Bodenebene stehen**: aus, das Bett ist der tiefste Punkt des Volumenkörpers; an, die Rippen reichen bis zur Bodenebene hinunter.

Die Rippe wird abgelehnt, wenn das Teil entlang der Linie schon auf dem Bett steht, wenn mehr als ein Ding gewählt ist oder wenn die Auswahl kein geschlossener Volumenkörper ist.

:::note
Die Werte sind Ausgangswerte: stimmen Sie sie auf Ihrem Drucker ab. Die Rippe ist ein eigener Volumenkörper in einer neuen Gruppe neben dem Teil; drucken Sie sie mit dem Teil. Sie folgt dem Teil nicht, wenn Sie das Teil später verschieben oder drehen: machen Sie sie neu. Das Teil selbst wird nicht verändert.
:::

## Wandstärke

Jede Fläche wird gerade durch den Volumenkörper zur anderen Seite gemessen. Wände unter der **dünnsten zulässigen Wand** sind rot, und Wände unter dem Eineinhalbfachen davon sind orange: sie drucken, können aber schwach werden.

Die dünnen Stellen sind aufgelistet, die dünnsten zuerst, mit wie dünn und wie groß jede ist. {{ui:Anzeigen}} dreht die Kamera dorthin.

Ein Drucker kann eine Wand nicht dünner als etwa zwei Breiten seiner Düse machen: 0.8 mm bei der gängigen 0.4-mm-Düse (der Start). Harzdrucker schaffen weniger; prüfen Sie den Leitfaden Ihres Druckers.

Bei einem sehr großen Modell werfen nur manche Flächen einen Strahl, und die anderen übernehmen die Dicke ihrer Nachbarn; die Karte sagt, wie viele gemessen wurden.

## Aushöhlen

Aushöhlen behält die Außenseite, wie sie ist, und entfernt das Innere, sodass Wände so dick bleiben, wie Sie es verlangen. Harzdrucke verbrauchen weniger Harz und ziehen weniger an der Bauplatte; Filamentdrucke verbrauchen weniger Kunststoff, als Füllung es täte.

1. Wählen Sie die Gruppe, Komponente oder das Netz, dann öffnen Sie {{ui:Aushöhlen}}.
2. Stellen Sie die **Wand** (2 mm zum Start) und wie breit die **Ablauflöcher** sind ein.
3. Für einen Harzdruck klicken Sie auf {{ui:Ablaufloch platzieren}}, dann auf die Außenseite des Modells, wo es hin soll: tief unten, nahe der Bauplatte, damit das flüssige Harz abläuft. Platzieren Sie so viele, wie Sie brauchen; jedes erscheint als blauer Kreis und wird mit {{ui:Entfernen}} aufgelistet.
4. {{ui:Vorschau}} sagt, wie viel das Aushöhlen wegnimmt.
5. {{ui:Aushöhlen}} macht die Änderung: ein Schritt, den {{key:Mod+Z}} rückgängig macht.

Das Ergebnis ist ein geschlossener Volumenkörper, den die Prüfung für den 3D-Druck annimmt: ModelCraft prüft es zuerst und ändert nichts, wenn es nicht bestehen würde. Wo das Modell dünner als zwei Wände ist, bleibt es massiv. Das Ergebnis ist eine Gruppe, deren flache Seiten einzelne Flächen sind, sodass Sie es weiter mit {{ui:Drücken/Ziehen}} modellieren können; ein gekrümmtes Teil, das auf dem feinen Raster ausgehöhlt wird, hat meist zu viele Flächen dafür und wird stattdessen ein Netz, und die Statuszeile sagt, welches.

:::tip
Für die meisten Formen ist das Innere die Außenseite, um genau die Wandstärke nach innen verschoben. Wo Ecken oder dünne Teile das unmöglich machen, folgt ModelCraft stattdessen der Außenseite im Abstand der Wand auf einem feinen Raster; die Karte sagt dann, wie genau (auf einen Bruchteil eines Millimeters).
:::

## Reparatur

{{ui:Reparieren}} betrachtet das gewählte Teil so, wie der Slicer eines Druckers es tut, behebt, was sich sicher beheben lässt, und listet jede Korrektur auf:

| Es behebt | Was das bedeutet |
|---|---|
| Dreiecke ohne Fläche | werden weggelassen |
| Ein doppelt gezeichnetes Dreieck | eine Kopie bleibt; eine Fläche, die Rücken an Rücken mit sich selbst liegt (ohne Dicke), wird entfernt |
| Lose Teile unter 0.5 mm | werden entfernt |
| Dreiecke, die in die falsche Richtung zeigen | werden gedreht, um zu ihren Nachbarn zu passen |
| Löcher, flach oder nicht | werden mit einem Fächer neuer Dreiecke aus der Mitte jedes Lochs geschlossen |
| Ein Teil, das innen nach außen liegt | wird nach außen gedreht (ein Hohlraum in einem anderen Teil bleibt, wie er ist: er soll nach innen zeigen) |

{{ui:Die sicheren beheben}} macht alle in einem Schritt, den {{key:Mod+Z}} rückgängig macht, und die Statuszeile listet jede Korrektur auf. Das reparierte Teil wird eine Gruppe, deren flache Seiten einzelne Flächen sind. Schließt es immer noch nicht (etwas unter **Für Sie übrig** bleibt), oder hätte es zu viele Flächen für eine Gruppe, wird es stattdessen ein Netz: seine Flächen bleiben Dreiecke, und flache Seiten sehen weiterhin flach aus. Die Statuszeile sagt, welches. {{ui:Überlappende Teile verbinden}} arbeitet genauso.

Was nicht sicher behoben werden kann, steht unter **Für Sie übrig** und ist in der Ansicht mit {{ui:Anzeigen}} lila markiert:

- **Kanten, an denen drei oder mehr Flächen zusammentreffen**: entscheiden Sie, welche Fläche dazugehört, und löschen Sie die anderen.
- **Ein Teil, das durch sich selbst hindurchgeht**: verschieben oder zeichnen Sie dieses Teil neu. Siehe [Flächen schneiden](topic:intersect).
- **Löcher, die zu groß oder zu verschlungen sind, um sie zu schließen**: zeichnen Sie Flächen darüber.
- **Getrennte Teile, die sich überlappen**: Slicer verschmelzen sie ohnehin. {{ui:Überlappende Teile verbinden}} macht sie zu einem geschlossenen Körper (es baut die Flächen dort neu auf, wo sie sich treffen, deshalb ist es eine eigene Schaltfläche und wird nie für Sie erledigt).

Für Gruppen, die mit Drücken/Ziehen entstanden sind, können Sie auch einzeln in {{ui:Objektinfo}} › {{ui:Probleme anzeigen}} / {{ui:Beheben}} korrigieren, was die Flächen behält, die Sie gezeichnet haben. Siehe [Werkzeuge für Volumenkörper](topic:solids).

Verwandt: [Ein Modell für den 3D-Druck vorbereiten](topic:print-3d) · [Vase und Topf](topic:vase-and-pot) · [Gitterbehälter und Grundplatte](topic:grid-bin-and-baseplate) · [Der Einsteiger-Stil](topic:beginner) · [Noch nicht umgesetzt](topic:not-built-yet#3d-printing)
