---
title: ModelCraft-Einstellungen
summary: Den Tastenstil wählen, den Sie kennen, Orbit und Pan mit dem Trackpad ohne Kamera-Schaltflächen erreichen und Einrasten sowie Kollisionen von Volumenkörpern ein- oder ausschalten.
keywords: Einstellungen, Voreinstellungen, Steuerung, Tastenstil, Tastenbelegung, Tastenkürzel, Blender, Trackpad, Touchpad, scrollen, Orbit, Zusammenziehen, Einrasten, Fang, Kollision, Überlappung, schneiden, durchgehen, Einstellungen durchsuchen, Einstellung finden
from: 5e7b5211
---

Öffnen Sie {{ui:Einstellungen}} mit dem Zahnrad in der App-Leiste oder mit {{key:Mod+,}}. Der erste Reiter, {{ui:ModelCraft}}, enthält die Einstellungen, die zu dieser App gehören; {{ui:Allgemein}} enthält die, die alle CadCraft-Apps teilen (Design, Werkzeugleiste, Bereiche). Die Einstellungen von ModelCraft gelten nur in der App: Sie ändern sie hier, und dieser Browser merkt sie sich.

## Steuerung: welche Tasten und Maustasten

Zwei Tastenstile. Wechseln Sie hier mit {{ui:Tasten: Drücken/Ziehen}} / {{ui:Tasten: Modellierer}} unten rechts in der Ansicht oder am Ende des Menüs {{ui:Mehr}} der Werkzeugleiste:

- **Drücken/Ziehen-Stil** (der Start; die Buchstaben von Drücken/Ziehen-Modellierern wie SketchUp): ein Buchstabe wählt ein Werkzeug – {{key:L}} Linie, {{key:R}} Rechteck, {{key:P}} Drücken/Ziehen, {{key:M}} Verschieben, {{key:Q}} Drehen, {{key:S}} Skalieren, {{key:G}} Komponente erstellen. Siehe [Tastenkürzel und Mausaktionen](topic:keyboard).
- **Modellierer-Stil** (die Tasten von Netzmodellierern wie Blender): erst wählen, dann sofort auf die Auswahl wirken. {{key:G}} verschiebt sie, {{key:R}} dreht sie und {{key:S}} skaliert sie vom Zeiger aus – ohne ersten Klick. Während sie sich bewegt, sperren {{key:X}}, {{key:Y}} oder {{key:Z}} die rote, grüne oder blaue Achse, eine eingetippte Zahl setzt die Distanz (oder Grad oder Faktor), und ein Klick oder {{key:Enter}} setzt sie ab; {{key:Esc}} oder ein Rechtsklick setzt sie zurück. Danach sind Sie wieder in {{ui:Wählen}}.

