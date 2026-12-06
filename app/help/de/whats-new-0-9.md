---
title: Neues in 0.9 (früher)
summary: Druckstufe mit eigenem Slicer und Senden über USB, Klipper, OctoPrint und PrusaLink, Harz-Slicing und Dateierweiterungen, Materialfluss, Digitaler Zwilling und Fabrikhalle als Erweiterungen, NURBS-Verrundungen, Verdickung und Scananpassung, AR vor Ort und zehn Bogenmethoden.
keywords: Neues in 0.9, früheres Release, Neues, Versionshinweise, Changelog, 0.9, Druckstufe, 3D-Druck, an 3D-Drucker senden, Slicer, CadCraft Basic, gcode, USB, Klipper, Moonraker, OctoPrint, PrusaLink, Kiri Moto, PrusaSlicer, OrcaSlicer, Bambu, Harz, Harzdruck, Goo, SL1, CTB, Anycubic, Belichtungstest, Materialfluss, Digitaler Zwilling, Fabrikhalle, SPS, Förderband, NURBS, Verrundung, Verdicken, Scananpassung, AR, vor Ort, Bogenmethoden, Einheiten, Änderungen, 0.8, 0.8.1, Version, neue Funktionen, Render-Engine, Engine, Öffnen in, USD, glTF, Unreal, Add-on-Engine, NURBS, Flächen, Loft, Sweep, Stetigkeit, G0, G1, G2, Zebra, STEP, IGES, Szene beschreiben, Szene, Wetter, Tageszeit, Jahreszeit, Assistent, Material aus einem Foto, Foto, Skizzenfoto, Möblieren, Möblieren eines Raums, schräg, schräger Schnitt, Teilen, Druckprüfung, Probleme, Eigenschaftenraster, Lampen, Sprachen, Eingabegeräte, Werkzeugleisten-Reihen, DWG, live
from: ae2560ea
---

Das ist, was sich in ModelCraft 0.9 gegenüber 0.8.1 geändert hat. ModelCraft erreicht jetzt den Drucker und die Fertigungshalle: Sie können Dinge auf ein Druckbett legen und senden, ohne zu exportieren, für Filament oder Harz slicen und eine Materialfluss-Linie planen. Das ist CadCraft Studio 0.9 und seine acht Apps; die meisten der neuen Funktionen unten sind Erweiterungen.

## Neu

### 3D-Druck

- **Druckstufe.** Klicken Sie in der Werkzeugleiste auf {{ui:Druckstufe}}. Fügen Sie Elemente der Bibliothek zum Druckbett des Druckers hinzu, ordnen Sie sie an, sehen Sie die geslicten Schichten durch und drücken Sie {{ui:An 3D-Drucker senden}}, ohne eine STL exportieren zu müssen. Sie gehört zur Erweiterung 3D-Druck, die eingeschaltet ist und wie jede Erweiterung entfernt werden kann. Siehe [Dinge auf das Druckbett legen und an einen Drucker senden](topic:print-stage).
- **Unser eigener Filament-Slicer.** {{ui:CadCraft Basic (enthalten, am schnellsten)}} ist der Slicer in der Liste **Slicer** der Karte: Wände, Außenhaut, Füllung, Stützen und ein Skirt, auf einem Hintergrund-Worker, damit die Seite bedienbar bleibt. {{ui:Schichten anzeigen}} mit dem Schieberegler **Schicht** zeigt die Schichten, bevor Sie senden. Druckerprofile wie die Stile Ender-3 und Prusa MK4 bringen ihren eigenen Start-G-Code mit.
- **Senden.** Über USB (Chrome oder Edge auf einem Computer, mit offener Seite) oder an Klipper (Moonraker), OctoPrint oder PrusaLink in Ihrem Netz. Nichts verbindet sich oder sendet ohne einen Klick, und beim Senden wird zuerst nachgefragt.
- **Andere Slicer.** Kiri:Moto, PrusaSlicer und OrcaSlicer sind jeweils eigene Erweiterungen, standardmäßig aus; fügen Sie sie über die Karte oder über {{ui:Einstellungen}} › {{ui:Erweiterungen}} hinzu. PrusaSlicer und OrcaSlicer verwenden Ihre eigene installierte Kopie aus CadCraft Studio. Die Erweiterung für Bambu-Lab-Drucker slicet mit Ihrem OrcaSlicer und dessen P2S-Profilen und braucht Studio auf einem Computer.
- **Harzdruck.** Die Harz-Erweiterungen (standardmäßig aus) erstellen Schichtbilder für den Bildschirm Ihres Druckers, mit Aushöhlung und Entlüftungslöchern, einem Floß und Stützen, einer Schichtvorschau sowie Zeit, Harz und Kosten. Dateiformat-Erweiterungen schreiben Elegoo GOO, SL1, Chitubox (CBDDLP und CTB 2 bis 5) und Anycubic (PWMX und PWS). Ein Harz-Belichtungstest erstellt eine Leiter mit fünf Belichtungen. Siehe [Für einen Harzdrucker slicen](topic:resin-printing).
- **Unverändert.** {{ui:Exportieren}} › {{ui:Auf 3D-Druck prüfen (STL oder 3MF)…}}, die Drucktools und Zum Drucken teilen funktionieren wie in 0.8. Siehe [Ein Modell für den 3D-Druck vorbereiten](topic:print-3d).

