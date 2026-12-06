---
title: Ein Lageplan aus einer DWG oder DXF als Modell
summary: Einen CAD-Lageplan oder Grundriss als Linien auf dem Boden übernehmen, die Frage nach den Einheiten beantworten und ihn zu Flächen und Massen nachzeichnen.
keywords: Lageplan, dwg, dxf, cad, importieren, Skizze, Handskizze, Serviettenskizze, Foto, Papier, Stiftfarben, dynamische Blöcke, Sichtbarkeitszustände, Text, Schraffur, Spline, Ellipse, 3D-Fläche, nachzeichnen, Grundriss, Grundstück, Grundstücksgrenze, Einheiten, Unterlage, Kontext, Stiftfarben
from: ce2ad137
---

ModelCraft kann die Linien einer 2D-CAD-Zeichnung übernehmen, eines Lageplans oder eines Grundrisses, und sie auf dem Boden auslegen, damit Sie darauf modellieren können.

## Die Zeichnung importieren

1. Klicken Sie in der Gruppe {{ui:Datei}} auf {{ui:Importieren}} (oder ziehen Sie die Datei auf die 3D-Ansicht).
2. Wählen Sie eine Datei `.dwg` oder `.dxf`.

   Eine große DWG braucht einen Moment: die Statusleiste sagt „Lese plan.dwg…“, bis sie drin ist.

3. Sagt die Zeichnung nicht, was ihre Einheiten sind, fragt ein Dialog mit dem Titel „Zeicheneinheiten“: „Was ist eine Zeicheneinheit?“ Wählen Sie {{ui:Zoll}}, {{ui:Fuß}}, {{ui:Millimeter}} oder {{ui:Meter}}. Die meisten US-Lagepläne sind in Fuß gezeichnet, Architekturpläne in Zoll und metrische Pläne in Millimetern.

   Die Zeichnung kommt als Gruppe von Kanten auf dem Boden an, ausgewählt, und die Ansicht zoomt auf sie. Die Statusleiste sagt, wie viele Kanten gekommen sind, zum Beispiel „Imported site.dwg: 1697 Kanten auf dem Boden, in einer Gruppe. Zerlegen Sie sie, um direkt darauf zu zeichnen.“

## Was ankommt

- Linien, Polylinien (einschließlich ihrer Bögen), Kreise und Bögen sowie Blöcke mit allem, was darin ist, aus dem **Modellbereich** allein. Kurven werden zu kurzen geraden Stücken.
- Linien, Polylinien, Bögen, Kreise, Ellipsen und Splines landen flach auf dem Boden, als Kanten.
- **Schraffuren** werden zu Flächen auf dem Boden, deren Inseln zu Löchern werden, sodass Sie eine schraffierte Fläche sofort drücken und ziehen können.
- **3D-Flächen** und Volumenfüllungen werden zu Flächen; 3D-Flächen behalten ihre Höhen.
- **Text** (einzeiliger Text, mehrzeiliger Text und Attributwerte) wird als Kanten in einer einfachen Einstrich-Schrift gezeichnet, in der eigenen Höhe, dem eigenen Winkel und der eigenen Ausrichtung des Textes. Seine Schrift ist nicht die der Zeichnung, daher können die Wörter etwas länger oder kürzer sein. Zeichen, für die die Schrift keine Form hat, werden als kleine Kästchen gezeichnet und gezählt.
- **Bemaßungen** werden so gezeichnet, wie die Zeichnung sie zeigt (ihre Linien, Pfeilspitzen und Texte, als Kanten und Flächen).
- **Dynamische Blöcke** kommen so an, wie die Zeichnung sie zeigt: jeder platzierte Block in dem Sichtbarkeitszustand, in dem er gespeichert wurde, und nur die Linien dieses Zustands. Die Statusleiste listet sie mit den gezeigten Zuständen und den anderen Zuständen auf, die jeder hat, zum Beispiel „Receptacle als Duplex gezeigt ×38, GFI ×7 (Zustände: Duplex, GFI)“. ModelCraft wechselt keine Zustände.
- **3D-Volumenkörper, Regionen und Körper** (die ACIS-Daten der Zeichnung) kommen als eigene Gruppen an: ein geschlossener Volumenkörper als Volumenkörper, eine Region oder ein offener Körper als Flächen. Ebene Flächen kommen ganz an; gekrümmte Flächen (Zylinder, Kegel, Kugeln, Tori, einfache Spline-Flächen) als kleine Dreiecke mit weichen Kanten dazwischen, sodass nur die eigenen Kanten des Volumenkörpers sichtbar sind. Eine Fläche auf einer anderen Art von Oberfläche wird weggelassen und aufgelistet: „Noch nicht gezeichnet (3D-Volumenkörper): …“.
- Nicht importiert: Punkte, Tabellen, Mehrfachführungen, Bilder und andere Objektarten. Die Statusleiste listet sie nach Art auf, etwa „Nicht importiert: 12 POINT.“ Alles auf einem Layout (Papierbereich) wird ebenfalls weggelassen, ohne aufgelistet zu werden.
- Layer werden nicht behalten: alle Linien kommen gleich an.

Liegt die Zeichnung weit von ihrem Ursprung (zum Beispiel in Staatsebenen-Koordinaten), wird sie trotzdem importiert, kann aber weit vom Ursprung von ModelCraft landen. Zeichnungen, die mehr als 10,000 km von ihrem Ursprung entfernt sind, werden abgelehnt: verschieben Sie die Zeichnung zuerst im CAD-Programm näher an 0,0.

## Wie fein gekrümmte Flächen von Volumenkörpern gezeichnet werden

