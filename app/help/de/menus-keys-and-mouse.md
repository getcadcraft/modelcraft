---
title: Menüs, Tasten und Maus
summary: Einen Menüstil wählen, der zu dem Modellierer passt, den Sie schon kennen, jedem Befehl eine eigene Taste geben, Befehle zwischen Menüs verschieben und festlegen, was das Rad und die mittlere und rechte Maustaste tun.
keywords: Menüstil, Menüs, Menüleiste, Werkzeugleiste, Tastenkürzel, Hotkeys, Tasten, Tastenbelegung, anpassen, neu belegen, Maus, Rad, Zoomrichtung, mittlere Taste, rechte Taste, Orbit, Pan, Export, Import, wechseln, vertraut, Drücken/Ziehen, Modellierer
from: 6c4632ea
---

Die Werkzeuge von ModelCraft sind unabhängig davon gleich, auf welchem Weg Sie sie erreichen. Ein **Menüstil** entscheidet, wo sie auf dem Bildschirm sitzen, wie sie dort heißen und mit welchen Tasten sie laufen. Wählen Sie einen in {{ui:Einstellungen}} ({{key:Mod+,}}) › {{ui:ModelCraft}} › {{ui:Menüs, Tasten und Maus}}; die Änderung wirkt sofort, und dieser Browser merkt sie sich.

## Die Stile

| Stil | Was Sie erhalten |
|---|---|
| {{ui:ModelCraft}} | Die eigene Werkzeugleiste von ModelCraft (Datei, Bearbeiten, Kamera, die Liste der Arbeitsbereiche, dann Zeichnen, Ändern und Organisieren) und ihre Einzeltasten: {{key:L}} Linie, {{key:R}} Rechteck, {{key:P}} Drücken/Ziehen, {{key:M}} Verschieben, {{key:Q}} Drehen, {{key:S}} Skalieren, {{key:E}} Radierer, {{key:O}} Orbit. Der Start. |
| {{ui:Drücken/Ziehen}} | Eine Menüleiste (Datei, Bearbeiten, Ansicht, Kamera, Zeichnen, Werkzeuge, Fenster) über einer Reihe der wichtigsten Werkzeuge, mit denselben Einzeltasten. |
| {{ui:Modellierer}} | Eine Kopf-Menüleiste (Datei, Bearbeiten, Ansicht, Wählen, Hinzufügen, Objekt, Netz) und die Tasten von Netzmodellierern: {{key:W}} wählen, {{key:G}} greifen, {{key:R}} drehen und {{key:S}} skalieren die Auswahl sofort ({{key:X}}, {{key:Y}} oder {{key:Z}} sperrt eine Achse, während sie sich bewegt), {{key:E}} Drücken/Ziehen, {{key:B}} Rechteck, {{key:X}} löschen, {{key:A}} alles wählen, {{key:Alt+A}} nichts, {{key:Shift+D}} duplizieren, {{key:Mod+G}} Gruppe, {{key:H}} ausblenden. Die mittlere Taste orbitet; {{key:Shift}} und die mittlere Taste schwenken, {{key:Mod}} und die mittlere Taste zoomen; die rechte Taste bricht ab, was ein Werkzeug gerade tut. |
| {{ui:Einsteiger}} | Ein Band, dessen Reiter {{ui:Erstellen}} einige große Schaltflächen hat: Formen zum Ablegen, Löcher, verschieben, drehen und Größe, ausrichten, {{ui:Gruppe}} (Löcher werden in die Formen geschnitten) und die Prüfung für den 3D-Druck; jedes andere Werkzeug steht im Reiter {{ui:Weitere Werkzeuge}}. Die rechte Taste orbitet, die mittlere schwenkt. Siehe [Der Einsteiger-Stil](topic:beginner). |

Der Tastenstil, den Sie vielleicht von {{ui:Keys}} unten rechts in der Ansicht und von {{ui:Bearbeiten}} › {{ui:Mehr}} kennen, ist dieselbe Wahl: Wählen Sie die Modellierer-Tasten, wählen Sie damit den Stil {{ui:Modellierer}}; wählen Sie die Drücken/Ziehen-Tasten, verlassen Sie ihn wieder zugunsten des Stils {{ui:ModelCraft}}. Hatten Sie in einer älteren Version die Modellierer-Tasten gewählt, öffnet ModelCraft einmal von selbst im Stil {{ui:Modellierer}}.