### Materialfluss, Digitaler Zwilling und Fabrikhalle

Diese drei sind Erweiterungen, aus, bis Sie sie in {{ui:Einstellungen}} › {{ui:Erweiterungen}} einschalten, und jede hat ihre eigene Hilfe, sobald sie an ist.

- **Materialfluss.** Ein Feld namens Materialfluss legt Förderbänder, Stationen, Puffer und FTF-Wege in der 3D-Ansicht an, führt eine Simulation mit Startwert aus, spielt sie ab und zeigt Durchsatz, Durchlaufzeiten und Warteschlangen, mit Ergebnissen als CSV gespeichert. Aufträge können aus einer CSV-Datei kommen. Roboterzellen lassen sich prüfen und exportieren. Die SPS-Verbindung hat einen weichen Modus und einen echten Modus über Modbus TCP, der nur in CadCraft Studio funktioniert.
- **Digitaler Zwilling.** Liest das Layout des Materialflusses und führt darauf eine weiche SPS aus, mit Störungen, die Sie erzwingen können, Lagertests, einem Layoutvergleich und einer Stückliste.
- **Fabrikhalle.** Macht aus den Stationen Maschinen und Zellen, liest sie live oder aus einem Simulator, und führt eine Auftragswarteschlange und eine einfache OEE. Sie liest nur: Dieser Build kann in keine Maschine oder SPS schreiben.

### Flächen, Modelle und Zeichnen

- **Verrundungen, Verdicken und Booleans bei NURBS.** Das Feld {{ui:Flächen}} hat {{ui:Verrundung zwischen Flächen}}, {{ui:Verrundung mehrerer Kanten}}, {{ui:In einen Volumenkörper verdicken}} sowie Vereinigen, Abziehen und Schnittmenge, jeweils mit ihrer gemessenen Abweichung. Siehe [Freiformflächen (NURBS)](topic:nurbs-surfaces).
- **Flächen an einen Scan anpassen.** Wählen Sie ein gescanntes Netz und verwenden Sie {{ui:Flächen an den Scan anpassen}} in der Gruppe **Scan**, dann {{ui:Die Flächen zu einem Volumenkörper verbinden}}. Es ist eine erste Anpassung, kein vollständiges Reverse-Engineering-Paket.
- **Eine Live-Verbindung von einem .3dm-Modellierer.** Einseitig, von Rhino 8 oder Grasshopper, und sie braucht CadCraft Studio auf demselben Computer. Siehe [Ein .3dm-Modell live halten](topic:live-3dm-link).
- **Das Modell vor Ort sehen.** {{ui:Auf der Baustelle ansehen (AR, Telefon)}} im Menü {{ui:Ansichten}} funktioniert auf einem Android-Telefon mit Chrome. Siehe [Das Modell vor Ort mit einem Android-Telefon sehen (AR)](topic:ar-on-site).
- **Bogenmethoden.** Die Auswahlliste {{ui:Bogenmethoden}} bietet zehn Arten, einen Bogen zu zeichnen, darunter {{ui:3-Punkt}} und {{ui:Start, Mitte, Ende}}.
- **Mehr Einheiten.** Gewichte (kg, lb, t, ton) und Temperaturen (Grad C, F, K und R) werden erkannt, wo Sie Werte mit Einheiten eintippen.

## In jeder App

