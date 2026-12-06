---
title: Noch nicht umgesetzt
summary: Was diese Version von ModelCraft noch nicht kann und was Sie stattdessen heute tun können.
keywords: fehlend, noch nicht, Einschränkungen, Fahrplan, Materialien, Texturen, Text, Layer, trimmen, teilen, Wolke, Desktop
from: 632c654a
---

ModelCraft ist eine frühe Version. Diese Seite listet auf, was sie noch nicht kann, damit Sie nicht danach suchen, und den nächsten Weg, die Aufgabe heute zu erledigen.

## Zeichenwerkzeuge

| Noch nicht | Stattdessen, heute |
|---|---|
| Freihandzeichnen | Klicken Sie die Punkte mit {{ui:Kurve}} |
| Die Anzahl der Segmente eines Bogens oder Kreises nach dem Zeichnen ändern | Löschen und neu zeichnen, nachdem Sie `24s` eingegeben haben |
| Eine Schriftart für [3D-Text](topic:text3d) wählen oder seine Wörter nach dem Platzieren bearbeiten | Löschen und den Text erneut hinzufügen |
| Einen Winkel durch Eingabe in eine Winkelbemaßung ändern, oder die Größe eines Zylinders aus der Bemaßung seines Kreises | Drehen Sie die Kanten mit {{ui:Drehen}}; skalieren Sie den Zylinder mit {{ui:Skalieren}} |
| Bemaßungen in exportierten Modelldateien | Bemaßungen erscheinen in Bildern, Drucken und PDFs der Ansicht; Modelldateien enthalten nur Geometrie |
| Trimmen, Teilen und Außenhülle | [Vereinigung, Subtrahieren und Schnittmenge](topic:solids) geschlossener Gruppen, oder [Flächen schneiden](topic:intersect) und löschen, was Sie nicht brauchen |
| Die Drehachse mit den Pfeiltasten wählen | Klicken Sie den Drehpunkt von {{ui:Drehen}} auf einer Fläche, die in die Richtung zeigt, in die die Achse zeigen soll |
| Sperren auf mehr als eine Hinweisrichtung gleichzeitig | Sperren Sie eine Richtung mit einer Pfeiltaste, dann rasten Sie auf einen Punkt ein |
| Größenänderung entlang einer Schräge oder von einem Bemaßungsende aus, das nicht auf einer Ecke liegt | Setzen Sie die Bemaßung auf zwei Ecken, entlang einer Kante oder entlang Rot, Grün oder Blau |

## Animation

