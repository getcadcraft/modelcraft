---
title: Freiformflächen (NURBS)
summary: Glatte Kurven und Flächen für Produktschalen, Karosserien und Bootsrümpfe – Loft, Sweep, Kurvennetze, Vier-Kanten-Patches, Übergänge, Beschnitte – mit G0-, G1- und G2-Stetigkeit, auf den exakten Flächen gemessen, Volumenkörper mit Vereinigung, Subtraktion und Schnittmenge, Zebra- und Krümmungsansichten, auf einen Scan angepasste Flächen mit gemessenem Fehler sowie STEP- oder IGES-Dateien.
keywords: Zwischenkurve, Kurven zwischen zwei Kurven, nurbs, Scan, Reverse Engineering, anpassen, Netz zu Fläche, Punktwolke, stl, beschneiden, beschnitten, Loch, schneiden, Volumenkörper, boolesch, Vereinigung, Subtraktion, Schnittmenge, Differenz, vernähen, geschlossen, Freiform, Freiformfläche, Fläche, Flächen, B-Spline, bspline, Kurve, Spline, Loft, Sweep, Schiene, Netz, Coons, Patch, Übergang, Anschluss, Stetigkeit, G0, G1, G2, Tangente, Krümmung, Zebra, Kontrollpunkte, Knoten, Grad, step, iges, Klasse A, Isokurve, isoparametrische Kurve, Kurve auf Fläche, Kurve extrahieren, u, v
from: 035f16db
---

Das Bedienfeld {{ui:Flächen}} erstellt glatte Kurven und Flächen, wie sie für Produktschalen, Karosserien und Bootsrümpfe verwendet werden: NURBS, dieselbe Mathematik, die andere Flächenmodellierer verwenden. Alles wird auf den exakten Flächen gemessen, nie auf den Dreiecken, die Sie sehen. Größen im Bedienfeld sind in **Millimetern**, welche Einheit das Modell auch zeigt.

Öffnen Sie es aus dem rechten Bereich: {{ui:Flächen}} › {{ui:Das Flächenbedienfeld öffnen}}. Ein Modell, das schon Flächen hat, öffnet es von selbst.

## Wie ein Befehl funktioniert

1. Drücken Sie einen Befehl (zum Beispiel **Loft**). Das Bedienfeld sagt, was es noch braucht: Punkte, Kurven, eine Flächenkante oder ein Kurvenende.
2. Wählen Sie sie: klicken Sie in der 3D-Ansicht darauf oder drücken Sie **Wählen** (oder die Schaltflächen für Kante und Ende) neben jeder in der Liste. Für eine Kante klicken Sie nahe dieser Kante der Fläche.
3. Prüfen Sie die Optionen (Grad, Toleranz, Stetigkeit …) und drücken Sie **Erstellen**.

Kurven aus Punkten nehmen die Punkte, die Sie je Zeile eintippen (`x, y, z` in mm), oder **Punkte in der Ansicht wählen**: jeder Klick nutzt dasselbe Einrasten wie die Zeichenwerkzeuge; drücken Sie <kbd>Enter</kbd> oder doppelklicken Sie zum Beenden, <kbd>Esc</kbd> zum Anhalten.

## Kurven