- **Tooltips.** Hinweistexte auf Schaltflächen und abgeschnittene Beschriftungen sind ein Bootstrap-Tooltip.
- **Schließbarer Starthinweis.** Die Hinweiskarte auf einer leeren Zeichenfläche hat ein kleines Schließen-x. Sie bleibt geschlossen, und die Befehlspalette kann sie wieder anzeigen.
- **Scrollende Reiterleisten.** Die Reiterleiste eines Felds, die nicht passt, scrollt, statt abgeschnitten zu werden.
- **Reitertitel.** Mit einem geöffneten Dokument beginnt der Browser-Reiter mit dem Namen des Dokuments, dann ModelCraft und CadCraft. Ein Punkt steht davor, solange es nicht gespeichert ist.
- **Layout.** {{ui:Einstellungen}} › {{ui:Allgemein}} › Layout enthält die Layouts in einer Auswahlliste, mit einer Option, ein Layout nur für diese App zu verwenden, und einer Schaltfläche, um das Layout zurückzusetzen.
- **Sprachen.** Die Sprachliste in den Einstellungen folgt den Sprachdateien, die der Build enthält. Andere Sprachen als Englisch sind maschinelle Entwürfe.
- **Live und Bibliothek.** Live TeamWork zeigt Live-Cursor und Namen, und Bibliothekssammlungen geben jeder App eine Standardsammlung.

## Behoben

- {{ui:Abspielen}} wird zu {{ui:Pause}}, während eine Animation läuft, und {{key:Space}} spielt und pausiert die Zeitleiste, solange sie offen ist.
- Das Standbild-Rendering fällt auf WebGL zurück, wenn die Grafikkarte den Pfadverfolger nicht starten kann. Die Live-Render-Ansicht zeigt den Fehler möglicherweise noch; das wurde nicht auf einem Windows-Rechner mit diesem Treiber geprüft.
- Die echte Betriebsart des Materialflusses verbindet sich wieder, nachdem eine Verbindung bei SPS-Ausnahmeantworten beendet wurde.

## Ehrliche Grenzen

- Nichts wurde auf einem echten Drucker gedruckt: weder mit Filament noch mit Harz, noch über Bambu Connect. Harzdateien wurden nur von den eigenen Lesern von CadCraft zurückgelesen.
- Der digitale Zwilling und die Fabrikhalle wurden nur gegen Simulatoren und bekannte Ergebnisse getestet, ohne echte SPS, Linie oder echtes Protokoll. Sie sind Prüfhilfen, keine Sicherheitsvalidierung. Die Physik deckt nur Quader ab, bis zu acht Lasten.
- Die Rhino- und Grasshopper-Verbindung wurde nie in den echten Programmen ausgeführt.
- Nicht-englische Sprachen sind maschinelle Entwürfe.

## Früher: 0.8 und 0.8.1

Das ist, was sich in ModelCraft 0.8 (2026-11-01) und 0.8.1 (2026-11-02) gegenüber 0.7 geändert hat. Der Dialog {{ui:Ein Bild rendern…}} kann die Szene jetzt an ein anderes Programm senden, das Feld Flächen erstellt glatte Freiformflächen, und ein verbundener Assistent kann eine ganze Szene aus einem Satz einrichten.

### Neu

**Rendern**

- **Eine Engine-Auswahl.** {{ui:Ein Bild rendern…}} hat eine Liste **Engine** über Modus. Unsere eigenen zwei Engines, Schnell und der Pfadverfolger, sind der Standard und funktionieren überall. Andere Einträge speichern die Szene als Paket (das Modell als USD-Datei, dazu eine Einstellungsdatei mit den genauen Materialwerten, den eingeschalteten Lampen, der Sonne, dem Himmel, der Belichtung und der Kamera), um sie in ein anderes Programm mitzunehmen. Ein Bild, das ein anderes Programm gezeichnet hat, sagt, welches Programm und welche Version es erstellt hat. Siehe [Wählen, welches Programm das Bild zeichnet](topic:render-engines).
- **In einem anderen Programm öffnen.** Die Liste Engine kann die Szene als USD-Datei, als glTF-Datei (`.glb`) oder als Unreal-Projektordner (`.zip`) speichern, im Browser und in CadCraft Studio. In Studio kann sie außerdem usdview oder das eigene Programm des Computers für die Datei starten. Siehe [Die Szene in einem anderen Programm öffnen](topic:render-open-in).
- **Aus Studio an eine Spiel-Engine senden.** Studio schreibt die Szene in ein Unreal-Engine-Projekt und hält sie bei jedem Senden synchron, nur in einer Richtung. Ihre eigenen Änderungen liegen in einer Ebene, die CadCraft nie schreibt. Siehe [Die Szene an eine Spiel-Engine senden](topic:render-unreal).
- **Engines aus Erweiterungen.** Eine Erweiterung kann der Liste eine Engine hinzufügen. Eine in JavaScript geschriebene zeichnet im Browser und in Studio; eine, die ein Programm ausführt, braucht Ihr Ja in Studio. Siehe [Das Bild mit einem anderen Programm zeichnen](topic:render-other-program) und [Eine Render-Engine mit einer Erweiterung hinzufügen](topic:render-engine-addons).
- **Die Szene beschreiben.** Sagen Sie Ihrem verbundenen Assistenten „Dämmerung, leichter Regen, Herbstbäume, Menschen auf dem Platz“, und ModelCraft richtet es in einem Schritt ein: Die Sonne wandert zu Datum und Uhrzeit, damit die Schatten folgen, der Himmel ändert sich, nasse Flächen erscheinen, und Bäume und Menschen werden als echte Objekte auf Tags platziert, die Sie ausblenden, verschieben oder löschen können. Tageszeit, Datum oder Jahreszeit und Wetter (klar, bedeckt, Nebel, leichter Regen, Regen, Sturm) funktionieren auch für sich allein, und eine spätere Anfrage ändert dieselbe Szene. Nebel erscheint im Bild in hoher Qualität auf der Grafikkarte; die anderen Engines zeigen den Himmel, das Licht und die nassen Flächen. Regen wird nicht als fallende Streifen gezeichnet.