Enthält die DWG oder DXF 3D-Volumenkörper aus einem anderen Programm, fragt der Import {{ui:Gekrümmte Flächen der 3D-Volumenkörper}}, bevor er sie liest: **Grob** (15° zwischen Stücken, weniger Dreiecke), **Normal** (7.5°, wie früher), **Fein** (3.75°, runder, schwerer) oder **Eigene** mit drei Grenzen: der Winkel zwischen benachbarten Stücken in Grad, der Abstand zur echten Fläche und die längste Kante, beide in den Einheiten der Datei (0 bedeutet keine Grenze). Der Dialog sagt ungefähr, wie viele Dreiecke die Wahl ergibt, und die Statusleiste sagt, wie viele gekommen sind. Ebene Flächen ändern sich nie, und Flächen treffen immer lückenlos aufeinander.

Würde eine sehr feine Wahl für einen Volumenkörper über 2 Millionen Dreiecke ergeben, sagt der Import „Grenze erreicht“, nennt die Einstellung, die er stattdessen genutzt hat, und lässt keine Fläche weg. Die Wahl wird in den Einstellungen von ModelCraft gespeichert (Einstellungen › ModelCraft), nicht in der Datei. Eine feinere Wahl macht ein schwereres Modell. Sie wird für STEP oder andere 3D-Formate nicht angeboten und nicht je Volumenkörper.

## In Flächen nachzeichnen

Die importierten Linien schließen selten von selbst sauber zu Flächen. Zwei Wege zum Arbeiten:

**Den Plan als Unterlage behalten (empfohlen)**

1. Lassen Sie den Plan als eigene Gruppe.
2. Zeichnen Sie Ihr Gebäude darüber mit {{ui:Rechteck}} und {{ui:Linie}}, und rasten Sie auf die Ecken des Plans („Endpunkt“) und seine Kanten („Auf Kante“) ein.
3. Drücken/Ziehen Sie Ihre Flächen hoch. Der Plan bleibt darunter unberührt, und Sie können die ganze Gruppe später mit einem Klick löschen.

Einrasten funktioniert über Gruppen hinweg: Sie können auf die Ecken des Plans einrasten, ohne ihn zu öffnen.

**Auf den eigenen Linien des Plans zeichnen**

1. Wählen Sie die Plangruppe und klicken Sie auf {{ui:Zerlegen}}. Ihre Linien werden zu losen Kanten.
2. Wo ein geschlossener Umriss eine Fläche sein sollte, zeichnen Sie mit {{ui:Linie}} eine Linie über eine seiner Kanten, von Ecke zu Ecke. Ist der Umriss geschlossen und flach, füllt sich die Fläche meist. Tut sie es nicht, suchen Sie nach einer Lücke oder einer Überlappung im Umriss und zeichnen Sie darüber.
3. Drücken/Ziehen Sie sie.

Das funktioniert am besten bei einem sauberen Plan. Bei einer unübersichtlichen Vermessung geht das Nachzeichnen darüber schneller.

## Probleme

- „Dies ist eine binäre DXF. Speichern Sie sie als ASCII-DXF und versuchen Sie es erneut.“ Speichern Sie die DXF aus dem CAD-Programm erneut als ASCII (Text).
- „…hat keine Linien, Bögen oder Kreise im Modellbereich zum Importieren.“ Die Zeichnung liegt wahrscheinlich ganz auf Layouts oder besteht nur aus Text und Schraffuren.
- „Diese Zeichnung konnte nicht gelesen werden (…). Sie ist vielleicht beschädigt oder in einer DWG-Version gespeichert, die der Leser nicht verarbeitet…“ Die Klammern sagen, warum, zum Beispiel „DWG-Version AC1009 wird nicht unterstützt“. Speichern Sie sie im CAD-Programm als DXF oder als DWG ab AutoCAD 2000 bis 2018.
- Der Plan hat die falsche Größe: Sie haben die falsche Einheit gewählt. Machen Sie mit {{key:Mod+Z}} rückgängig und importieren Sie erneut, oder [skalieren](topic:rotate-scale) Sie die Gruppe um den richtigen Faktor (12 zwischen Fuß und Zoll, 25.4 zwischen Zoll und Millimetern).

Um Höhenlinien in Gelände zu verwandeln, das Sie modellieren können, siehe [Gelände](topic:terrain).

## Aus einem Foto einer Handskizze

**Datei › Skizzenfoto importieren…** nimmt ein Foto einer Skizze auf Papier (JPEG, PNG oder TIFF; direkt vom Telefon ist in Ordnung) und macht dieselbe Art Kanten auf dem Boden. Sagen Sie, welches Papier es ist (oder lassen Sie es das Blatt finden, angenommen als A4), und den Maßstab der Skizze, zum Beispiel 1 : 100. Der Rand des Papiers wird gefunden und das Foto gerade gerichtet, die Tinte wird zu Linien und Bögen nachgezeichnet, und jede Stiftfarbe (schwarz, rot, blau, grün) wird eine eigene Gruppe mit einem Tag (**Skizze schwarz**, **Skizze rot**, …), alles innerhalb einer Gruppe, die nach dem Foto benannt ist. Es ist ein Schritt von {{ui:Rückgängig}}, und alles geschieht auf diesem Computer: nichts wird irgendwohin gesendet.

Wird kein Papierrand gefunden, wird das ganze Foto als Blatt genommen, und die Statuszeile sagt es: messen Sie etwas, das Sie kennen, und skalieren Sie die Gruppe, wenn sie nicht stimmt. Zeichnen Sie die Linien wie oben in Flächen nach.