:::tip
Eine Taste, die zu den Drücken/Ziehen-Tasten gehört, Ihr Stil aber einem anderen Befehl zuweist, tut nichts, und die Statuszeile sagt, wohin ihr Befehl gegangen ist („Im Modellierer ist Drücken/Ziehen E“). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} und die Pfeile behalten immer ihre Bedeutung, Zahlen gehen immer ins Wertefeld, und während ein Werkzeug etwas bewegt, gewinnen seine eigenen Tasten.
:::

## Eigene Belegung

1. Wählen Sie den Stil, der Ihrem Wunsch am nächsten kommt, dann klicken Sie auf {{ui:Anpassen…}}.
2. Suchen Sie unter {{ui:Tasten und Menüs}} einen Befehl (das Suchfeld hilft). {{ui:Taste hinzufügen}} und drücken Sie die Taste. Klicken Sie auf eine Taste, um sie zu entfernen.
3. Mit einer Menüleiste verschiebt {{ui:Wo er steht}} den Befehl in ein anderes Menü oder zu {{ui:Nur Tasten}}.
4. Unter {{ui:Maus}} legen Sie das Rad und die Wirkung der Tasten in der 3D-Ansicht fest.
5. Geben Sie ihm einen Namen und klicken Sie auf {{ui:Speichern}}.

Einen eingebauten Stil zu speichern macht Ihre eigene Kopie („Mein Modellierer“); der eingebaute ändert sich nie. Ihre Kopie liest Tasten so, wie der Stil es tut, von dem sie stammt: eine aus {{ui:Modellierer}} hält Greifen, Drehen und Skalieren gleichzeitig am Laufen.

## Maus

- **Mausrad**: {{ui:Nach oben scrollen vergrößert}} (der Start) oder {{ui:Nach oben scrollen verkleinert}}, und wie schnell. Ein Zusammenziehen auf dem Trackpad zoomt immer in die Richtung, in die sich Ihre Finger bewegen.
- **Ziehen in der 3D-Ansicht**: {{ui:Eigene je Ansicht}} behält die Tasten von ModelCraft (die mittlere Taste orbitet, die rechte Taste oder {{key:Shift}} und die mittlere Taste schwenken). Oder stellen Sie die mittlere und rechte Taste auf Orbit, Pan, Zoom oder nichts; {{key:Shift}} mit der Taste tauscht Orbit und Pan. Die linke Taste gehört immer dem gerade verwendeten Werkzeug.
- **Trackpads**: {{ui:Einstellungen}} › {{ui:ModelCraft}} › {{ui:Scrollen}} entscheidet weiterhin, ob zwei Finger orbiten (Trackpad) oder zoomen (Maus). Siehe [Orbit, Pan und Zoom](topic:orbit-pan-zoom).

## Mitnehmen

{{ui:Exportieren}} speichert den verwendeten Stil als kleine Datei `.ccinput.json`; {{ui:Importieren…}} fügt eine hinzu, von einem anderen Computer oder aus dem Team. Eine importierte Datei kann nur auf die eigenen Befehle von ModelCraft zeigen: alles andere darin wird weggelassen und in der Statuszeile gezählt. {{ui:Diesen Stil löschen}} entfernt einen eigenen.

:::note
Diese Einstellungen bleiben in diesem Browser. {{ui:Diesen Stil in jeder App verwenden}} unter den Stilkarten lässt jede App im passenden Stil öffnen: {{ui:Drücken/Ziehen}} passt zu den Menüleisten-Stilen der anderen Apps. {{ui:Modellierer}} hat dort kein Gegenstück und bleibt eine Wahl von ModelCraft.
:::

Verwandt: [Tastenkürzel und Mausaktionen](topic:keyboard) · [ModelCraft-Einstellungen](topic:settings) · [Von anderen Modellierern kommen](topic:coming-from)
