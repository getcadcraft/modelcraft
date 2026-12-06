---
title: ModelCraft mit einem KI-Assistenten verwenden
summary: Lassen Sie Ihren eigenen KI-Assistenten oder ein Skript das Modell ansehen und einfache Volumenkörper bauen: Berechtigungen, Verbindung über CadCraft Studio und das Aktivitätsprotokoll.
keywords: KI, Assistent, Agent, MCP, Model Context Protocol, Skript, Automatisierung, Modellierung, Box, Zylinder, Rendern, Renderwarteschlange, Berechtigungen, Trennen, Aktivität
from: 43fdc62f
---

## Was Sie lernen

Wie Sie einen KI-Assistenten (oder ein Skript, das Sie geschrieben haben) mit ModelCraft arbeiten lassen und entscheiden, was er berühren darf.

ModelCraft hat **keine eigene KI** und sendet nichts irgendwohin. Sie bringen den Assistenten mit: jedes Programm, das das Model Context Protocol (MCP) spricht. ModelCraft stellt ihm nur Werkzeuge zur Verfügung, und Sie wählen, welche.

## Einschalten

1. Öffnen Sie {{ui:Einstellungen}} (das Zahnrad in der App-Leiste oder {{key:Mod+,}}) und gehen Sie zum Reiter {{ui:ModelCraft}}.
2. Setzen Sie unter {{ui:Assistenten}} den Haken bei **KI-Assistenten und Skripten die Nutzung von ModelCraft erlauben**. Bis Sie das tun, ist es aus.
3. Wählen Sie, was er darf: **Lesen** ist zu Beginn angehakt; haken Sie **Bearbeiten**, **Speichern** oder **Exportieren** nur an, wenn Sie sie brauchen.

Werkzeuge außerhalb der Berechtigungen, die Sie angehakt haben, werden dem Assistenten nicht angeboten, und fragt er trotzdem danach, lehnt ModelCraft ab und schreibt es ins Aktivitätsprotokoll. Den Schalter auszuschalten beendet alle Verbindungen auf einmal; {{ui:ModelCraft-Einstellungen zurücksetzen}} schaltet ihn ebenfalls aus.

## Ihren Assistenten verbinden

Assistenten verbinden sich über **CadCraft Studio** auf Ihrem Computer: Studio betreibt einen kleinen Server, den nur dieser Computer erreichen kann, geschützt durch ein Token, das es bei jedem Start erzeugt. Wählen Sie in Studio {{ui:Assistenten verbinden}} und kopieren Sie die Adresse und das Token in Ihren Assistenten (Studio zeigt die genauen Einstellungen zum Einfügen). Geben Sie das Token nie weiter.

:::note
Ein Browser-Tab kann keine Verbindung für einen Assistenten öffnen: In den Browser-Apps hat der Schalter keine Wirkung, bis Sie CadCraft Studio auf Ihrem Computer verwenden.
:::

## Sie behalten die Kontrolle

- **Jede Änderung ist ein Schritt von {{ui:Rückgängig}}**, beschriftet mit dem Namen des Assistenten dafür (zum Beispiel „Assistent: Box“). {{key:Mod+Z}} nimmt die letzte Änderung des Assistenten als Ganzes zurück.
- **Sie wissen, wann einer verbunden ist.** Eine Schaltfläche in der App-Leiste nennt den Assistenten, solange er verbunden ist; klicken Sie darauf, um zu sehen, was er darf, oder um ihn zu **trennen**.
- **Aktivität.** {{ui:Einstellungen}} › {{ui:ModelCraft}} › {{ui:Assistenten}} › {{ui:Aktivität}} listet jeden Aufruf: wann, welches Werkzeug, erledigt oder abgelehnt. {{ui:Protokoll speichern}} behält eine Kopie.

## Was ein Assistent anfordern kann

