---
title: Ein Modell für andere Programme exportieren
summary: Den richtigen Export wählen für Rendering, das Web, den 3D-Druck, BIM und BimCraft, und prüfen, was jeder behält.
keywords: drucken, 3mf, pdf, papier, bild, png, Bild, Screenshot, rendern, Ansicht speichern, exportieren, teilen, Rendering, gltf, glb, collada, dae, obj, stl, 3D-Druck, ifc, bim, bimcraft, senden, andere Software
from: 34f0a656
---

Der Export erstellt eine Kopie des Modells in einem anderen Format. Behalten Sie auch Ihre Datei `.modelcraft`: Sie ist die einzige Datei, die alles behält, und die einzige, die ModelCraft direkt öffnet.

## Exportieren

1. Speichern Sie zuerst ({{key:Mod+S}}), damit Ihre Arbeitsdatei sicher ist.
2. Klicken Sie in der Gruppe {{ui:Datei}} auf {{ui:Exportieren}}.
3. Wählen Sie das Format. Der Browser lädt es herunter, benannt wie das Modell.

Das ganze Modell wird exportiert. Um einen Teil zu exportieren, speichern Sie, löschen den Rest, exportieren und machen dann rückgängig oder öffnen die Datei erneut.

## Welches Format

| Sie möchten | Wählen Sie | Hinweise |
|---|---|---|
| Es in einem anderen 3D-Modellierer öffnen | {{ui:Collada (.dae)}} | Behält Gruppen, verschachtelte Gruppen, Komponenten (geteilt, nicht kopiert), Namen und Farben. Z nach oben, Meter. |
| Es in einem Animations- oder Spielprogramm verwenden | {{ui:FBX mit Farben (.fbx)}} | Namen, Verschachtelung, geteilte Komponenten, Normalen, Texturkoordinaten und eine Farbe je Anstrich, in der Einheit des Modells, Y nach oben. Bilder werden nicht geschrieben. |
| Es rendern oder in einem Visualisierungsprogramm verwenden | {{ui:OBJ (.obj)}} oder {{ui:glTF binary (.glb)}} | OBJ wird am weitesten gelesen; es schreibt jede Gruppenplatzierung als eigenes Objekt, hat aber keine Farben und keine geteilten Komponenten. glTF behält Komponenten und Farben. |
| Ins Web stellen, in eine Spiel-Engine oder in AR | {{ui:glTF binary (.glb)}} | Eine Datei mit allem darin. |
| In 3D drucken | {{ui:Auf 3D-Druck prüfen (STL oder 3MF)…}} | Prüft, ob das Modell geschlossen ist und richtig herum zeigt, und schreibt dann STL oder 3MF in Millimetern. Siehe [Ein Modell für den 3D-Druck vorbereiten](topic:print-3d). {{ui:STL für den Druck (.stl, Millimeter)}} schreibt das ganze Modell ohne Prüfung. |
| In BimCraft oder einem anderen BIM-Programm öffnen | {{ui:IFC für BimCraft (.ifc)}} oder {{ui:IFC 4.3 für BimCraft (.ifc)}} | Jede oberste Gruppe oder Komponente wird ein Gebäudeelement. Das erste schreibt IFC4; das zweite schreibt dieselbe Datei als IFC 4.3: sie wird zuerst als IFC4 geschrieben und dann auf 4.3 umgestellt, wobei jeder Wert gegen das 4.3-Schema geprüft wird. Die Statusleiste sagt, wie viele Hinweise die Umstellung hatte. |

Die Statusleiste bestätigt jeden Export, zum Beispiel „House.stl exportiert (Millimeter).“ oder „House.dae exportiert (Collada 1.4.1, Z nach oben, Meter; Komponenten bleiben geteilt).“

## Vor dem Export