| Noch nicht | Stattdessen, heute |
|---|---|
| Animieren von Flächen, Kanten, der Tageszeit der Sonne, des Stils oder dessen, was ausgeblendet ist | Machen Sie den bewegten Teil zu einer Gruppe oder Komponente; rendern Sie für eine andere Tageszeit ein eigenes Video |
| Eine Kamera, die einem gezeichneten Pfad folgt oder ein bewegtes Objekt anschaut | Setzen Sie entlang des Weges mehr Kamera-Schlüsselbilder ([Animieren](topic:animation)) |
| Ton in Videos, und hochwertige (Path-Tracing-)Videos ohne WebGPU | Fügen Sie Ton in einem Videoeditor hinzu; ohne WebGPU rendern Sie das Video mit dem schnellen Renderer ([Das Video rendern](topic:animation#render-the-video)) |
| Animierte Lampen (Helligkeit, Streuung, Farbe) in einem gerenderten Video, ein Objektivwinkel, der ohne Kamera-Schlüsselbilder in einem Video animiert wird, Animieren von Materialien oder Rendereinstellungen | Lampen werden in der Ansicht animiert; für ein Video setzen Sie auch die Kamera-Schlüsselbilder für einen Zoom; rendern Sie getrennte Videos für verschiedene Lampeneinstellungen ([Jede Eigenschaft animieren](topic:animate)) |
| Spiegeln von Gewichten oder Knochen von einer Seite auf die andere, sichtbare Knochenhüllen, Gewichte, die Punkt für Punkt schattiert werden (sie werden je Fläche angezeigt), das Sehen des posierten Netzes beim Malen von Gewichten | Malen Sie beide Seiten, oder machen Sie eine Hälfte und verwenden Sie einen Spiegel-Modifikator, bevor das Skelett hinzugefügt wird; wechseln Sie zwischen Gewichte malen und Pose, um zu prüfen |
| Knochen, die aus glTF-, FBX- oder USD-Dateien als Skelett gelesen werden, und in diese Dateien geschriebene Skelette | Skelettierte Modelle kommen in Ruhe mit den Gewichten der Datei an; fügen Sie die Knochen in der Gelenkreihenfolge der Datei hinzu und wählen Sie dann {{ui:Gewichte der Datei verwenden}} ([Animieren](topic:animate)) |
| Ein IK-Ziel oder einen Pol durch Ziehen in der Ansicht bewegen, einen eigenen Raum (lokal oder Welt) einer Bedingung wählen, IK-Ketten strecken, IK entlang einer Kurve | Geben Sie den Punkt des Ziels ein oder zielen Sie auf ein Objekt und bewegen Sie dieses; halten Sie Ketten auf ihren Längen |
| Stoff, Flüssigkeiten, weiche Körper, Gelenke und Scharniere zwischen starren Körpern, Kollision mit der genauen Form eines Objekts (nur Kästen und Kugeln um es herum), eine laufende Simulation während des Abspielens, eine Anfangsgeschwindigkeit oder Drehung (Körper beginnen in Ruhe) | Starre Körper backen und die Schlüsselbilder abspielen; ein Scharnier aus Schlüsselbildern bauen; eine ungerade Form in Kästen (Gruppen) aufteilen |
| Exportieren der Animation in glTF- oder andere Modelldateien | Rendern Sie ein Video; die Datei `.modelcraft` und eine [USD-Datei](topic:usd), die ModelCraft gespeichert hat, bewahren es für ModelCraft |
| Einen Kommentar oder einen Titel zu einem Thema in VR tippen, Sprachnotizen, eine Schnittebene in VR von Hand verschieben | Platzieren Sie das Thema in VR und fügen Sie dann seine Worte in einem BCF-Programm hinzu; setzen Sie eine Schnittebene in der Ansicht, bevor Sie hineingehen: siehe [Das Modell in einem VR-Headset prüfen](topic:vr-review) |
| Personen am Schreibtisch in VR sehen (nur Personen in VR werden angezeigt), einen VR-Rundgang aufnehmen | Bitten Sie sie, in VR mitzumachen, oder erstellen Sie eine [Animation](topic:animation) des Rundgangs |

## Netze

| Noch nicht | Stattdessen, heute |
|---|---|
| Bildhauerei nach Stufen (Multiresolution) und Detail, das winzig gewordene Dreiecke entfernt | [Bildhauen](topic:sculpt) eines unterteilten Netzes; {{ui:Neu vernetzen}}, um es wieder gleichmäßig zu machen |
| Eine Neuvernetzung in vierseitige Flächen, die der Form folgen | {{ui:Neu vernetzen}} (gleichmäßige Dreiecke), dann neu aufbauen mit [Retopologie](topic:mesh-edit#retopology) |
| Auf Eckpunkte gemalte Gewichte für Modifikatoren (Verdrängen, Glätten und Schrumpfumhüllung wirken auf das ganze Netz) | Wenden Sie den Modifikator an, dann bildhauen oder die Teile bearbeiten, die es brauchen |
| Kopieren und Einfügen von Eckpunkten, Kanten oder Flächen, ein Messerschnitt, der innerhalb einer Fläche endet, Drahtkanten ohne Fläche | Das Netz im Modell duplizieren; mit dem Messer von Kante zu Kante; offene Kanten mit [Extrudieren](topic:mesh-edit#change-the-shape) zu Flächen machen |

## Ordnen und Anzeigen

| Noch nicht | Stattdessen, heute |
|---|---|
| Layer von DWG- und DXF-Lageplänen als Tags | Der Lageplan kommt als eine Gruppe an: zerlegen Sie sie und gruppieren Sie die Teile, die Sie taggen wollen |
| Mehrere Schnitte gleichzeitig, ein Schnittkasten oder der Umriss eines Schnitts als Zeichnung exportiert | Ein [Schnittebene](topic:sections) schneidet jeweils nur einmal; exportieren Sie die Ansicht als Bild |
| Weiche Kanten gestrichelt zeigen, oder beim Ziehen eines Schiebereglers weich machen | [Nach Winkel weich machen](topic:soften) in {{ui:Objektinfo}}, und rückgängig machen, um einen anderen Winkel zu probieren |
| Eine Online-Bibliothek von Modellen zum Durchsuchen oder Komponenten mit Optionen zur Auswahl (Farbe, Stil) | Die [Starter-Bibliothek](topic:starter); importieren Sie Collada-, OBJ- oder glTF-Modelle; [strecken](topic:stretch) Sie eine Kopie auf die Größe |
| Pflanzen aus der Pflanzenbibliothek platzieren | [Streuen](topic:live-view#scatter-plants-rocks-and-people) von Pflanzen in der Live-Ansicht, oder eine Baum aus der Starter-Bibliothek platzieren |
| Unabhängige Kopien einer Gruppe | Machen Sie sie zu einer Komponente, dann {{ui:Eindeutig machen}} (siehe [Fehlerbehebung](topic:troubleshooting#editing-one-group-changed-another)) |

## Rendering

| Noch nicht | Stattdessen, heute |
|---|---|
| Rendern in der Ansicht (der Arbeitsbereich {{ui:Rendern}}), die Renderwarteschlange, sowie Kamera-, Himmelsbild-, Nebel- und Lichtmischoptionen ohne WebGPU | {{ui:Bild rendern…}} in {{ui:Hohe Qualität}} nutzt dort den WebGL-Path-Tracer, ohne diese Optionen ([Ein Bild rendern](topic:render#high-quality)) |
| Ein anderes Programm zeichnet das Render-Bild ohne ein Add-on für eine Render-Engine (CadCraft führt nie ein Programm unter der GNU GPL aus); Panorama- oder Stereokameras und ein Himmelsbild über ein anderes Programm; das Unreal-Engine-Plug-in (die Dateien werden geschrieben, das Plug-in, das sie öffnet, ist nicht veröffentlicht) | Unsere eigenen Engines Schnell und Path-Tracer; die Engine eines Add-ons ([das Bild mit einem anderen Programm zeichnen](topic:render-other-program)); ein Ordner im USD-, glTF- oder Unreal-Format aus der Engine-Liste, um ihn zu jedem Programm zu nehmen |
| Gestreute Pflanzen und Felsen in {{ui:Bild rendern…}} | Sie werden in der [Live-Ansicht](topic:live-view), ihren Panoramen, dem Betrachter und Videos angezeigt |

## Materialien und Farben

| Noch nicht | Stattdessen, heute |
|---|---|
| Eingaben außer Basisfarbe, Rauheit, Metallizität, Deckkraft, Normale und Emission, die sich über eine Fläche verändern, in Bildern hoher Qualität (sie nutzen ihren Mittelwert) | [Materialien mit Knoten erstellen](topic:shading): verbinden Sie sie trotzdem, die Ansicht zeigt die Veränderung |
| Verschiebung auf Drücken/Ziehen-Flächen | Machen Sie das Objekt für die Verschiebung zu einem Netz |
| Ihre eigenen Materialien aus der App in die Bibliothek teilen, und gepackte (ARM/ORM) oder EXR-Karten in einem importierten Textursatz | Behalten Sie sie in der Datei; importieren Sie die einzelnen Karten als PNG oder JPEG |
| Materialien der Datei in Live-TeamWork-Sitzungen (sie bleiben auf dem Computer, der sie erstellt hat) | Speichern Sie die Datei und teilen Sie sie |
| Aufkleber, die sich um gekrümmte Flächen biegen, Aufkleber im Rückgängig, oder das Bemalen der Texturen mehrerer Flächen gleichzeitig über eine Naht | Setzen Sie kleinere Aufkleber auf jeden Teil; bemalen Sie jede Seite einer Naht für sich |
| Backen auf Drücken/Ziehen-Flächen, Backen mehrerer Objekte in ein Bild, ein Käfig, den Sie von Hand formen, oder gebackenes Licht von Lampen | In ein Netz umwandeln und aufklappen; jedes Objekt backen; die Suchdistanz erhöhen; ein Bild rendern für das Lampenlicht |
| Rauheit, Metallizität oder Höhe malen, Malen mit Bildern (Stempel) und Texturmalen größer als 512 × 512 | Die Basisfarbe hier malen; andere Karten in einem Bildbearbeitungsprogramm erstellen und als Textursatz importieren |
| Texturen in Collada-, STL-, PLY-, 3MF-, IFC-, DWG- und DXF-Exporten sowie die Knotengraphen der eigenen Materialien der Datei in exportierten Modellen | Diese Formate erhalten die Farbe jedes Materials; glTF und OBJ führen importierte Texturen mit; exportieren Sie ein Material für sich als [MaterialX](topic:shading#materialx); [USD](topic:usd) behält das ganze Modell für ModelCraft |
| Texturen in Collada-Dateien | Sie werden beim Import gezählt und weggelassen; Texturen in `.skp`- und `.glb`-Dateien kommen herein |

## Dateien

| Noch nicht | Stattdessen, heute |
|---|---|
| SketchUp-Dateien speichern, sowie Text und Bemaßungen daraus | [Importieren](topic:import-sketchup-files) behält Flächen, Farben und Texturen; exportieren Sie Collada (`.dae`), um zurück zu SketchUp zu gehen |
| Bemaßungen und Hilfslinien in DWG- und DXF-Exporten | Fügen Sie sie nach dem Export im CAD-Programm hinzu |
| Punkte, Tabellen und Mehrfachführungen aus DWG und DXF | Sie werden gezählt und weggelassen; Text kommt als Einstrich-Schrift an, nicht in der Schrift der Zeichnung |
| Flächen, Netze, Tabellen und Mehrfachführungen aus DWG und DXF; Flächen von 3D-Volumenkörpern auf gezogenen, gelofteten oder anderen Freiformflächen | Sie werden ebenfalls gezählt und weggelassen (3D-Volumenkörper selbst kommen herein). Exportieren Sie diese Teile aus dem CAD-Programm als OBJ oder Collada und importieren Sie das |
| IFC-Typen, Eigenschaften oder Materialien | Der IFC-Export hat [Geschosse](topic:formats#ifc-ifc) und generische Elemente; fügen Sie den Rest in einem BIM-Programm hinzu |
| Ein Modell direkt an BimCraft senden | Exportieren Sie {{ui:IFC für BimCraft (.ifc)}} und öffnen Sie es in BimCraft |
| Lose Kanten in glTF und STL | Verwenden Sie OBJ oder Collada für Linienarbeit |
| glTF- und FBX-Materialien über die Basisfarbe hinaus (Metall, Rauheit, Normal-Maps, Glas, Klarlack, Sheen …) | Sie werden gelesen und aufgelistet; ModelCraft behält die Basisfarbe oder Textur. Bauen Sie den Look im [Shading-Arbeitsbereich](topic:shading) neu auf |
| glTF-Knochen, -Animationen und Morph-Targets | Skelettierte Modelle kommen stehend in Ruhe an; animieren Sie in der [Zeitleiste](topic:animation) |
| Farben und Teilenamen der Baugruppe aus STEP-Dateien | Teile kommen als Netze in ihrer echten Größe an; [malen](topic:paint) und benennen Sie sie nach dem Import |
| Unterteilungsobjekte (SubD), Text, Bemaßungen und Lichter aus `.3dm`-Dateien | Siehe [was weggelassen wird](topic:import-3dm-files#what-is-left-out-and-said); wandeln Sie SubD in dem Programm in Netze um, das die Datei erstellt hat |
| KTX2-Texturen und Materialvarianten in glTF | Exportieren Sie mit PNG- oder JPEG-Texturen; die Standardvariante wird verwendet |
| Schreiben von glTF-Instanzierung (EXT_mesh_gpu_instancing) | Komponenten werden einmal geschrieben und vielfach platziert, was jeder Betrachter liest |
| Alembic-Animation (jeder Abtastwert eines Caches), Alembic-Punkte und Kurven, Schreiben von Alembic | Der erste Abtastwert kommt herein; animieren Sie in der [Zeitleiste](topic:animation); schreiben Sie glTF, USD oder OBJ |
| Bump- und Normal-Maps in OBJ-Materialien | Nur das Farbbild (`map_Kd`) kommt herein |
| FBX-Knochen und -Animation, FBX-Texturen beim Export, FBX-6-Dateien | Skelettierte Modelle kommen in Ruhe an; die FBX, die Sie exportieren, trägt Farben, nicht Bilder: exportieren Sie glTF, um Texturen zu behalten; speichern Sie alte Dateien als FBX 2011 oder neuer |
| Collada-Skins, Morphs, Kameras, Lichter, Look-at- und Skew-Transformationen, externe Verweise | Beim Import weggelassen und in der Meldung gezählt |
| Sicherungsdateien | {{ui:Speichern unter}} ({{key:Mod+Shift+S}}) speichert eine weitere Kopie. Nach einem Absturz bietet ModelCraft Ihre nicht gespeicherte Arbeit wieder an („Ihre Arbeit wiederherstellen?“) |
| Cloud-Speicherung und Synchronisation zwischen Computern | Noch nicht verfügbar. Speichern Sie Dateien auf Ihrem Computer und kopieren Sie sie dorthin, wo Sie sie brauchen |

## 3D-Druck

| Noch nicht | Stattdessen, heute |
|---|---|
| Echte Slicer-Unterstützungen (Schnittstellen, Floß, das genaue Muster) | Die [Stützen-Vorschau](topic:print-tools#supports-preview) zeigt wo und etwa wie viel; die Vorschau Ihres Slicers zeigt die echten |
| Entwirren eines Bauteils, das durch sich selbst hindurchgeht, oder Kanten, an denen drei oder mehr Flächen zusammentreffen | [Reparieren](topic:print-tools#repair) listet sie mit ihrer Lage auf; verwenden Sie [Flächen schneiden](topic:intersect) und löschen Sie, was innen liegt |
| Füllmuster und ein Gitter in einem Hohlraum | [Aushöhlen](topic:print-tools#hollow) lässt es leer; Ihr Slicer fügt einem massiven Teil Füllung hinzu |
| Details, die zu klein für Ihre Düse sind (außer Wänden) | [Wandstärke](topic:print-tools#wall-thickness) findet dünne Wände; die Schichtvorschau Ihres Slicers zeigt den Rest |

## Leistung

Der Verlauf für Rückgängig hält für jeden Schritt eine Kopie des Modells (ein [Netz](topic:meshes) hält nur, was sich geändert hat), daher machen sehr große Importe von Drücken/Ziehen-Geometrie jede Bearbeitung langsamer. Halten Sie Importe schlank, und speichern und öffnen Sie neu, um den Verlauf zu leeren.

## Apps und Plattformen

- **Desktop:** ModelCraft läuft im Browser auf Mac, Windows und Linux und in CadCraft Studio, der Desktop-App mit allen acht Apps in einer Installation. Auf Android wird CadCraft Studio aus seiner APK auf getcadcraft.com/download installiert. Einen iPad- oder iPhone-Build gibt es noch nicht.
- **Touch:** Siehe [Orbit, Pan und Zoom](topic:orbit-pan-zoom) für die Fingergesten. Der Druck eines Stifts bestimmt den Pinsel in [Bildhauen](topic:sculpt); sonst werden Druck und Neigung des Stifts nicht genutzt.
- **Blätter:** ModelCraft [druckt eine Ansicht pro Seite](topic:export-model#print-the-view-or-save-it-as-a-pdf); es gibt keine Blattlayouts mit mehreren Ansichten oder einem Schriftfeld. Für maßstabsgetreue Zeichnungen exportieren Sie nach CadCraft-freundlichem DWG/DXF.
