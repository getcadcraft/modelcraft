---
title: Der ModelCraft-Bildschirm
summary: Ein Rundgang durch die Werkzeugleiste, die Felder auf jeder Seite, die 3D-Ansicht und die Statusleiste, mit ihren Namen auf dem Bildschirm.
keywords: Bildschirm, Layout, Werkzeugleiste, Felder, Gliederung, Objektinfo, Stil, Szenen, Statusleiste, Wertfeld, Einheiten, Oberfläche, Rundgang
from: a4012c9c
---

Von oben nach unten: die App-Leiste, die Werkzeugleiste, die drei Spalten (linke Felder, 3D-Ansicht, rechte Felder) und die Statusleiste.

## Die App-Leiste

Die schmale Leiste ganz oben gehört zu jeder CadCraft-App. Sie hat den App-Namen und die Version, {{ui:Über ModelCraft}}, die Schaltfläche für den Bildschirmmodus und den Schalter {{ui:Papier}} / {{ui:Modell}}.

- {{ui:Papier}} ist das helle Design und {{ui:Modell}} das dunkle. Die 3D-Ansicht ändert ihre Farben entsprechend; Ihr Modell ändert sich nicht.
- Die Schaltfläche für den Bildschirmmodus (sie heißt zuerst {{ui:Vollbild}}) und {{key:Ctrl+Shift+F}} wechseln durch drei Modi: normal, Vollbild und Vollbild mit ausgeblendeten Leisten. Sind die Leisten ausgeblendet, zeigen Sie an den oberen Rand des Bildschirms (oder tippen Sie darauf), um sie zurückzuholen. {{key:Esc}} verlässt das Vollbild.

:::note
{{key:Ctrl+Shift+F}} verwendet auf jedem Computer die Steuerungstaste, auch auf einem Mac. Auf dem iPhone, wo Browser kein Vollbild haben, blendet die Schaltfläche die Leisten nur aus und ein.
:::

## Die Werkzeugleiste

Die Werkzeugleiste ist in beschriftete Gruppen geteilt. Fahren Sie mit dem Zeiger über eine Schaltfläche, um ihren Namen und ihre Taste zu sehen.