- **Gruppieren Sie Ihre Objekte.** Collada, glTF und IFC behalten Gruppen und Komponenten als eigene Objekte. Lose Geometrie geht als ein Klumpen hinaus; in IFC wird sie zu einem Element namens „Lose Geometrie“.
- **Benennen Sie sie.** Gruppen- und Komponentennamen gehen in Collada und IFC ein: eine Wand namens „Nordwand“ kommt als „Nordwand“ an.
- **Prüfen Sie die Flächenrichtung.** Flächen, die außen blaugrau erscheinen, zeigen im Export nach innen. Korrigieren Sie sie mit {{ui:Fläche umkehren}} (siehe [Löschen und aufräumen](topic:erase#a-face-facing-the-wrong-way)).
- **Für den Druck** machen Sie die Teile zu geschlossenen Volumenkörpern: wählen Sie jede Gruppe und prüfen Sie, dass {{ui:Objektinfo}} „Volumenkörper: Ja“ sagt. Skalieren Sie das Modell dann auf die gedruckte Größe oder skalieren Sie es in der Software des Druckers.

## Ein Modell an BimCraft senden

1. Machen Sie jeden Gebäudeteil zu einer Gruppe oder Komponente und benennen Sie ihn.
2. Wählen Sie {{ui:Exportieren}}, dann {{ui:IFC für BimCraft (.ifc)}} (IFC4) oder {{ui:IFC 4.3 für BimCraft (.ifc)}}.
3. Öffnen Sie die heruntergeladene Datei `.ifc` in BimCraft.

Für Konzeptvolumen verwenden Sie stattdessen {{ui:Exportieren}} › {{ui:Baukörper an BimCraft…}}: jede Gruppe geht als Baukörper-Option mit Geschossen, Geschossflächen und Volumen. Siehe [Baukörper an BimCraft senden](topic:massing-to-bimcraft).

Der einfache IFC-Export hat keine direkte Verbindung zwischen den beiden Apps. Die IFC hat ein Geschoss, und jedes Element ist ein generisches Gebäudeelement-Proxy ohne Typ oder Eigenschaften: sie trägt nur Form und Namen. Geschlossene Gruppen werden zu Volumenkörpern; offene zu Flächen.

## Linien ohne Flächen

Kanten, die zu keiner Fläche gehören (führungsähnliche Linien, ein importierter Lageplan), gehen in OBJ und Collada als Linien. glTF und STL haben dafür keinen Platz und lassen sie weg. Hilfslinien und Szenen werden in kein Format exportiert.

## Die Ansicht als Bild speichern

{{ui:Exportieren}} › {{ui:Bild der Ansicht (.png)}} speichert genau das, was die 3D-Ansicht zeigt, in ihrer Größe auf dem Bildschirm. {{ui:Bild in doppelter Größe (.png)}} speichert es doppelt so breit und doppelt so hoch (für den Druck oder eine scharfe Folie), wobei Bemaßungen und Markierungen in dieser Größe neu gezeichnet werden statt gestreckt.

Für ein Bild, das nach Tageslicht aussieht (Himmel, Sonne, weiche Schatten, Glas), verwenden Sie stattdessen {{ui:Exportieren}} › {{ui:Bild rendern…}}: siehe [Ein Bild rendern](topic:render).

Für ein sauberes Bild schalten Sie zuerst die [Präsentationsansicht](topic:styles-shadows#presentation-view) ({{key:Shift+P}}) ein: Achsen, Hilfslinien, Schnittumrisse und die Auswahl bleiben weg. Richten Sie Kamera, Stil und Schatten so ein, wie Sie möchten, oder gehen Sie zu einer [Szene](topic:scenes). Um einen bewegten Film Ihrer Szenen zu speichern, verwenden Sie {{ui:Animation exportieren}} im Bereich {{ui:Szenen}}.

## Die Ansicht drucken oder als PDF speichern

- {{ui:Exportieren}} › {{ui:PDF der Ansicht (.pdf)}} speichert eine einseitige PDF: die Ansicht mit doppelter Bildschirmgröße, mit ihren Bemaßungen, auf einer A4-Seite (Letter, wenn das Modell in Fuß und Zoll ist), im Querformat, mit einer Linie darunter, die Dateinamen, Datum und Einheit angibt.
- {{ui:Exportieren}} › {{ui:Ansicht drucken…}} legt dieselbe Seite in den Druckdialog Ihres Browsers. Wählen Sie einen Drucker oder „Als PDF speichern“.

Die Seite zeigt die Ansicht, wie sie ist: bei einer perspektivischen Ansicht gibt es keinen Maßstab. Für eine maßstabsgetreue Zeichnung schalten Sie {{ui:Perspektive}} aus und blicken von {{ui:Oben}} oder {{ui:Vorne}}, und fügen Sie [Bemaßungen](topic:dimensions) für die wichtigen Maße hinzu. Die [Präsentationsansicht](topic:styles-shadows#presentation-view) lässt Achsen, Hilfslinien und die Auswahl weg; Bemaßungen bleiben.
