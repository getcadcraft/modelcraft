---
title: Dateiformate im Detail
summary: Genau das, was jedes Format, das ModelCraft öffnet, importiert und exportiert, behält, umwandelt und weglässt.
keywords: Formate, Dateitypen, modelcraft, json, 3dm, nurbs, skp, collada, dae, obj, mtl, gltf, glb, stl, step, stp, ap214, ap242, ply, alembic, abc, cache, fbx, 3mf, ifc, dwg, dxf, Einheiten, Achsen, Y nach oben, Z nach oben, Millimeter, Grenzen
from: e2c4a69a
---

Das Modell von ModelCraft ist in Metern, mit Z (Blau) nach oben. Jedes Format unten wird von dort aus oder dorthin umgewandelt.

## ModelCraft (.modelcraft)

| Was | Details |
|---|---|
| Öffnen | {{ui:Öffnen}} ({{key:Mod+O}}) oder auf die Ansicht ziehen. Dateien, die mit `.json` enden, werden ebenfalls angenommen |
| Speichern | {{ui:Speichern}} ({{key:Mod+S}}), als Download |
| Behält | Alles: Geometrie, Flächen und ihre Farben, Materialien und importierte Texturen, Lampen, weiche Kanten, Gruppen, Komponenten, Namen, Hilfslinien, Szenen, die Einheiten sowie die letzte Kamera und den letzten Stil |
| Lässt weg | Den Verlauf für Rückgängig |
| Grenze | 200 MB |

Eine Datei, die von einem neueren ModelCraft als Ihrem gespeichert wurde, wird abgelehnt: „Dieses Modell wurde mit einem neueren ModelCraft gespeichert (Dateiversion …). Aktualisieren Sie ModelCraft, um es zu öffnen.“ Eine Datei, die kein ModelCraft-Modell ist, meldet „Diese Datei ist kein ModelCraft-Modell (sie ist kein JSON).“ oder „Das ist keine ModelCraft-Datei, die wir öffnen können: …“.

## USD (.usd, .usda, .usdc, .usdz)

Öffnen, importieren und {{ui:Speichern unter}} oder {{ui:Exportieren}} › {{ui:USD (.usda, .usdc, .usdz)…}}. Eine USD-Datei, die ModelCraft gespeichert hat, öffnet sich erneut ohne Verlust; USD-Dateien anderer Programme öffnen sich als Netze, Gruppen, Komponenten, Lampen und Kameras. Siehe [USD speichern, öffnen und exportieren](topic:usd).

## Collada (.dae)

Import und Export. Das beste Format für den Austausch von Modellen mit anderen 3D-Modellierern.

- **Export:** Collada 1.4.1, Z nach oben, Meter. Eine Geometrie je Gruppe oder Komponentendefinition; Komponenten werden einmal geschrieben und per Verweis platziert, sodass sie geteilt bleiben. Flächen mit Löchern oder konkaven Umrissen werden in Dreiecke aufgeteilt. Farben werden zu Materialien. Lose Kanten werden als Linien geschrieben. Namen, die im Format nicht gültig sind, werden angepasst, und der genaue Name bleibt daneben erhalten.
- **Import:** Dreiecke, Polygone (mit Löchern), Dreiecksfächer und -streifen werden zu Flächen; Linien zu Kanten. Knotentransformationen, die Hochachse der Datei und ihre Einheit werden angewendet. Ein Knoten, der an mehreren Stellen platziert ist, oder eine Geometrie, die von mehreren Knoten verwendet wird, kommt als Komponente an; andere Knoten kommen als Gruppen. Materialfarben (diffus) werden zu Flächenfarben.
- **Nicht importiert:** Texturen, Skins und Morphs, Kameras, Lichter, einige Transformationstypen (look-at und skew) und Verweise auf andere Dateien. Die Statusleiste zählt sie.
- **Beim Export verloren:** welche Kanten weich sind. **Beim Import** bleiben trianguliert Flächen Dreiecke, wobei die Diagonalen weichgezeichnet werden, damit ebene Bereiche weiterhin als eine Fläche wirken.