- **Kurve durch Punkte** verläuft durch jeden Punkt. **Kurve aus Kontrollpunkten** folgt stattdessen einem Käfig aus Punkten.
- **Knoten einfügen**, **Grad erhöhen** und **Grad senken** ändern, wie eine Kurve beschrieben wird, ohne sie zu bewegen (Senken lehnt ab, wenn sich die Kurve mehr als die Toleranz bewegen würde). **Kurve neu aufbauen** gibt ihr eine neue Anzahl Kontrollpunkte und sagt, wie weit sie sich bewegt hat.
- **Kurve angleichen** lässt das Ende der einen Kurve die andere mit G0 (berührend), G1 (gleiche Richtung) oder G2 (auch gleiche Krümmung) treffen. **Übergangskurve** fügt eine neue Kurve zwischen zwei Enden hinzu.
- **Kurven verbinden** und **Kurve teilen**.
- **Zwischenkurven** (0.12) erstellt eine Anzahl Kurven zwischen zwei gewählten Kurven: geben Sie **wie viele** ein (1 bis 500) und wie Punkte zugeordnet werden. **Parameter** (der Standard) macht beide Kurven kompatibel, ohne ihre Form zu ändern, und mischt sie exakt, sodass zwei Kreise Kreise in den Größen dazwischen ergeben. **Bogenlänge** paart die Punkte beim gleichen Anteil der Länge jeder Kurve und passt das Ergebnis in die Toleranz. **Neu anpassen** passt jede neue Kurve mit weniger Kontrollpunkten innerhalb der Toleranz erneut an. Laufen die beiden Kurven entgegengesetzt, wird die zweite umgedreht, damit es keine Verdrehung gibt. Die neuen Kurven werden als Kurven hinzugefügt, und beide gewählten Kurven bleiben; die Ergebniszeile sagt, wie viele entstanden sind und wie groß der größte Anpassungsfehler war.

## Flächen

- **Loft** durch zwei oder mehr Kurven, **Regelfläche** zwischen zwei, **Kurve extrudieren**, **Kurve rotieren**.
- **Sweep entlang einer Schiene** führt ein Profil entlang eines Pfades, ohne es zu verdrehen; **Sweep entlang zweier Schienen** hält die Enden des Profils auf beiden Schienen. Sweeps sind angepasst: die Statuszeile sagt, wie nah sie am echten Sweep blieben.
- **Fläche aus einem Kurvennetz** verläuft durch ein Gitter von Kurven (die ersten Wahlen sind die Profile, der Rest die Führungen). **Fläche aus vier Kanten** füllt vier Kurven, die sich an ihren Ecken treffen.
- **Fläche angleichen** lässt eine Flächenkante einen Nachbarn mit G0, G1 oder G2 treffen; **Übergangsfläche** fügt eine Fläche zwischen zwei Kanten hinzu.
- **Flächen-Versatz**, **Fläche verlängern** (die Fläche setzt sich so fort, wie sie verlief), **Fläche neu aufbauen** sowie Knoten und Grad für Flächen.

## Die Qualität prüfen

Die Tabelle **Gemeinsame Kanten** listet jede Kante auf, die zwei Flächen gemeinsam haben, mit dem Spalt (mm), dem Winkel zwischen ihnen (°) und dem Sprung der Krümmung (1/mm), und ob das G0, G1 oder G2 ergibt. Eine Kante, die schlechter ist als verlangt, steht auch unter **Probleme** (die ⚠-Schaltfläche in der App-Leiste) mit einer Korrektur **Angleichen**.

**Anzeigen als** › **Zebrastreifen** und **Krümmung (Gauß)** kommen von der exakten Fläche: Streifen, die über eine Kante ununterbrochen weiterlaufen, bedeuten G1; Streifen, die auch ihre Breite behalten, bedeuten G2. Die Krümmung ist blau, wo die Fläche ein Sattel ist, rot, wo sie eine Kuppe ist, und weiß, wo sie flach ist. **Kontrollpunkte** zeichnet die Kontrollnetze.

G0 bis G2 werden an 33 Punkten je Kante gemessen. **G3 und „Klasse A“-Qualität werden nicht gemessen** und nicht beansprucht.

### Krümmungskamm und Isokurven

Zwei Kontrollkästchen stehen neben **Anzeigen als**.