{{ui:Datei}}, {{ui:Bearbeiten}} und {{ui:Kamera}} kommen zuerst, dann die Liste {{ui:Arbeitsbereich}}, dann die Werkzeuge des Arbeitsbereichs, in dem Sie sind; die Tabelle unten ist die von Modell. In einem Layout mit Werkzeugreihen, einer Werkzeugkiste oder Werkzeugsätzen hat die Gruppe {{ui:Arbeitsbereich}} für jeden Arbeitsbereich eine Schaltfläche. Die Liste {{ui:Arbeitsbereich}} bestimmt, wofür die Werkzeugleiste und das rechte Feld gedacht sind: {{ui:Modell}} (Modellieren mit Drücken/Ziehen, der Rundgang unten), {{ui:Netz}} ([ein Netz bearbeiten](topic:mesh-edit)), {{ui:Kurve}} ([Kurvenobjekte](topic:curves)), {{ui:UV}} ([UVs anordnen](topic:uv)), {{ui:Bildhauen}} ([bildhauern](topic:sculpt)), {{ui:Schattierung}} ([Materialien mit Knoten](topic:shading)), {{ui:Animieren}} ([animieren](topic:animate)) und {{ui:Rendern}} ([in der Ansicht rendern](topic:render#render-in-the-view)).

| Gruppe | Schaltflächen |
| --- | --- |
| Datei | {{ui:Neu}}, {{ui:Öffnen}}, {{ui:Speichern}}, {{ui:Importieren}}, {{ui:Exportieren}} (ein Menü mit Formaten) |
| Zeichnen | {{ui:Linie}} ({{key:L}}), {{ui:Rechteck}} ({{key:R}}), {{ui:Kreis}} ({{key:C}}), {{ui:Vieleck}} ({{key:N}}) |
| Ändern | {{ui:Wählen}} ({{key:Space}}), {{ui:Drücken/Ziehen}} ({{key:P}}), {{ui:Verschieben}} ({{key:M}}), {{ui:Drehen}} ({{key:Q}}), {{ui:Skalieren}} ({{key:S}}), {{ui:Radierer}} ({{key:E}}), {{ui:Maßband}} ({{key:T}}) |
| Organisieren | {{ui:Komponente}} ({{key:G}}), {{ui:Gruppe}} ({{key:Shift+G}}), {{ui:Auflösen}} |
| Bearbeiten | {{ui:Rückgängig}} ({{key:Mod+Z}}), {{ui:Wiederholen}} ({{key:Mod+Y}}), {{ui:Kopieren}} ({{key:Mod+C}}), {{ui:Einfügen}} ({{key:Mod+V}}), {{ui:Mehr}} (ein Menü: ausschneiden, kopieren, einfügen, an Ort einfügen {{key:Mod+Shift+V}}, duplizieren {{key:Mod+D}}, löschen, alles wählen, nichts wählen, und der Tastenstil) |
| Kamera | {{ui:Orbit}} ({{key:O}}), {{ui:Pan}} ({{key:H}}), {{ui:Zoom}} ({{key:Z}}), {{ui:Grenzen}} ({{key:Shift+Z}}), {{ui:Ansichten}} (ein Menü) |

Die gezeigten Tasten sind die für Drücken/Ziehen; mit dem gewählten Modellierer-Stil in den [Einstellungen von ModelCraft](topic:settings) zeigen die Tooltips stattdessen diese Tasten. Das Werkzeug, das Sie verwenden, ist gedrückt dargestellt. Auf einem schmalen Bildschirm scrollt die Werkzeugleiste seitlich.

Das Menü {{ui:Ansichten}} hat {{ui:Iso}}, {{ui:Oben}}, {{ui:Vorne}}, {{ui:Rechts}}, {{ui:Hinten}}, {{ui:Links}} und {{ui:Unten}}, jeweils auf das Modell eingepasst, sowie {{ui:Perspektive}}, die zwischen Perspektive und Parallelprojektion umschaltet.

## Die 3D-Ansicht

Die Mitte des Bildschirms. Die roten, grünen und blauen Linien sind die Achsen: Rot und Grün liegen auf dem Boden, Blau zeigt nach oben, und **Norden ist die grüne Achse**. Wo sie sich treffen, ist der Ursprung.

- Zu Beginn zeigt eine Karte mit dem Titel „Modellieren beginnen“ die ersten Tasten. Sie verschwindet, wenn Sie ein Zeichenwerkzeug wählen oder in die Ansicht klicken.
- Während ein Werkzeug arbeitet, zeigt die Ansicht **Einrastmarkierungen**: kleine farbige Formen, wo der Zeiger einrastet (ein grüner Kreis an einem Endpunkt, ein türkisfarbener an einem Mittelpunkt, ein rotes Quadrat auf einer Kante, eine blaue Raute auf einer Fläche). Siehe [Einrasten und Ausrichten](topic:inference).
- Gewählte Dinge werden blau. Eine Fläche, die man von hinten sieht, ist blaugrau.
- Wenn Sie eine Gruppe zum Bearbeiten öffnen, verblasst alles außerhalb von ihr, und die Achsen wechseln zu den eigenen Achsen der Gruppe.
- Hat ein Modell Szenen, erscheint oben in der Ansicht eine Reihe von Szenen-Reitern.
- Ziehen Sie eine Datei irgendwo auf die Ansicht, um sie zu öffnen oder zu importieren.

## Die linken Felder

**{{ui:Gliederung}}** listet die Gruppen und Komponenten des Modells auf, verschachtelt so, wie sie im Modell verschachtelt sind. Eine Komponente, die mehr als einmal verwendet wird, zeigt, wie oft, etwa „Fenster (4)“.

- Klicken Sie auf einen Namen, um ihn zu wählen. Doppelklicken Sie, um ihn zum Bearbeiten zu öffnen.
- **Nach Namen suchen** (sichtbar, sobald es zwei oder mehr Gruppen gibt) behält nur die Zeilen, deren Name passt, mit den Gruppen, in denen sie liegen. {{key:Esc}} leert es.
- Das **Auge** am Ende einer Zeile blendet diese Gruppe oder Komponente ein oder aus (wie {{ui:Bearbeiten}} › {{ui:Mehr}} › {{ui:Ausblenden}} es tut). Ein Tag-Symbol bedeutet, dass sie durch ihr [Tag](topic:tags) ausgeblendet ist.
- **Direkt umbenennen:** Klicken Sie auf eine Zeile, drücken Sie {{key:F2}}, tippen Sie und drücken Sie {{key:Enter}} ({{key:Esc}} behält den alten Namen).
- **Ziehen Sie eine Zeile** auf die Mitte der Zeile einer anderen Gruppe, um sie in diese Gruppe zu verschieben, auf die obere oder untere Kante einer Zeile, um sie direkt davor oder danach einzufügen, oder auf die Überschrift {{ui:Gliederung}}, um sie auf die oberste Ebene zu verschieben. Sie bleibt an ihrem Platz im Modell und behält Farbe, Tag und Namen. Eine Gruppe kann nicht in sich selbst liegen. Jede Verschiebung ist ein Schritt von {{ui:Rückgängig}}. Siehe [In der Gliederung umordnen](topic:groups-components#rearrange-in-the-outliner).
- Während Sie innerhalb einer Gruppe bearbeiten, steht in einer Zeile „Bearbeiten: Modell › …“, und eine Schaltfläche {{ui:Gruppe schließen}} erscheint. Sie schließt alle geöffneten Ebenen auf einmal.

**{{ui:Komponenten}}** listet jede Komponentendefinition mit der Anzahl ihrer platzierten Kopien („3×“) und einer Schaltfläche {{ui:Platzieren}}, die eine weitere Kopie dort hinzufügt, wo Sie klicken.

## Die rechten Felder

**{{ui:Objektinfo}}** beschreibt, was gewählt ist. Ihre Überschrift ändert sich, um zu sagen, was das ist:

| Überschrift | Zeigt | Schaltflächen |
| --- | --- | --- |
| Modell (nichts gewählt) | Flächen, Kanten, Gruppen, Komponenten und wie viele platziert sind, Hilfslinien, Gesamtgröße | {{ui:Alle Hilfslinien löschen}} (wenn es Hilfslinien gibt) |
| Fläche | Fläche, Anzahl der Löcher | {{ui:Fläche umkehren}} |
| Kante | Länge | keine |
| Gruppe oder Komponente | Name (zum Umbenennen eintippen), wie oft sie platziert ist, ob sie ein geschlossener Volumenkörper ist, ihr Volumen, ihre Größe | {{ui:Bearbeiten}}, {{ui:Auflösen}}, {{ui:Einzeln machen}} (eine Komponente, die mehr als einmal platziert ist), {{ui:Komponente erstellen}} (eine Gruppe) |
| Hilfspunkt oder Hilfslinie | nichts | {{ui:Löschen}} |
| Mehrere Dinge | Wie viele Flächen, Kanten, Gruppen und Hilfslinien, die Gesamtfläche der Flächen | {{ui:Komponente erstellen (G)}}, {{ui:Gruppe erstellen (Shift+G)}} |

**{{ui:Stil}}** legt fest, wie das Modell gezeichnet wird: {{ui:Flächen}} ({{ui:Schattiert}}, {{ui:Verdeckte Linien}}, {{ui:Drahtmodell}}, {{ui:Röntgen}}), {{ui:Kanten anzeigen}} und {{ui:Sonnenschatten}} mit Datum, Uhrzeit und Ort der Sonne. Siehe [Stile und Sonnenschatten](topic:styles-shadows).

**{{ui:Szenen}}** speichert Ansichten: {{ui:Szene hinzufügen}}, die Liste der Szenen und {{ui:Zurück}}, {{ui:Abspielen}} und {{ui:Weiter}}. Siehe [Ansichten als Szenen speichern](topic:scenes).

## Die Statusleiste

Unten entlang, von links nach rechts:

1. **Der Hinweis**: was das Werkzeug als Nächstes will, oder woran der Zeiger einrastet („Endpunkt“, „Auf roter Achse“).
2. **Meldungen**: was gerade passiert ist („Drücken/Ziehen rückgängig gemacht.“, „Site.dxf importiert: 1697 Kanten auf dem Boden, in einer Gruppe.“) oder warum etwas nicht funktioniert hat.
3. **Das Wertfeld**: seine Beschriftung ändert sich mit dem Werkzeug ({{ui:Länge}}, {{ui:Maße}}, {{ui:Radius}}, {{ui:Seiten}}, {{ui:Abstand}}, {{ui:Winkel}}, {{ui:Skalierung}}, {{ui:Versatz}}). Es zeigt die Live-Größe, während Sie arbeiten, und nimmt auf, was Sie eintippen. Siehe [Genaue Maße in das Wertfeld eintippen](topic:value-box).
4. **Der Tastenstil**: {{ui:Tasten: Drücken/Ziehen}} oder {{ui:Tasten: Modellierer}} schaltet die Tastenkürzel und Maustasten zugleich um (dasselbe wie in den [Einstellungen von ModelCraft](topic:settings)).
5. **{{ui:Fang}} und {{ui:Kollision}}**: Einrasten an Punkten, Kanten und Achsen, und Volumenkörper, die anhalten, wo sie sich berühren. Durchgestrichen = aus. Klicken zum Umschalten. Siehe [Einstellungen von ModelCraft](topic:settings).
6. **Die Einheitenauswahl**: die Einheit, in der Längen angezeigt werden. Siehe [Erste Schritte](topic:getting-started#check-the-units-first).

## Auf einem schmalen Bildschirm

Unterhalb von etwa 760 Pixeln Breite (ein Telefon oder ein schmales Fenster) behält die 3D-Ansicht den Bildschirm. Die Werkzeugleiste ist eine Zeile, die seitlich scrollt, und die Felder öffnen sich als Blätter von der Leiste unten am Bildschirm.