**Materialien**

- **Ein Material aus einem Foto.** Geben Sie ModelCraft ein Foto einer Fläche (eine Wand, ein Boden, Stein), und es macht ein kachelbares Material: Die Beleuchtung über das Foto wird geglättet, die Ränder werden zum Anschluss gebracht, und eine Farbmap, eine Rauheitsmap und eine Normalmap werden aus dem Bild berechnet. Es ist reine Bildverarbeitung Ihres eigenen Bildes, ohne trainiertes Modell. Die Rauheit ist eine Schätzung. Ein flaches, quadratisches, gerade aufgenommenes Foto ergibt die beste Kachel; ein starkes Muster wie Ziegel kann an der Naht einen weichen Geisterschatten zeigen, wo der Übergang überblendet wird.

**Flächen**

- **Freiformflächen.** Das Feld {{ui:Flächen}} erstellt NURBS-Kurven und ungetrimmte Flächen: Kurven durch Punkte, Loft, Regelfläche, Extrusion, Rotation, Sweeps entlang einer oder zweier Schienen, Flächen aus einem Kurvennetz, Flicken aus vier Kanten, Anpassen und Mischen. Jede gemeinsame Kante wird als G0, G1 oder G2 gemessen (Lücke, Winkel, Krümmungssprung) an den exakten Flächen, und eine Kante, die schlechter ist als gewünscht, erscheint im Feld Probleme mit einer Korrektur **Anpassen**. Zebrastreifen und Krümmungsfarben werden aus den exakten Flächen gezeichnet. STEP- und IGES-Dateien gehen hinaus und kommen herein. Siehe [Freiformflächen (NURBS)](topic:nurbs-surfaces).

**Gelände und Räume**

- **Ein Skizzenfoto auf den Boden.** {{ui:Datei}} › {{ui:Skizzenfoto importieren…}} macht aus einem Handyfoto einer Handskizze Kanten auf dem Boden im Maßstab, den Sie angeben: eine Gruppe, mit einem Tag für jede Stiftfarbe. Das Papier wird auf Ihrem Computer gefunden und gerade gerichtet, und nichts wird irgendwohin gesendet. Siehe [Auf einem Lageplan modellieren](topic:site-plan).
- **Einen Raum möblieren.** Wählen Sie einen Boden und verwenden Sie {{ui:Organisieren}} › {{ui:Raum möblieren…}}. Möbel für Schlafzimmer, Wohnzimmer, Esszimmer, Küche, Bad oder Büro werden nach Regeln platziert, an den Wänden und frei von Türen und Fenstern, in einer Gruppe, die Sie in einem Schritt entfernen können. Es ist ein Standardlayout zur Prüfung, kein Entwurf. Siehe [Starter-Bibliothek](topic:starter).

**3D-Druck**

- **Schräge Schnitte.** Zum Drucken teilen kann seine Schnitte um bis zu 60 Grad neigen, was den Teilen mehr Klebefläche gibt. Verbinder stehen rechtwinklig zum Schnitt. Siehe [Ein Modell zum Drucken teilen](topic:print-split).
- **Die Druckprüfung in Probleme.** Die Ergebnisse der 3D-Druckprüfung erscheinen im Feld Probleme mit Markierungen am Modell, und Reparieren behebt sie von dort aus. Siehe [Stützen, Wandstärke, Aushöhlen und Reparatur](topic:print-tools).

**In jeder App**