## OBJ (.obj, .mtl)

Import und Export.

- **Import:** Ziehen Sie die `.obj` zusammen mit ihrer `.mtl` und den Texturbildern (oder importieren Sie die `.obj` allein: sie kommt ohne Materialien an, und die Statusleiste nennt die `.mtl`, die sie wollte). Gelesen als Meter mit Y nach oben. Jedes Objekt (`o`, sonst `g`) wird ein [Netz](topic:meshes), seine Flächen bleiben, wie sie sind (Vierecke bleiben Vierecke). Texturkoordinaten, Normalen und Eckpunktfarben bleiben erhalten. Ein Farbbild eines Materials (`map_Kd`, PNG, JPEG oder WebP) kommt als Textur an, mit seinen Skalierungs- und Versatzoptionen; sonst seine Farbe (`Kd`). Kanten, an denen die Normalen der Datei brechen, sind hart; ohne Normalen entscheiden die Glättungsgruppen der Datei. Andere Karten (Bump, Normal), Punkte, Linien und Kurven werden gezählt und weggelassen. OBJ hat keine Einheit, daher kommt ein in Millimetern oder Zoll gemachtes Modell in der falschen Größe an: skalieren Sie es nach dem Import (siehe [Drehen und skalieren](topic:rotate-scale#fix-an-import-that-came-in-the-wrong-size)).
- **Export:** Meter, Y nach oben, Weltkoordinaten. Ein Objekt je Gruppenplatzierung; Komponenten werden an jeder Platzierung vollständig ausgeschrieben. Netze behalten ihre eigenen Flächen, Texturkoordinaten und Normalen; Flächen, die über [weiche Kanten](topic:soften) verbunden sind, erhalten eine Normale je Ecke. Hat das Modell Farben, wird eine `.mtl` neben der `.obj` geladen. Hat es importierte Texturen, werden die `.obj`, die `.mtl` und die Bilder zusammen als eine `.zip` geladen.
- **Grenze:** 2 Millionen Eckpunkte oder Flächen; 64 MB Text.

## glTF (.glb, .gltf)

Import und Export, glTF 2.0.

- **Import:** eine `.glb`, oder eine `.gltf` zusammen mit ihrer `.bin` und den Texturdateien: ziehen Sie sie alle auf einmal auf die Ansicht (oder wählen Sie die `.glb`). Eine `.gltf` allein nennt die Datei, die sie braucht: „Diese .gltf-Datei braucht „…“: öffnen Sie die .glb-Version oder ziehen Sie die .gltf zusammen mit ihren Dateien.“
  - **Netze** kommen als [Netze](topic:meshes) an, eines je Netz der Datei, mit den Normalen, Texturkoordinaten und Eckpunktfarben der Datei. Kanten, an denen die Normalen der Datei brechen, sind hart; der Rest ist weich. Ein Netz, das an mehreren Stellen verwendet wird, bleibt geteilt.
  - **Knoten** werden zu Gruppen, benannt wie in der Datei. Instanzierte Netze (EXT_mesh_gpu_instancing) kommen als ein Netz an, das viele Male platziert ist.
  - **Materialien:** eine Basisfarbentextur (PNG, JPEG oder WebP) kommt als Textur an, platziert nach den Texturkoordinaten der Datei (mit einer etwaigen Texturtransformation), und bleibt beim Speichern erhalten; sonst die Basisfarbe. Metall, Rauheit, Normal-Maps, Glas, Klarlack, Sheen und die anderen Materialerweiterungen werden gelesen, aber noch nicht behalten: die Statusleiste sagt es.
  - **Lichter** (KHR_lights_punctual): Punkt- und Spotlichter werden zu [Lampen](topic:lights). Gerichtete Lichter werden gezählt: die Sonne beleuchtet das Modell.
  - **Kameras** werden zu [Szenen](topic:scenes).
  - **Skelettierte Figuren** kommen so stehend an, wie die Datei sie ruhen lässt; ihre Knochen, Animationen und Morph-Targets werden gezählt und noch nicht behalten.
  - **Komprimierte Dateien** (Draco, meshopt) und quantisierte Daten werden gelesen. Die Decoder laden sich nur für eine Datei, die sie braucht.
  - Punkte und Linien werden gezählt und weggelassen (ein Netz hält Flächen). KTX2-Texturen werden weggelassen; die Flächen behalten ihre Farbe.
- **Export** (`.glb`): glTF 2.0 binär, Meter, Y nach oben. Ein Netz je Definition, sodass Komponenten geteilt bleiben. Netze behalten ihre Normalen, Texturkoordinaten und Eckpunktfarben; Flächen, die über [weiche Kanten](topic:soften) verbunden sind, tragen glatte Normalen. Farben und Materialien werden zu Materialien (ein Material als seine Farbe); importierte Texturen werden als Texturen geschrieben. Eingeschaltete Lampen werden zu Punkt- und Spotlichtern (Flächenlampen haben kein glTF-Gegenstück und werden weggelassen); Szenen werden zu Kameras. Lose Kanten werden weggelassen.
- **Grenze:** Dateien bis 300 MB; etwa 130 Millionen Zahlen Geometrie.

## STL (.stl)

Import und Export.

- **Import:** binär oder ASCII. STL hat keine Einheit: sie wird als **Millimeter** gelesen, so wie Drucker und der eigene Export von ModelCraft es schreiben. Ecken am selben Punkt werden verbunden, sodass ein geschlossenes Teil als geschlossenes [Netz](topic:meshes) ankommt. Farben in der Datei (die Konventionen VisCAM / SolidView und Materialize) malen die Flächen an.
- **Export** für den 3D-Druck: binäres STL, **Millimeter**, Z nach oben. Nur Dreiecke: Gruppen und lose Kanten werden weggelassen. Bemalte Flächen tragen ihre Farbe in der Konvention VisCAM / SolidView, die andere Programme ignorieren, wenn sie sie nicht lesen. Exportieren Sie geschlossene Volumenkörper für einen sauberen Druck.

## STEP (.step, .stp)

Nur Import. STEP ist das, was Teilemodellierer und Lieferanten senden: AP203-, AP214- und AP242-Dateien.

- **Import:** ModelCraft liest die Datei selbst, auf der Seite, und macht jeden Volumenkörper zu einem geschlossenen [Netz](topic:meshes) aus Dreiecken: ebene Flächen bleiben eben, gekrümmte Flächen (Zylinder, Kegel, Kugeln, Tori, B-Spline-Flächen) werden zu vielen kleinen ebenen Flächen, wobei die Kanten innerhalb einer gekrümmten Fläche weich und die Kanten zwischen zwei Flächen scharf sind. STEP-Dateien geben ihre Einheit an; das Modell kommt in seiner echten Größe an. Eine Baugruppe kommt mit jedem Teil dort an, wo die Datei es platziert, jedes Teil als eigenes Netz in einer Gruppe, die nach der Datei benannt ist. Farben, Teilenamen des Baugruppenbaums und Toleranzen (PMI) werden nicht gelesen.
- **Meldungen:** was übersprungen oder gröber gezeichnet wurde, wird der Statusleiste hinzugefügt („Hinweise: …“); eine Datei ohne Volumenkörper, eine beschädigte Datei oder eine, die die Grenzen überschreitet, sagt warum und fügt nichts hinzu.
- **Grenze:** Dateien bis 300 MB; 400 000 Flächen und 8 Millionen Dreiecke.

## SolidCraft (.sc, .solidcraft)

Nur Import. Eine SolidCraft-Entwurfsdatei speichert die fertigen Volumenkörper des Entwurfs neben seiner Merkmalsliste.

- **Import:** ModelCraft liest die gespeicherten Volumenkörper und macht jeden Körper zu einem eigenen [Netz](topic:meshes) in einer Gruppe, benannt nach dem Entwurf, benannt und gefärbt wie im Entwurf, platziert wie der Entwurf es platziert, in **Millimetern**. Ebene Flächen bleiben eben, gekrümmte Flächen werden zu vielen kleinen ebenen (innerhalb eines kleinen Abstands zur exakten Fläche), und ein Körper, der in der Datei geschlossen ist, kommt geschlossen an, sodass er {{ui:Auf 3D-Druck prüfen…}} besteht. Ein Schritt für Rückgängig.
- **Was in der Datei bleibt:** die Maße und der Merkmalsverlauf des Entwurfs kommen nicht herein, nur die Formen. Um ein Maß zu ändern, öffnen Sie die Datei in PartCraft.
- **Meldungen:** die Statusleiste sagt, wie viele Körper gekommen sind und wie viele geschlossen sind, und nennt, was weggelassen wurde: ausgeblendete Körper, nicht lesbare Körper, Flächenfarben (eine Farbe je Körper kommt herein). Eine Datei ohne gespeicherte Volumenkörper, etwa die einfache Textform `.solidcraft`, sagt es und fügt nichts hinzu.

## .3dm

Nur Import. `.3dm`-Dateien enthalten NURBS-Modelle: Polyflächen, Flächen, Netze, Kurven und Blöcke.

- **Import:** ModelCraft liest die Datei selbst, auf der Seite. Netze kommen unverändert an; jede Fläche einer Polyfläche oder Extrusion kommt aus dem in der Datei gespeicherten Darstellungsnetz, sonst tesseliert ModelCraft sie (Ebenen, NURBS-Flächen, Rotationsflächen, extrudierte Kurven, Extrusionen; durch ihre Kanten beschnitten, geschlossene Polyflächen als geschlossene Netze). Kurven werden zu Kanten, Blöcke zu Komponenten (Blöcke in Blöcken bleiben erhalten), Layer zu Tags (ausgeblendet, wenn aus); die Farbe des Objekts (seine eigene, die seines Layers oder die seines Materials) malt seine Flächen an. Die Datei sagt ihre Einheit; das Modell kommt in seiner echten Größe an. Schritt für Schritt: [Ein .3dm-Modell übernehmen](topic:import-3dm-files).
- **Meldungen:** die Statusleiste sagt, wie viele Flächen aus gespeicherten Netzen kamen und wie viele tesseliert wurden, und nennt, was weggelassen wurde: Punkte, Punktwolken, Text, Bemaßungen, Schraffuren, Lichter, SubD-Objekte, Flächen auf noch nicht gelesenen Flächenarten und verknüpfte Blöcke.
- **Grenze:** Dateien bis 300 MB.

## PLY (.ply)

Import und Export, für Netze mit Farben (Scans, 3D-Druck in Farbe, andere Modellierer).

- **Import:** ASCII und binär. Flächen werden zu einem [Netz](topic:meshes) mit ihren Normalen, Texturkoordinaten und Eckpunktfarben; jede Fläche wird in der nächstliegenden von 4,096 Farben gemalt, damit Sie die Farben jetzt sehen. PLY hat keine Einheit und keine Achsenkonvention: Koordinaten kommen wie sie sind an (Meter, Z nach oben). Ein PLY mit nur Punkten ist eine Punktwolke: öffnen Sie sie in BimCraft oder CivilCraft.
- **Export:** binäres PLY mit Positionen, Normalen und Farben (und Texturkoordinaten, wenn das Modell sie hat), in Metern, Z nach oben.

## FBX (.fbx)

Import und Export. FBX-7-Dateien (ab 2011), binär oder ASCII, liest der eigene Leser von ModelCraft; der Export schreibt binäres FBX 7.4.

- Netze kommen als [Netze](topic:meshes) mit ihren Normalen, Texturkoordinaten (jeder UV-Satz) und Eckpunktfarben an; ein Netz, das mehrere Objekte verwenden, bleibt geteilt. Objekte werden zu Gruppen mit ihren Transformationen (Drehpunkte, Versätze und Vorrotationen eingeschlossen).
- Materialien: die diffuse Textur – in der Datei eingebettet oder ein Bild, das zusammen mit der `.fbx` gezogen wurde – kommt als Textur an (TGA-Bilder werden als PNG behalten); sonst die diffuse Farbe. Andere Materialeinstellungen warten auf das neue Materialmodell.
- Die Oben-Achse und die Einheit der Datei werden angewendet: alles kommt Z nach oben an, in Metern.
- Punkt- und Spotlichter werden zu [Lampen](topic:lights) (eine FBX-Intensität von 100 ist die Standardlampe von ModelCraft, 800 Lumen: FBX-Intensitäten haben keine Einheit). Kameras werden zu [Szenen](topic:scenes).
- Skelettierte Figuren kommen in Ruhe an; Knochen und Animationen werden gezählt und noch nicht behalten. Gerichtete und Flächenlichter sowie Geometrie außer Netzen (NURBS, Kurven) werden gezählt und weggelassen.
- FBX-6-Dateien und ältere werden abgelehnt: speichern Sie sie erneut als FBX 2011 oder neuer.
- **Export:** {{ui:Exportieren}} › {{ui:FBX mit Farben (.fbx)}} schreibt eine binäre FBX-7.4-Datei mit den Netzen, ihren Normalen und Texturkoordinaten, einem Material je Anstrich mit seiner Basisfarbe, den Namen der Gruppen und Komponenten als benannte Objekte und der Verschachtelung des Modells als Baum der Datei. Eine mehrfach platzierte Komponente bleibt ein geteiltes Netz. Die Datei ist in der eigenen Einheit des Modells (die Einheit steht in der Datei, sodass ein Programm, das in seine Einheit umrechnet, die echte Größe erhält) und Y nach oben; die Datei sagt es in ihren Einstellungen. Ausgeblendete Platzierungen und ausgeblendete Flächen werden weggelassen. Bilder (Texturen) werden nicht geschrieben: eine mit einem Bild bemalte Fläche trägt die mittlere Farbe des Bildes; exportieren Sie glTF, um Bilder zu behalten. Die Basisfarbe wird als lineare Werte geschrieben, so wie ModelCraft sie zurückliest; zeigt ein anderes Programm eine Farbe etwas anders, prüfen Sie beim ersten Mal eine Farbe dort.

## Alembic (.abc)

Nur Import: Geometrie-Caches aus Animations- und Effektprogrammen.

- Netze (Polygon- und Unterteilungsnetze) kommen als [Netze](topic:meshes) mit ihren Texturkoordinaten und Normalen an; Transformationen werden zu Gruppen. Alembic ist Y nach oben und wird zu Z nach oben gedreht; Meter.
- Ein Cache mit vielen Abtastwerten (eine Animation) kommt bei seinem ersten Abtastwert an; die Statusleiste sagt, wie viele er hat.
- Punkte, Kurven, NURBS-Flächen, Kameras und Lichter werden gezählt und weggelassen. Dateien im alten HDF5-Layout werden abgelehnt: speichern Sie sie erneut als Ogawa-Alembic-Datei.

{{ui:Auf 3D-Druck prüfen (STL oder 3MF)…}} prüft zuerst die Form und schreibt die Auswahl oder alles Sichtbare. Siehe [Ein Modell für den 3D-Druck vorbereiten](topic:print-3d).

## 3MF (.3mf)

Nur Export, aus {{ui:Auf 3D-Druck prüfen (STL oder 3MF)…}}. 3MF-Kern: ein Netz in **Millimetern**, Z nach oben, mit seinen Farben als Materialien. Die meisten Slicer lesen es, und anders als STL sagt es seine Einheit. Ausgeblendete Dinge werden weggelassen. Siehe [Ein Modell für den 3D-Druck vorbereiten](topic:print-3d).

## DWG- und DXF-Export (.dwg, .dxf)

Für CAD-Programme. Das Modell wird in seiner eigenen Einheit geschrieben: Zoll für Modelle in Fuß und Zoll, sonst Millimeter, Zentimeter oder Meter (die Statusleiste nennt sie).

- **Flächen** werden zu 3D-Flächen (Dreiecke). Linien innerhalb einer Fläche und weiche Kanten werden unsichtbar geschrieben, sodass die Flächen wie die von ModelCraft aussehen.
- **Lose Kanten** werden zu Linien.
- **Gruppen und Komponenten** werden zu Blöcken: eine Komponente wird einmal geschrieben und so oft platziert, wie sie verwendet wird, einschließlich gedrehter und gespiegelter Kopien. Eine Gruppe, die nach dem Drehen gestreckt wurde (sodass sie schräg ist), wird stattdessen an Ort und Stelle geschrieben.
- **Farben:** DWG behält die Farbe jeder Fläche genau; DXF verwendet die nächste der 255 Standard-CAD-Farben.
- **Versionen:** DWG wird als AutoCAD 2004 (AC1018) geschrieben, das CAD-Programme ab 2004 öffnen. DXF ist R12 (AC1009), die Version, die jedes CAD-Programm liest; R12 hat kein Einheitsfeld, sagen Sie dem CAD-Programm also, welche Einheit es verwenden soll.
- **Nicht geschrieben:** Hilfslinien, Bemaßungen, Szenen und die Kamera.

## IFC (.ifc)

Nur Export, für BimCraft und andere BIM-Programme. IFC4 mit einem Projekt, einem Gelände, einem Gebäude und seinen Geschossen. Jede oberste Gruppe oder Komponente wird ein Gebäudeelement-Proxy mit ihrem Namen; geschlossene werden als Volumenformen geschrieben (facettierte Breps), offene als Flächenmodelle; Löcher in Flächen bleiben erhalten. Lose Geometrie auf oberster Ebene wird zu einem Element namens „Lose Geometrie“. Keine Typen, Eigenschaften oder Materialien.

**Geschosse:** {{ui:Exportieren}} › {{ui:IFC-Geschosse…}} listet sie auf, jeweils mit Namen und Höhenkote ({{ui:Geschoss hinzufügen}} oder {{ui:Aus dem Modell ableiten}}, was für jede Höhe, auf der Ihre obersten Gruppen stehen, ein Geschoss anlegt). Beim Export kommt jede Gruppe oder Komponente auf das Geschoss, das auf oder unter ihrem tiefsten Punkt liegt, und behält ihren Platz. Ohne Geschosse kommt alles auf ein Geschoss, „Geschoss 1“, bei 0. Die Geschosse werden in der ModelCraft-Datei gespeichert.

## DWG (.dwg) und DXF (.dxf)

Import als Linien auf dem Boden (Schraffuren und 3D-Flächen als Flächen); Export wie oben beschrieben. Siehe [Modellieren auf einem Lageplan](topic:site-plan).

- **Lesen:** Linien, Polylinien (mit Bögen), 3D-Polylinien, Kreise, Bögen und Blockreferenzen einschließlich Anordnungen, aus dem **Modellbereich**. Unsichtbare Objekte (etwa die ausgeblendeten Zustände eines dynamischen Blocks) werden weggelassen. Kurven werden zu 48 geraden Stücken je voller Umdrehung.
- **Lesen seit 0.4:** Splines und Ellipsen (als Kanten), Text, mehrzeiliger Text und Attributwerte (als Kanten in einer Einstrich-Schrift), Schraffuren (Flächen mit Löchern), 3D-Flächen und Volumenfüllungen (Flächen) sowie Bemaßungen (aus den eigenen Bemaßungsblöcken der Zeichnung gezeichnet).
- **Lesen seit 0.7:** 3D-Volumenkörper, Regionen und Körper (ihre ACIS-Daten, DWG und DXF jeder Version), jeweils als eigene Gruppe, geschlossene als Volumenkörper. Flächen auf anderen Flächenarten als Ebenen, Zylindern, Kegeln, Kugeln, Tori und einfachen Spline-Flächen werden weggelassen und aufgelistet.
- **Nicht gelesen:** Punkte, Tabellen, Mehrfachführungen, Bilder und alles im Papierbereich.
- **Einheiten:** aus der Zeichnung übernommen, wenn sie sie angibt. Sonst fragt ModelCraft.
- **DXF** muss ASCII sein. Binäres DXF wird abgelehnt.
- **DWG**-Dateien von AutoCAD R13 bis zum aktuellen Format (AutoCAD 2018 und später; AC1012 bis AC1032) liest der eigene DWG-Leser von ModelCraft, auf der Seite. Er ist Teil von ModelCraft und funktioniert daher offline, wann immer ModelCraft es tut. Ältere Versionen (R12 und früher) und stark beschädigte Dateien können nicht gelesen werden; speichern Sie sie als DXF.
- **Grenzen:** Koordinaten mehr als 10,000 km vom Ursprung oder mehr als 2 Millionen Linienstücke werden abgelehnt.

## SKP-Dateien

{{ui:Importieren}} (oder die Datei auf die Ansicht ziehen) liest SketchUp-Dateien mit dem eigenen Leser von ModelCraft, auf der Seite: nichts wird hochgeladen, und es funktioniert offline, wann immer ModelCraft es tut. Getestet mit Dateien aus SketchUp 3, 6, 7, 2014, 2017, 2018, 2020, 2025 und 2026; andere Versionen sollten sich auch öffnen, sind aber noch nicht geprüft. Das Modell kommt als eine Gruppe an, benannt nach der Datei. Ein {{key:Mod+Z}} nimmt es wieder weg. Schritt für Schritt: [Ein SKP-Modell übernehmen](topic:import-sketchup-files).

- **Behalten:** Flächen mit ihren Löchern, Gruppen (als Gruppen) und Komponenten (als Komponenten, geteilt), ihre Namen und Platzierungen, Farben, Tags auf Gruppen und Komponenten, Kanten, die nicht Teil einer Fläche sind, sowie weiche und glatte Kanten, sodass gekrümmte Flächen glatt bleiben.
- **Farben:** das eigene Material einer Fläche gibt ihre Farbe. Ein Material, das auf einer Gruppe oder Komponente liegt, wird zur Bemalung dieser Platzierung, sodass innenliegende Flächen ohne eigene Farbe es übernehmen, wie in SketchUp; eine zweifarbig bemalte Komponente bleibt eine Komponente.
- **Tags** auf Gruppen und Komponenten werden zu Tags von ModelCraft, sichtbar oder ausgeblendet wie vorher. Tags auf losen Flächen und Kanten werden nicht behalten (ModelCraft taggt nur Gruppen und Komponenten); die Statusleiste zählt sie.
- **Ausgeblendete Dinge kommen ausgeblendet an** (Flächen, Kanten, Gruppen, Komponenten sowie Flächen und Kanten auf einem ausgeblendeten Tag), sodass Sie sehen, was SketchUp zeigte; {{ui:Alles einblenden}} zeigt sie.
- **Texturen:** eine Fläche, die mit einem texturierten Material bemalt ist, behält ihre Textur, platziert wie in der Datei, und die ModelCraft-Datei behält das Bild. Eine Textur auf einer ganzen Gruppe oder Komponente, eine in der Datei fehlende Textur oder ein Bild, das Browser nicht zeigen können (etwa eine Photoshop-Datei), behält nur die Farbe ihres Materials.
- **Weggelassen und in der Statusleiste gezählt:** Bilder, die im Modell platziert sind. Text, Bemaßungen, Hilfslinien, Schnittebenen, Szenen und Stile werden nicht gelesen.
- **Einheiten:** SketchUp-Dateien sind innen in Zoll; ModelCraft rechnet sie um, sodass Größen in jeder Einheit richtig herauskommen.
- **Speichern von `.skp`** ist nicht umgesetzt. Um ein Modell zurück zu SketchUp zu bringen, exportieren Sie Collada (`.dae`).

## Nicht unterstützt

ModelCraft kann keine 3DS- oder IFC-Dateien öffnen und keine 3DS-, STEP-, `.3dm`- oder SketchUp-Dateien (`.skp`) speichern.