Der Tastenstil ist dieselbe Wahl wie der Menüstil: der Modellierer-Tastenstil ist der Menüstil {{ui:Modellierer}}, und wenn Sie einen wählen, wählen Sie den anderen. Siehe [Menüs, Tasten und Maus](topic:menus-keys-and-mouse). Die vollständige Liste des Modellierers finden Sie in [Tastenkürzel und Mausaktionen](topic:keyboard#modeler-keys). Die Tooltips der Werkzeugleiste und der Startkarte folgen dem Stil, den Sie wählen.

## Scrollen: Mausrad oder Trackpad

- **Selbst ermitteln** (der Start): ModelCraft beobachtet das Scrollen. Seitliches oder fein abgestuftes Scrollen, wie ein Trackpad es sendet, orbitet; ganze Radrastungen zoomen.
- **Mausrad**: Scrollen zoomt immer zum Zeiger.
- **Trackpad**: wischen Sie mit zwei Fingern, um zu orbiten, halten Sie {{key:Shift}} und wischen Sie, um zu schwenken, und ziehen Sie zusammen, um zu zoomen. Sie brauchen nie die Schaltflächen {{ui:Orbit}}, {{ui:Pan}} oder {{ui:Zoom}}.

Zusammenziehen zoomt in jeder Wahl. Wenn „Selbst ermitteln“ bei Ihrer Maus oder Ihrem Trackpad falsch rät, wählen Sie das, was Sie haben.

:::tip
Im Modellierer-Stil können Sie auch orbiten, indem Sie {{key:Alt}} halten und ziehen, und schwenken mit {{key:Alt+Shift}} und Ziehen – praktisch auf einem Laptop ohne mittlere Taste.
:::

## Einrasten

**Auf Punkte, Kanten und Achsen einrasten** (am Start an) zieht den Zeiger zu Endpunkten, Mittelpunkten, Kanten, Hilfslinien und den roten, grünen und blauen Achsen – siehe [Einrasten](topic:inference). Schalten Sie es aus, wenn Sie etwas frei in der Nähe anderer Geometrie platzieren wollen, ohne dass es springt. Flächen, der Boden und die Achsensperren funktionieren auch mit ausgeschaltetem Einrasten.

Die Schaltfläche {{ui:Fang}} unten rechts in der Ansicht tut dasselbe für die Arbeit dieser Sitzung (sie wird auch gespeichert). Im Modellierer-Stil schaltet {{key:Shift+Tab}} sie um.

## Volumenkörper stoppen, wo sie sich berühren

**Volumenkörper stoppen, wo sie sich berühren** (am Start an) verhindert, dass eine Wand durch eine andere Wand gezogen wird. Mit {{ui:Verschieben}} (und {{key:G}}, und Einfügen-dann-Verschieben mit {{key:Mod+D}}) gleitet die Auswahl zum anderen Volumenkörper hoch und hält an, wenn sie ihn berührt; mit {{ui:Drücken/Ziehen}} hält eine Fläche an, wo sie auf einen anderen Volumenkörper trifft. Auf etwas aufliegen und daran entlanggleiten ist in Ordnung – nur das Eindringen ins Innere wird gestoppt. Dinge, die sich schon überlappen, wenn Sie beginnen, können trotzdem auseinandergezogen werden.

Um etwas absichtlich durchzuschieben, klicken Sie unten rechts auf {{ui:Kollision}} (oder schalten Sie die Einstellung aus), führen Sie die Bewegung aus und klicken Sie erneut darauf.

:::note
Kollisionen werden für Verschieben und Drücken/Ziehen geprüft. {{ui:Drehen}} und {{ui:Skalieren}} prüfen sie noch nicht, und lose Geometrie, die sich berührt, verbindet sich weiterhin, wie immer: halten Sie getrennte Dinge in [Gruppen](topic:groups-components), damit sie getrennt bleiben.
:::

## 3D-Druckerbett

Die Größe Ihres Druckerbetts: {{ui:Nicht festgelegt}} (der Start), 180 × 180 × 180, 220 × 220 × 250, 256 × 256 × 256 oder 300 × 300 × 400 mm, oder {{ui:Enter your own}}. Mit {{ui:Enter your own}} geben Sie Breite, Tiefe und Höhe des Bauraums Ihres Druckers in Millimetern an, jeweils von 10 bis 5000. [3D-Druck prüfen](topic:print-3d) sagt dann, wann ein Modell größer als das Bett ist; bei {{ui:Nicht festgelegt}} wird die Größe nicht geprüft.

## Orbit und Pan

**Um das, was unter dem Cursor liegt, orbiten** (am Start an): Orbit dreht sich um den Teil des Modells unter dem Zeiger, und Pan hält diesen Punkt unter dem Zeiger; über leerem Raum nutzen beide die Mitte der Ansicht. Schalten Sie es aus, um immer um die Mitte der Ansicht zu orbiten. **Orbit-Geschwindigkeit** und **Pan-Geschwindigkeit** reichen von 0.25× bis 3× (1× ist der Start) und gelten für die Maus, das Trackpad, Touch und die Pfeiltasten. Siehe [Orbit, Pan und Zoom](topic:orbit-pan-zoom).

## Cursor

Das Fadenkreuz und das Auswahlkästchen in der 3D-Ansicht: **Klein**, **Mittel** (der Start), **Groß** oder **Vollbild** (die Linien laufen von Kante zu Kante, um zu prüfen, was fluchtet). Ein größeres Auswahlkästchen wählt auch aus etwas weiter weg. Mit dem Werkzeug {{ui:Wählen}} sehen Sie die Linien und das Kästchen; während ein Werkzeug ein Objekt wählt, nur das Kästchen; während es Punkte nimmt, nur die Linien. Die Werkzeuge Orbit, Pan und Zoom, ein Kameraziehen und der Bildhauerpinsel zeigen den gewöhnlichen Zeiger.

**Versatzfadenkreuz für Finger** (am Start aus): auf einem Touchscreen verschiebt ein Finger ein Fadenkreuz, das von ihm versetzt ist, sodass der Finger den Punkt nicht verdeckt. Drücken Sie **Klicken** (halten Sie es, um zu ziehen) oder tippen Sie mit einem zweiten Finger, um zu wählen. Ein langes Drücken oder {{key:Enter}} beendet, was das Werkzeug tut. Sie können die Seite und den Abstand wählen.

## Ecken-Anzeige

Was in der Ecke der 3D-Ansicht erscheint: **Ansichtswürfel** (der Start; oben rechts – klicken Sie auf eine Fläche, Kante oder Ecke, um von dort zu blicken, ziehen Sie ihn, um zu orbiten, ziehen Sie seinen Kompassring, um das Modell zu drehen), **Achsensymbol** (eine kleine X-, Y-, Z-Markierung unten links, die sich mit der Ansicht dreht: X rot, Y grün, Z blau) oder **Keine**. Siehe [Der Ansichtswürfel](topic:view-cube).

## Einstellungen durchsuchen

Tippen Sie in das Feld **Einstellungen suchen** oben in {{ui:Einstellungen}} (oder drücken Sie {{key:Ctrl+F}}, während die Einstellungen offen sind), um eine Einstellung zu finden, ohne zu wissen, in welchem Reiter oder Abschnitt sie ist. Die Suche schaut auf den Namen der Einstellung, ihren Hilfetext und den Namen des Abschnitts, in dem sie steht, in beiden Reitern. Jedes Wort, das Sie tippen, engt die Liste ein; ein Abschnitt, dessen eigener Name passt, zeigt alles darin. Während Sie suchen, weicht die Liste der Abschnitte zur Seite, und jeder Treffer wird nacheinander gezeigt, wobei zusammengeklappte Teile mit einem Treffer geöffnet werden. Passt nichts, sagen die Einstellungen „Keine Einstellungen gefunden“. Drücken Sie {{key:Esc}}, um das Feld zu leeren (drücken Sie erneut, um die Einstellungen zu schließen), oder wählen Sie einen Reiter, um zur normalen Ansicht zurückzukehren.