- **Sprachen.** Hilfe und Apps gibt es in 54 Sprachen. Zehn sind neu: Litauisch, Lettisch, Bosnisch, Marathi, Telugu, Albanisch, Afrikaans, Filipino, Suaheli und Usbekisch. Andere Sprachen als Englisch sind maschinelle Entwürfe, bis ein Muttersprachler sie gelesen hat, und Hilfethemen können noch auf Englisch sein.
- **Eingabegeräte.** Ein Trackpad, ein Stift, eine 3D-Maus, ein Spielcontroller und MIDI-Geräte können die Apps steuern, für alle oder für eine.
- **Werkzeugleisten-Reihen.** {{ui:Einstellungen}} › {{ui:Allgemein}} › Werkzeugleisten-Reihen stellt Umbruch (wie bisher), 2 Reihen oder 1 Reihe ein. Eine Leiste, die nicht passt, scrollt seitlich, statt Platz von der Zeichnung zu nehmen. Umbruch bleibt der Standard.
- **Eigenschaftenraster.** Die Lampenfelder von ModelCraft nutzen das gemeinsame Raster: einklappbare Kategorien, Beschriftungs- und Wertspalten und die Dichte Kompakt. Getippte Rechnungen wie `2*450` funktionieren weiter.
- **Probleme.** Das Feld Probleme (die Warnschaltfläche in der App-Leiste) wird von allen Apps genutzt. In ModelCraft enthält es die Druckprüfung und die Warnungen zur Flächenkontinuität.
- **Live.** Eine Live-TeamWork-Sitzung zeigt, wer wo ist. Siehe [Gemeinsam mit Live TeamWork modellieren](topic:work-live).
- **Erweiterungen.** Erweiterungen können Render-Engines hinzufügen, wie oben.
- **Ihre KI verbinden.** Der Werkzeugvertrag und die Prüfungen der acht Apps bestehen, mit 454 Werkzeugen insgesamt. Eine Ein-Klick-Verbindung in Studio, ein gehosteter Connector für Browser-Assistenten, Ihr eigener Schlüssel in Studio und ein veröffentlichtes Paket sind nicht zugesagt. Die Apps enthalten keine eigene KI. Siehe [ModelCraft mit KI-Assistenten verwenden](topic:use-with-ai-assistants).

### Behoben in 0.8.1

- **Abschnitt der DWG-Klassen.** Der Abschnitt der Klassen einer DWG-Datei wurde als falscher Typ gelesen, was die Datei beim Import beschädigen konnte. Er wird jetzt richtig gelesen, in ModelCraft und in den anderen Apps, die DWG lesen.
- **Tablets im Hochformat.** Überschüssige Rasterhöhe geht an die Zeichenfläche, und das Blattlayout beginnt bei 760 Pixel Breite oder weniger. Das Stylesheet von ModelCraft hat die Änderung ebenfalls.
- **Sprache in Studio.** CadCraft Studio und die verpackten Ausgaben können während des Laufs die Sprache wechseln; vorher waren sie nur auf Englisch. Das wurde noch nicht auf jeder Plattform getestet: Sagen Sie uns Bescheid, wenn sich die Sprache nicht ändert.

### Noch nicht in dieser Version

- **Nicht code-signiert.** Windows zeigt möglicherweise SmartScreen: Wählen Sie {{ui:Weitere Informationen}} und dann {{ui:Trotzdem ausführen}}. Auf einem Mac klicken Sie mit der rechten Maustaste und wählen {{ui:Öffnen}}. Store-Builds sind auf Eis gelegt, und der Build für iPad und iPhone wurde nicht für 0.8.1 neu erstellt.
- Ein anderes Programm, das das Bild ohne eine Render-Engine-Erweiterung zeichnet, Panorama- oder Stereokameras und ein Himmelsbild über ein anderes Programm sind noch nicht vorhanden, und das Plug-in, das die Unreal-Bühne öffnet, fehlt ebenfalls. Die Dateien werden geschrieben; das Plug-in ist nicht veröffentlicht und wurde noch nicht in Unreal ausgeführt.
- Freiformflächen: G3 und Klasse A werden nicht gemessen oder beansprucht, und Trimmen und Volumenkörper kommen später.
- Bilder aus anderen Programmen sind nicht Pixel für Pixel wie unsere: Nur Kamera, Sonne, Lampen und Belichtung stimmen überein.
- Die Korrektur in 0.8.1 für den Sprachwechsel in Studio ist nicht auf jeder Plattform getestet.

Alles andere steht unter [Noch nicht gebaut](topic:not-built-yet). Für die vorherige Version siehe [Neues in 0.7](topic:whats-new-0-7).