- **Krümmungskamm** zeichnet einen Kamm auf jede Kurve und auf die vier Kanten jeder Fläche: an 65 Punkten entlang der Kurve ein Zahn, der von der Mitte der Biegung weg zeigt, so lang wie die Krümmung dort. Eine Skala gilt für jeden Kamm, gewählt so, dass der längste Zahn ein Zehntel der längsten Kurve ist, damit Sie Kurven untereinander vergleichen können; eine Linie verbindet die Zahnspitzen. Unter dem Kontrollkästchen gibt das Bedienfeld die größte Krümmung (1/mm) und den Radius aus, den sie bedeutet (mm). Eine gerade Kurve hat keine Zähne. Die Zahlen kommen von der exakten Kurve, nicht von den gezeichneten Linien.
- **Isokurven** zeichnet 4, 8, 16 oder 32 Linien in jeder Richtung auf jeder gezeigten Fläche (Linien konstanter u und konstanter v, gleichmäßig in den eigenen Parametern der Fläche verteilt). Sie zeigen, wie die Fläche aufgebaut ist und wo sie dicht oder gestreckt ist.

Beide ändern nur, wie Sie es sehen; sie werden nicht in der Datei gespeichert. Ausgeblendete Elemente zeigen keines von beiden.

### Normale umkehren

**Normale umkehren** (in der Gruppe Flächen) dreht eine Fläche um: dieselbe Form, aber die Seite, die Ihnen zugewandt war, ist nun die Rückseite. Wählen Sie die Fläche und drücken Sie Ausführen. Ein Beschnitt folgt der Fläche. Eine Fläche eines Volumenkörpers wird nicht umgedreht (die Flächen eines Volumenkörpers zeigen immer nach außen), und das Bedienfeld sagt es. Rückgängig gibt die erste Seite zurück.

### Eine Isokurve herausziehen

**Isokurve** (in der Gruppe Flächen) behält die Kurve einer Fläche an einer Stelle, die Sie eintippen, als eigene Kurve. Verwenden Sie sie als Schiene oder Schnitt für einen anderen Befehl oder um entlang der Fläche zu messen. Wählen Sie die Fläche, wählen Sie die Optionen und drücken Sie Ausführen.

- **Richtung**: **Entlang u** ergibt eine Kurve, die in u-Richtung läuft, **Entlang v** eine in v-Richtung, **Beides** erstellt die zwei Scharen.
- **Wo (0 bis 1)**: der Anteil des eigenen Bereichs der Fläche in der anderen Richtung (0.5 ist auf halbem Weg). Er wird verwendet, wenn **Wie viele** 1 ist; außerhalb von 0 bis 1 wird es in Worten abgelehnt und nichts entsteht.
- **Wie viele** (1 bis 64): bei mehr als einer werden die Kurven gleichmäßig verteilt. **Die Kanten einschließen** setzt die erste und letzte auf die beiden Kanten; ausgeschaltet lässt es die Kanten weg.

Die Kurven sind exakt (es werden keine Punkte angepasst), und jede ist eine freie Kurve in der Liste: jeder Kurvenbefehl nimmt sie an. Die Kurve folgt der Fläche nicht, wenn sich die Fläche später ändert. Auf einer beschnittenen Fläche läuft die Kurve über die ganze Fläche unter dem Beschnitt, und das Bedienfeld sagt es. Eine Fläche eines Volumenkörpers ist erlaubt; der Volumenkörper ändert sich nicht. Rückgängig entfernt alle Kurven eines Laufs.

## Eine Fläche beschneiden

Die Gruppe **Beschneiden** schneidet eine Fläche, ohne ihre Form zu ändern: die Fläche behält alle ihre Kontrollpunkte, und nur der Teil innerhalb des Umrisses wird angezeigt, gezählt und geschrieben. **Auf ein Rechteck beschneiden** und **Mit einem Kreis beschneiden** arbeiten auf einem Anteil (0 bis 1) der Fläche in jeder Richtung, brauchen also kein Wählen in der Ansicht; **Durch eine Kurve beschneiden** nimmt eine geschlossene Kurve, die auf der Fläche liegt (sie wird in die Fläche projiziert und in Worten abgelehnt, wenn sie offen ist oder mehr als die Toleranz entfernt liegt). Setzen Sie **Ein Loch ausschneiden** an, um das Innere des Umrisses zu entfernen; lassen Sie es aus, um nur das Innere zu behalten. Eine Fläche kann einen behaltenen Umriss und beliebig viele Löcher haben; ein Umriss, der einen anderen kreuzt, wird abgelehnt. **Beschnitt entfernen** zeigt die ganze Fläche wieder. Die geschnittenen Kanten folgen exakt dem Umriss; der Rückgängig-Schritt des Bedienfelds nimmt einen Beschnitt zurück wie jeden anderen Schritt.

