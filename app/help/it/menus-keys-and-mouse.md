---
title: Menu, tasti e mouse
summary: Scegli uno stile di menu che corrisponde al modellatore che già conosci, assegna a ogni comando un tasto tuo, sposta i comandi tra i menu, e imposta cosa fanno la rotella e i pulsanti centrale e destro del mouse.
keywords: stile menu, menu, barra dei menu, barra degli strumenti, scorciatoie da tastiera, tasti rapidi, tasti, stile tasti, mappa tasti, personalizza, riassegna, mouse, rotella, inverti, direzione zoom, pulsante centrale, pulsante destro, orbita, pan, esporta, importa, passaggio, familiare, spingi/tira, modellatore
from: 6c4632ea
---

I comandi di ModelCraft sono gli stessi qualunque sia il modo in cui vi si arriva. Uno **stile di menu** decide dove stanno sullo schermo, come si chiamano lì e quali tasti li eseguono. Sceglierne uno in {{ui:Impostazioni}} ({{key:Mod+,}}) › {{ui:ModelCraft}} › {{ui:Menu, tasti e mouse}}; il cambiamento è immediato, e questo browser lo ricorda.

## Gli stili

| Stile | Cosa si ottiene |
|---|---|
| {{ui:ModelCraft}} | La barra degli strumenti propria di ModelCraft (File, Modifica, Camera, l'elenco delle Aree di lavoro, poi Disegna, Modifica e Organizza) e i suoi tasti a lettera singola: {{key:L}} linea, {{key:R}} rettangolo, {{key:P}} spingi/tira, {{key:M}} sposta, {{key:Q}} ruota, {{key:S}} scala, {{key:E}} gomma, {{key:O}} orbita. L'inizio. |
| {{ui:Spingi/tira}} | Una barra dei menu (File, Modifica, Vista, Camera, Disegna, Strumenti, Finestra) sopra una riga degli strumenti principali, con gli stessi tasti a lettera singola. |
| {{ui:Modellatore}} | Una barra dei menu in alto (File, Modifica, Vista, Seleziona, Aggiungi, Oggetto, Mesh) e i tasti dei modellatori di mesh: {{key:W}} seleziona, {{key:G}} afferra, {{key:R}} ruota e {{key:S}} scala la selezione in una volta ({{key:X}}, {{key:Y}} oppure {{key:Z}} blocca un asse mentre si sposta), {{key:E}} spingi/tira, {{key:B}} rettangolo, {{key:X}} elimina, {{key:A}} seleziona tutto, {{key:Alt+A}} niente, {{key:Shift+D}} duplica, {{key:Mod+G}} gruppo, {{key:H}} nascondi. Il pulsante centrale orbita; {{key:Shift}} e il pulsante centrale fanno pan, {{key:Mod}} e il pulsante centrale fanno zoom; il pulsante destro annulla ciò che sta facendo uno strumento. |
| {{ui:Principiante}} | Una barra multifunzione la cui scheda {{ui:Crea}} è composta da alcuni pulsanti grandi: forme da trascinare, fori, sposta, ruota e dimensiona, allinea, {{ui:Gruppo}} (i fori tagliano le forme) e la verifica per la stampa 3D; tutti gli altri strumenti sulla scheda {{ui:Altri strumenti}}. Il pulsante destro orbita, il pulsante centrale fa pan. Vedere [Lo stile Principiante](topic:beginner). |

Lo stile dei tasti che si può conoscere da {{ui:Tasti}} in basso a destra della vista e da {{ui:Modifica}} › {{ui:Altro}} è la stessa scelta: scegliere i tasti del modellatore lì sceglie lo stile {{ui:Modellatore}}, e scegliere i tasti spingi/tira lascia lo stile {{ui:ModelCraft}}. Se si erano scelti i tasti del modellatore in una versione precedente, ModelCraft si apre da solo, una volta, nello stile {{ui:Modellatore}}.

:::tip
Un tasto che appartiene ai tasti spingi/tira ma che il proprio stile assegna a un altro comando non fa nulla, e la riga di stato dice dove è finito il suo comando ("In Modellatore, Spingi/tira è E"). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} e le frecce mantengono sempre il loro significato, le cifre vanno sempre al riquadro dei valori, e mentre uno strumento sposta qualcosa, valgono i suoi tasti.
:::

## Personalizzare

1. Scegliere lo stile più vicino a ciò che si vuole, poi fare clic su {{ui:Personalizza…}}.
2. In {{ui:Tasti e menu}}, trovare un comando (la casella di ricerca aiuta). {{ui:Aggiungi un tasto}} e premere il tasto. Fare clic su un tasto per toglierlo.
3. Con una barra dei menu, {{ui:Dove si trova}} sposta il comando in un altro menu, oppure in {{ui:Solo tasti}}.
4. In {{ui:Mouse}}, impostare la rotella e cosa fanno i pulsanti nella vista 3D.
5. Dare un nome e fare clic su {{ui:Salva}}.

Salvare uno stile integrato ne crea una copia propria ("Il mio Modellatore"); quello integrato non cambia mai. La propria copia legge i tasti nel modo in cui lo stile da cui è partita li legge: una copia fatta da {{ui:Modellatore}} mantiene attivi insieme i tasti di afferrare, ruotare e scalare.

## Mouse

- **Rotella del mouse**: {{ui:Scorrere in avanti ingrandisce}} (l'inizio) oppure {{ui:Scorrere in avanti riduce}}, e quanto velocemente. Il pizzico del trackpad fa sempre zoom nel verso in cui si muovono le dita.
- **Trascinamento nella vista 3D**: {{ui:Ciascuna vista}} mantiene i pulsanti propri di ModelCraft (il pulsante centrale orbita, il pulsante destro oppure {{key:Shift}} con il pulsante centrale fanno pan). Oppure impostare i pulsanti centrale e destro su orbita, pan, zoom o nessuna azione; {{key:Shift}} con il pulsante inverte orbita e pan. Il pulsante sinistro appartiene sempre allo strumento in uso.
- **Trackpad**: {{ui:Impostazioni}} › {{ui:ModelCraft}} › {{ui:Scorrimento}} decide comunque se due dita orbitano (trackpad) oppure fanno zoom (mouse). Vedere [Orbita, pan e zoom](topic:orbit-pan-zoom).

## Portarli con sé

{{ui:Esporta}} salva lo stile in uso come un piccolo file `.ccinput.json`; {{ui:Importa…}} ne aggiunge uno, da un altro computer o da un collega. Un file importato può puntare solo ai comandi propri di ModelCraft: tutto il resto viene escluso e contato nella riga di stato. {{ui:Elimina questo stile}} rimuove uno dei propri.

:::note
Queste impostazioni restano in questo browser. {{ui:Usa questo stile in ogni app}} sotto le schede degli stili fa aprire ogni app nello stile corrispondente: {{ui:Spingi/tira}} va con gli stili a barra dei menu delle altre app. {{ui:Modellatore}} non ha un corrispettivo nelle altre app, quindi resta una scelta di ModelCraft.
:::

Correlati: [Tasti e azioni del mouse](topic:keyboard) · [Impostazioni di ModelCraft](topic:settings) · [Provenire da altri modellatori](topic:coming-from)