| Werkzeug | Berechtigung | Was es tut |
| --- | --- | --- |
| `app_info`, `model_describe` | Lesen | Die Einheit des Modells, seine Größe und jede Gruppe und Komponente mit ihrem Ort, ob sie ein geschlossener Volumenkörper ist und ihr Volumen |
| `view_screenshot` | Lesen | Ein Bild der 3D-Ansicht, wie sie gezeigt wird |
| `box_add`, `cylinder_add` | Bearbeiten | Eine Box oder ein Zylinder als neue Gruppe, an einem Ort und mit einer Größe, die Sie oder er angeben („3m“, „10'“ oder eine Zahl in der Einheit des Modells) |
| `instance_move`, `instances_erase` | Bearbeiten | Verschiebt oder löscht Gruppen und Komponenten |
| `faces_list`, `materials_list` | Lesen | Die Flächen einer Gruppe oder der losen Geometrie (jeweils ihre Richtung, Fläche und Mitte); die Materialien und Farben, mit denen sie gemalt werden können |
| `push_pull` | Bearbeiten | Drückt oder zieht eine Fläche, wie {{ui:Drücken/Ziehen}} es tut |
| `paint` | Bearbeiten | Malt Flächen oder eine ganze Gruppe mit einer Farbe oder einem Material |
| `group_make` | Bearbeiten | Macht aus losen Flächen und Gruppen eine Gruppe oder eine Komponente |
| `scene_add`, `scene_show` | Bearbeiten | Speichert die Ansicht als Szene; wechselt zu einer gespeicherten Szene |
| `mesh_add` | Bearbeiten | Ein Netzobjekt zum Starten (Würfel, Kugel, Zylinder …), wie es der Arbeitsbereich {{ui:Netz}} hinzufügt |
| `modifiers_list`, `modifier_add`, `modifier_set`, `modifier_remove` | Lesen / Bearbeiten | Der Modifikatorstapel eines Netzes: Spiegeln, Feld, Unterteilung, Facette und die übrigen; nichts wird endgültig angewendet |
| `usd_export` | Exportieren | Das Modell als OpenUSD (.usda, .usdc oder .usdz), so wie das Speichern des Modells als USD es schreibt ([USD](topic:usd)); in einen Ordner, den Sie in Studio erlaubt haben, sonst als Download |
| `render_still` | Exportieren | Ein gerendertes Bild der Ansicht oder einer gespeicherten Szene, so wie es die Schaltfläche {{ui:Rendern}} im Dialog {{ui:Rendern}} erstellt, mit Ihren Rendereinstellungen, außer er verlangt andere (eine Szenenvorgabe: Außen, Innen, Schnitt, Nacht oder auto; schnell oder hohe Qualität, Größe, Samples, Himmel); ein PNG, das er ansehen kann, oder eine PNG-, EXR- oder Renderdatei in einem Ordner, den Sie in Studio erlaubt haben ([Ein Bild rendern](topic:render)) |
| `render_queue` | Exportieren | Fügt Bilder in hoher Qualität zur Warteschlange des Dialogs {{ui:Rendern}} hinzu (die Ansicht oder gespeicherte Szenen) und führt die Warteschlange aus; die fertigen Bilder gehen in einen Ordner, den Sie erlaubt haben, oder bleiben für Sie in der {{ui:Renderwarteschlange}} des Dialogs {{ui:Rendern}}. Braucht WebGPU |
| `link_push` | Bearbeiten | Aktualisiert ein Modell, das aus einem anderen Programm verknüpft ist (siehe [Ein .3dm-Modell live halten](topic:live-3dm-link)) |
| `link_status` | Lesen | Sagt, ob ein verknüpftes Modell noch da ist und wann es zuletzt aktualisiert wurde |
| `undo` | Bearbeiten | Nimmt seine eigenen Schritte zurück |

Volumenkörper, die ein Assistent erstellt, kommen als Gruppen an, sie verschmelzen also nie mit dem, was Sie gezeichnet haben. Es gibt kein Werkzeug, das das Modell speichert: Speichern bleibt bei Ihnen, und Exportieren oder Rendern braucht den angehakten Eintrag **Exportieren**. Ein Rendering ändert nichts am Modell; das Rendern einer gespeicherten Szene bewegt die Ansicht zu ihr, wie es {{ui:Szenen}} tut.

## Wenn etwas nicht funktioniert

- **Der Assistent sieht keine ModelCraft-Werkzeuge:** Prüfen Sie, ob der Schalter in diesem Fenster an ist und ob das Fenster in Studio geöffnet ist.
- **„needs the edit permission“ (braucht die Berechtigung Bearbeiten):** Haken Sie **Bearbeiten** unter {{ui:Assistenten}} an und fragen Sie erneut.
- **Fehler „401“ oder „token“:** Das Token hat sich geändert (Studio wurde neu gestartet oder {{ui:Neues Token}}). Kopieren Sie das neue in die Einstellungen des Assistenten.

## Mit dem beginnen, was er kann, und lange Aufgaben

Bevor er beginnt, kann ein über Studio verbundener Assistent einen Überblick anfordern: welche Apps offen sind und Assistenten annehmen, was Sie in jeder erlaubt haben, was die Werkzeuge jeder App lesen, ändern, speichern oder exportieren können (eine Zeile zu jedem), welche nur prüfen, die Einheiten, mit denen die App arbeitet, die fertigen Abläufe dazu und welche Werkzeuge zusammengehören (zum Beispiel: eine Änderung zuerst mit einer Vorschau ausprobieren, dann eine Prüfung ausführen). Er wird aus dem erstellt, was die Apps und Ihre erlaubten Erweiterungen jetzt anbieten, ist also nie veraltet.

Der Assistent hört auch, wenn sich diese Liste ändert. Wenn Sie eine App öffnen, Assistenten ein- oder ausschalten, ändern, was erlaubt ist, oder die Werkzeuge einer Erweiterung erlauben oder entziehen, wird ein mit dem Verbindungsbefehl von Studio verbundener Assistent innerhalb weniger Sekunden benachrichtigt und fordert die neue Liste selbst an. Einer, der über Adresse und Token verbindet, sieht die Änderung beim nächsten Abfragen.

Lange Aufgaben zeigen, wie weit sie sind, und können gestoppt werden. Gibt ein Assistent das Warten auf einen langen Aufruf auf, hört auch Studio auf zu warten und sagt der App, anzuhalten. Eine Änderung, die gerade gemacht wird, wird fertiggestellt, nie halb gelassen, sie bleibt also ein Schritt, den Sie rückgängig machen können. Die Fortschrittsnotizen erreichen Assistenten, die den Befehlszeilenserver betreiben; über Studio noch nicht.

## Siehe auch

- [Rezepte für KI-Assistenten](common:assistants-recipes): ausgearbeitete Beispiele, jedes mit den Werkzeugen, die es aufruft.