STEP speichert den Beschnitt als Flächengrenzen und IGES als beschnittene Fläche (Entität 144); beide lesen ihn zurück.

## Volumenkörper und Booleschen Operationen

Die Gruppe **Volumenkörper** macht aus Flächen geschlossene Körper und kombiniert sie. Ein Volumenkörper ist hier eine Menge von Flächen des Bedienfelds, die zusammen ein Volumen schließen; ihre Flächen bleiben exakte NURBS-Flächen mit ihren Beschnitten.

- **Kasten-Volumenkörper**, **Zylinder-Volumenkörper** und **Kugel-Volumenkörper** erstellen einen aus eingetippten Größen (in mm): ein Kasten aus sechs ebenen Flächen, ein Zylinder aus einer runden Seite und zwei ebenen Enden, auf den Kreis beschnitten, eine Kugel aus einer rotierten Fläche.
- **Volumenkörper aus Flächen** gruppiert Flächen, die Sie selbst erstellt haben. Wählen Sie sie, oder wählen Sie keine, um jede gezeigte Fläche zu nehmen, die noch in keinem Volumenkörper ist. Sie werden innerhalb der Toleranz vernäht: schließen sie nicht, ändert sich nichts und das Bedienfeld sagt, wie viele Kanten offen bleiben und wie nah sie aneinander kommen müssen.
- **Vereinigung**, **Subtrahieren** (der zweite Volumenkörper wird vom ersten abgezogen) und **Schnittmenge** (nur was beide gemeinsam haben) nehmen zwei Volumenkörper: klicken Sie in der Ansicht auf eine Fläche jedes Körpers oder drücken Sie **Wählen** in der Liste **Volumenkörper**. Setzen Sie **Die zwei Volumenkörper behalten** an, um sie neben dem Ergebnis zu lassen.

Eine Boolesche Operation behält jede Fläche auf ihrer exakten Fläche und schneidet sie mit neuen Beschnittumrissen entlang der Schnittlinie. Die Ergebniszeile gibt die gemessenen Zahlen an: wie weit die Punkte des Volumenmodellierers sich bewegen mussten, um auf den exakten Flächen zu sitzen (nie mehr als die Toleranz), wie nah die Schnittpunkte an beiden Flächen liegen (meist wenige Millionstel Millimeter), das Volumen und ob die neuen Flächen wieder schließen, wenn sie neu aus ihren exakten Flächen vernäht werden. Volumina werden auf Dreiecken innerhalb der Toleranz gemessen (0.05 mm, wenn Sie nichts anderes setzen), sodass das Volumen einer Kugel oder eines Zylinders ein wenig unter dem exakten liegt: eine kleinere Toleranz kommt näher heran. Eine Boolesche Operation, die sich nicht sauber durchführen lässt (die Volumenkörper haben nichts gemeinsam, ein Umriss würde sich selbst kreuzen), wird in Worten abgelehnt und ändert nichts. Eine Boolesche Operation ist ein Schritt des {{ui:Rückgängig}} des Bedienfelds.

In der Liste **Volumenkörper** nimmt **Entgruppieren** die Flächen als einfache Flächen zurück; der Papierkorb entfernt den Volumenkörper und seine Flächen.

**In das Modell übernehmen** (in der Liste **Volumenkörper**) legt eine Kopie des Volumenkörpers als eine geschlossene Gruppe ins Modell, mit Flächen als Dreiecken innerhalb von 0.05 mm, in einem Schritt des Rückgängig des Modells. Danach arbeitet er mit der eigenen **Vereinigung**, **Subtraktion** und **Schnittmenge** des Modells, mit Drücken/Ziehen und der Prüfung für den 3D-Druck; der exakte Volumenkörper bleibt im Bedienfeld.

## Verrundungen und Verdicken

**Verrundung zwischen Flächen** rundet die Kante, an der zwei Flächen eines Volumenkörpers zusammentreffen: wählen Sie die zwei Flächen (in der Ansicht oder mit **Wählen** in der Liste), tippen Sie den **Radius** und, für einen Radius, der sich entlang der Kante ändert, den **Radius am Ende** (0 behält einen Radius). Eine Kugel dieses Radius wird entlang der Kante gerollt und berührt beide Flächen; die Verrundung ist der exakte kreisförmige Bogen, den sie an jedem Punkt hinterlässt, zu einer Fläche verbunden, und die beiden Flächen werden dort beschnitten, wo die Kugel sie berührt. Eine äußere Kante verliert Material, eine innere Ecke gewinnt es. Die Ergebniszeile gibt an, was gemessen wurde: wie weit die Verrundungsfläche von der rollenden Kugel entfernt ist zwischen den Punkten, aus denen sie gebaut wurde (es werden Punkte hinzugefügt, bis sie innerhalb eines Viertels der Toleranz liegt), der größte Winkel zwischen der Verrundung und jeder Fläche entlang der Berührlinien und dieselben Zahlen wie bei einer Vereinigung. Ein Radius, der nicht passt (die Kugel würde eine Fläche verlassen, oder eine Fläche krümmt sich enger als der Radius), wird abgelehnt, mit Nennung der Fläche, und nichts ändert sich.

**Mehrere Kanten verrunden** rundet viele Kanten in einem Schritt: wählen Sie die zwei Flächen der ersten Kante, dann die zwei Flächen der nächsten und so weiter (eine Fläche darf in mehreren Paaren sein, zum Beispiel die Deckfläche eines Kastens in vier davon); alle Kanten erhalten den Radius, den Sie tippen. Jede Verrundung wird am Volumenkörper berechnet, wie er vorher war, dann werden sie nacheinander geschnitten, sodass die Reihenfolge keine Rolle spielt. Wo sich zwei verrundete Kanten an einer Ecke treffen, deren andere Kanten scharf bleiben, laufen die beiden Verrundungen entlang ihrer Schnittkurve ineinander (eine Falte). Wo sich drei verrundete äußere Kanten dreier ebener, rechtwinklig zueinander stehender Flächen mit einem Radius treffen, wird die Ecke zu einem **Kugelflächenstück**, das alle drei Verrundungen tangential berührt (entfernen Sie **Ecken**, um stattdessen die gefaltete Ecke zu erhalten); eine Kante muss an beiden Enden, wo sie solche Ecken sind, mindestens doppelt so lang wie der Radius sein. Die Ergebniszeile sagt, wie viele Kanten verrundet wurden und wie die Ecken entstanden sind. Innere Kanten können ebenfalls gemeinsam verrundet werden, aber ein Ergebnis, das sich nicht wieder schließt, wird nur gemeldet (die Zeile sagt es), prüfen Sie es also.

**Verdicken zu einem Volumenkörper** gibt einer Fläche eine Dicke: wählen Sie sie, tippen Sie die **Dicke** und setzen Sie **Andere Seite**, um sie in die andere Richtung wachsen zu lassen. Die versetzte Fläche wird an die Fläche angepasst und gegen sie gemessen (die Ergebniszeile gibt die größte Abweichung von der Dicke an); Wände folgen jeder Kante und jedem Beschnittumriss. Wenn die Fläche auf dieser Seite enger gekrümmt ist als die Dicke oder ein anderer Teil davon näher als die Dicke liegt, wird es abgelehnt, mit Nennung der Fläche und der Stelle, und nichts ändert sich.

## Rückgängig, die Datei, STEP und IGES

Das Bedienfeld hat ein eigenes **Rückgängig** und **Wiederholen** (ein Schritt je Befehl). Die Flächen werden zusammen mit dem Modell in der Datei `.modelcraft` gespeichert; sie gehören nicht zum eigenen Rückgängig des Modells, genau wie die Materialien der Datei.

**STEP…** (AP242) und **IGES…** speichern die Kurven und Flächen genau so, wie sie sind (B-Spline-Kurven und -Flächen, nichts in Dreiecke verwandelt). Jede Fläche ist ein eigenes Flächenelement mit ihrem Beschnitt; ein Volumenkörper wird als eine geschlossene Schale geschrieben, wobei jede Kante von ihren beiden Flächen geteilt wird, wie andere CAD-Programme es erwarten (die Statuszeile sagt, wie viele Volumenkörper so hinausgingen). In IGES ist derselbe Volumenkörper ein einziger mannigfaltiger Volumen-B-Rep (Entität 186 über geschlossener Schale 514, Flächen 510, Schleifen 508, eine Kantenliste 504 und eine Eckpunktliste 502); ein Volumenkörper, dessen Flächen nicht Kante für Kante paarweise zusammenpassen, wird als getrennte Flächen geschrieben, und die Zeile sagt es. **Importieren…** liest einen solchen Volumenkörper als Volumenkörper zurück, aus STEP und aus IGES. Es liest Kurven und Flächen, die so geschrieben wurden, sowie `.ccnurbs`-Patchsätze; STEP-Volumenkörper anderer Programme öffnen sich mit Datei › Importieren als Netze.

## Flächen aus einem Scan (Reverse Engineering)

Wählen Sie das gescannte Netz im Modell (nichts gewählt bedeutet alles Gezeigte), öffnen Sie **Flächen** und wählen Sie in der Gruppe **Scan** **Flächen an den Scan anpassen**. Das Werkzeug sucht nach **Ebenen**, **Zylindern**, **Kugeln** und **Kegeln** (den exakten Flächen, aus denen ein bearbeitetes Teil besteht; jede Zeile zeigt den Radius oder den halben Winkel, den es gefunden hat), findet **Verrundungen** (gerundete Kanten und Ecken: ein kleiner Zylinder oder eine kleine Kugel, die tangential in zwei oder mehr andere Flächen übergeht, mit ihrem Radius und den Flächen, die sie verbindet), **Randverrundungen** (ein Torus: die gerundete Kante, an der eine ebene Fläche auf einen Zylinder oder Kegel trifft, mit ihrem Radius und dem Radius ihres Rings) und **variable Verrundungen** (eine gerundete Kante, deren Radius sich entlang ihr ändert, mit dem Radius an jedem Ende), passt **eine Freiformfläche** an ein glattes, sanft gekrümmtes Stück an und schneidet jede Fläche auf den Umriss des Teils des Scans, aus dem sie stammt, sodass Löcher und Ecken bleiben. Optionen: die **Toleranz** (wie weit, in mm, ein Scanpunkt von einer Ebene oder einem Zylinder entfernt sein darf und trotzdem dazugehört, und das Ziel für eine Freiformfläche), das **kleinste Stück** (ein Anteil der Flächeninhalts) und die **meisten Flächen**. Derselbe Scan mit denselben Optionen ergibt immer dieselben Flächen.

Das Ergebnis ist eine Tabelle, eine Zeile je Fläche: ihre Art, wie viele Dreiecke sie stammt und der **gemessene Fehler** vom Scan zur Fläche (rms, der größte und der Anteil der Punkte innerhalb der Toleranz). Die gemessenen Punkte sind die Eckpunkte des Scans und die Mitte jedes Dreiecks. Der Fehler wird nicht in die andere Richtung gemessen (Fläche zu Scan), sodass eine Fläche, die über den Scan hinausreicht, nicht sichtbar würde. Die Notiz unter der Tabelle sagt auch, wie viel der Fläche zu klein war, um angepasst zu werden. In der Ansicht werden die Scanpunkte nach ihrer **Abweichungskarte** eingefärbt: blau auf der Fläche, grün auf halbem Weg zur Toleranz, rot bei der Toleranz oder darüber (entfernen Sie **Abweichungskarte zeigen**, um sie auszublenden). Stücke, die sich auf sich selbst zurückfalten (zum Beispiel eine geschlossene Röhre, angepasst mit Freiformflächen), werden als nicht angepasst aufgelistet und nie zwangsweise in eine Fläche gepresst.

**Flächen zu einem Volumenkörper vernähen** näht jede gezeigte Fläche, die noch nicht in einem Volumenkörper ist, zu einem geschlossenen Volumenkörper. Scanflächen treffen sich nur innerhalb des eigenen Fehlers des Scans; deshalb versucht es den kleinsten Verbindungsabstand, der schließt (nie mehr als der **Vernähabstand**, den Sie setzen), und lehnt in Worten ab, wenn die Flächen nicht schließen. Es füllt nie eine Lücke zu. Ein Kasten mit gerundeten Kanten lässt sich vernähen, wenn seine Verrundungen als eigene Flächen gefunden wurden; der Verbindungsabstand, der geschlossen hat, steht im Ergebnis. Der Volumenkörper arbeitet dann mit Vereinigung, Subtraktion, Schnittmenge und **In das Modell übernehmen**.

Was es nicht tut: eine **Randverrundung** (ein Torus) wird nur um die Achse eines bereits gefundenen Zylinders oder Kegels gesucht, und eine **variable Verrundung** nur entlang einer eher geraden Kante (ihre Schnitte werden quer zu einer Richtung gesetzt); anderswo kommen sie als Freiformflächen heraus, wenn sie glatt genug sind, und sonst werden sie weggelassen; Kugeln, Kegel und Verrundungen werden durch Zufallsstichproben gefunden, sodass ein sehr kleiner (wenige Dreiecke) übersehen werden kann; die Abweichungskarte zeigt den Abstand vom Scan zu den Flächen, nicht umgekehrt; sehr große Scans (über 300,000 Dreiecke) werden hier abgelehnt. Flächen eines vollständig gedrehten Zylinders werden um Löcher herum geschnitten, mit der Naht dort, wo kein Loch ist. Prüfen Sie jede Fläche am Scan, bevor Sie sich darauf verlassen.

## Flächen aus einem SubD-Käfig

Wählen Sie ein Netzobjekt aus Vierecken (zum Beispiel **Hinzufügen › Gitter** im Arbeitsbereich Netz, nach Belieben geformt), öffnen Sie **Flächen** und wählen Sie in der Gruppe **SubD-Käfig** **SubD-Käfig zu exakten Flächen**. Das Netz wird als Unterteilungskäfig gelesen: jedes Viereck, dessen vier Ecken je vier Kanten haben, mit seinen Nachbarn ringsum, wird zu einer bikubischen B-Spline-Fläche, die exakt die glatte (Catmull-Clark-)Fläche des Käfigs dort ist, nicht eine Näherung, und benachbarte Flächen treffen glatt aufeinander. Die Ergebniszeile sagt, wie viele Vierecke zu Flächen wurden und warum die anderen es nicht wurden: Vierecke am Rand des Netzes, Vierecke, die eine Ecke mit drei, fünf oder mehr Kanten berühren, und Vierecke, deren Nachbarn sich nicht schließen. Das Basisnetz wird verwendet, nicht das Ergebnis seiner Modifikatoren. Die Flächen sind gewöhnliche Flächen des Bedienfelds: prüfen, beschneiden und **Exportieren › STEP** oder **IGES** schreibt sie exakt.

## Noch nicht umgesetzt

Verrunden von Kanten, die sich an einer Ecke gekrümmter Flächen oder mit verschiedenen Radien treffen (eine Eckmischung), eine Verrundung zwischen Flächen, die sich nicht treffen, eine innere Verrundung, die an einer schrägen oder gekrümmten Fläche endet, und Boolesche Operationen sowie Verrundungen, die auf den Flächen ohne Dreiecke berechnet werden (hier arbeitet der Volumenmodellierer auf Dreiecken innerhalb der Toleranz, und jeder Punkt wird danach zurück auf die exakten Flächen gesetzt).
