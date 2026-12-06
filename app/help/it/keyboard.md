---
title: Tasti e azioni del mouse
summary: Ogni scorciatoia da tastiera, azione del mouse, gesto del trackpad e gesto tattile di ModelCraft, raggruppati per cosa fanno.
keywords: tastiera, scorciatoie, tasti, tasti rapidi, mouse, trackpad, tocco, gesti, promemoria, ctrl, comando, tasti freccia
from: bfb46e42
---

Questi sono i tasti spingi/tira, quelli con cui ModelCraft parte. Per l'altro stile, vedere [Tasti del modellatore](topic:keyboard#modeler-keys) più sotto e [Impostazioni di ModelCraft](topic:settings).

Le scorciatoie funzionano quando la vista 3D o un pulsante della barra degli strumenti ha il focus. Se si è appena digitato in un campo di un pannello o si è cambiato un elenco in {{ui:Stile}}, fare clic prima nella vista 3D, altrimenti i tasti vanno a quel campo. Vedere [Tasti, mouse e trackpad](common:keys) per come si scrivono i tasti su ciascun computer.

## Strumenti

| Tasto | Strumento |
|---|---|
| {{key:Space}} | {{ui:Seleziona}} |
| {{key:L}} | {{ui:Linea}} |
| {{key:R}} | {{ui:Rettangolo}} |
| {{key:C}} | {{ui:Cerchio}} |
| {{key:N}} | {{ui:Poligono}} |
| {{key:A}} | {{ui:Arco}} |
| {{key:F}} | {{ui:Offset}} |
| {{key:B}} | {{ui:Colora}} |
| {{key:P}} | {{ui:Spingi/tira}} |
| {{key:M}} | {{ui:Sposta}} |
| {{key:Q}} | {{ui:Ruota}} |
| {{key:S}} | {{ui:Scala}} |
| {{key:E}} | {{ui:Gomma}} |
| {{key:T}} | {{ui:Metro}} di misura |
| {{key:D}} | {{ui:Quota}} |
| {{key:O}} | {{ui:Orbita}} |
| {{key:H}} | {{ui:Pan}} |
| {{key:Z}} | {{ui:Zoom}} |

Le lettere degli strumenti funzionano solo senza tasti modificatori: {{key:Shift}} con una lettera non fa nulla, tranne quelle sotto.

## Modello e file

| Tasto | Fa |
|---|---|
| {{key:G}} | Crea componente dalla selezione |
| {{key:Shift+G}} | Crea gruppo dalla selezione |
| {{key:Shift+Z}} | Zoom sull'estensione (l'intero modello) |
| {{key:Shift+F}} | Filtro di selezione: scorre tra facce, spigoli, vertici, oggetti e poi tutto. {{key:Shift+Alt+F}} lo disattiva. Vedere [Selezionare elementi](topic:select) |
| {{key:Shift+L}} | Elenca tutto ciò che c'è sotto il puntatore, vede attraverso fino a ciò che è dietro, e lo sceglie (oppure tenere premuto fermo il pulsante sinistro per mezzo secondo). Vedere [Selezionare elementi](topic:select) |
| {{key:Mod+Z}} | Annulla |
| {{key:Mod+Y}} oppure {{key:Mod+Shift+Z}} | Ripristina |
| {{key:Mod+S}} | Salva (scarica il file `.modelcraft`) |
| {{key:Mod+O}} | Apri un modello |
| {{key:Mod+A}} | Seleziona tutto (nel gruppo aperto, se ce n'è uno aperto) |
| {{key:Mod+C}} | Copia la selezione |
| {{key:Mod+X}} | Taglia la selezione |
| {{key:Mod+V}} | Incolla: la copia segue il puntatore, fare clic dove va |
| {{key:Mod+Shift+V}} | Incolla nella stessa posizione (da dove è stata copiata) |
| {{key:Mod+D}} | Duplica: una copia si sposta con il puntatore, fare clic per posarla |
| {{key:Delete}} oppure {{key:Backspace}} | Cancella la selezione |
| {{key:PageDown}} / {{key:PageUp}} | Scena successiva / precedente |
| {{key:F1}} | Apre o chiude questa guida (anche {{ui:Guida}} nella barra dell'app; {{key:Esc}} dentro la guida la chiude) |
| {{key:Ctrl+Shift+F}} | Modalità schermo: schermo intero, poi barre nascoste, poi normale (anche Control su un Mac) |

Il menu File (e il menu Guida degli stili a menu) contiene anche {{ui:Informazioni su ModelCraft}}, che mostra la versione e l'edizione in uso, un collegamento alla pagina dell'app e un pulsante {{ui:Segnala un problema}}; anche la tavolozza dei comandi lo trova.

## Esc

{{key:Esc}} torna indietro di un livello ogni volta che lo si preme:

1. Annulla ciò che lo strumento sta facendo (una linea in disegno, uno spingi/tira, uno spostamento). Tutto torna indietro.
2. Passa a {{ui:Seleziona}}.
3. Cancella la selezione.
4. Chiude il gruppo che si sta modificando.

Ferma anche le scene in riproduzione. Nel riquadro dei valori, {{key:Esc}} cancella ciò che si è digitato e torna alla vista.

## Mentre uno strumento lavora

| Tasto | Fa |
|---|---|
| Una cifra, oppure uno di `. , - ' " [ < * /` | Inizia a digitare nel riquadro dei valori |
| {{key:Enter}} | Applica ciò che si è digitato nel riquadro dei valori |
| {{key:Right}} | Blocca sull'asse rosso (premere di nuovo per sbloccare) |
| {{key:Left}} | Blocca sull'asse verde |
| {{key:Up}} | Blocca sull'asse blu |
| {{key:Down}} | Blocca parallelo all'ultimo spigolo su cui si è passato sopra prima del primo clic |
| Tenere premuto {{key:Shift}} | Mantiene la direzione a cui ci si è agganciati, finché è premuto |
| {{key:Ctrl}}, {{key:Mod}} oppure {{key:Alt}} (Sposta) | Passa tra spostare e copiare |

I blocchi con i tasti freccia funzionano in {{ui:Linea}}, {{ui:Rettangolo}}, {{ui:Cerchio}}, {{ui:Poligono}}, {{ui:Sposta}}, {{ui:Scala}} e {{ui:Metro}} (quando si misura da un punto), dopo il primo clic. {{ui:Spingi/tira}} si muove sempre lungo la direzione della faccia e non ha blocchi. In {{ui:Ruota}} i tasti freccia mostrano un messaggio "Bloccato" dopo il primo clic, ma non cambiano la rotazione.

## Tasti freccia in altri momenti

Quando nessuno strumento è a metà di un'operazione, i tasti freccia muovono la telecamera:

| Tasto | Fa |
|---|---|
| {{key:Left}} {{key:Right}} {{key:Up}} {{key:Down}} | Orbita |
| {{key:Shift}} con una freccia | Pan |

## Mouse

| Azione | Fa |
|---|---|
| Clic | Usa lo strumento corrente |
| Premere, trascinare, rilasciare | Come due clic (per gli strumenti di disegno); un riquadro di selezione (per {{ui:Seleziona}}); cancella lungo il percorso (per {{ui:Gomma}}) |
| Doppio clic | {{ui:Seleziona}}: faccia con i suoi spigoli, spigolo con le sue facce, apre un gruppo; uno spazio vuoto chiude il gruppo. {{ui:Spingi/tira}}: ripete l'ultima distanza |
| Triplo clic | {{ui:Seleziona}}: tutto ciò che è collegato |
| {{key:Shift}} + clic | {{ui:Seleziona}}: entra ed esce dalla selezione |
| {{key:Mod}} + clic | {{ui:Seleziona}}: aggiunge alla selezione |
| {{key:Shift}} + {{key:Mod}} + clic | {{ui:Seleziona}}: rimuove dalla selezione |
| Trascinamento con il pulsante centrale | Orbita, con qualsiasi strumento |
| {{key:Shift}} + trascinamento con il pulsante centrale | Pan, con qualsiasi strumento |
| Trascinamento con il pulsante destro | Pan, con qualsiasi strumento |
| Rotella | Zoom verso il puntatore |

Non c'è un menu con il tasto destro.

## Trackpad

Ciò che fa lo scorrimento a due dita dipende da {{ui:Impostazioni}} › {{ui:ModelCraft}} › Scorrimento:

| Gesto | Trackpad (o rilevato) | Rotella del mouse |
|---|---|---|
| Scorrimento a due dita | Orbita | Zoom verso il puntatore |
| {{key:Shift}} + scorrimento a due dita | Pan | Zoom |
| Pizzico | Zoom verso il puntatore | Zoom verso il puntatore |
| Pressione a due dita e trascinamento (clic secondario tenuto) | Pan | Pan |

Vedere [Orbita, pan e zoom](topic:orbit-pan-zoom#on-a-trackpad) e [Impostazioni di ModelCraft](topic:settings#scrolling-mouse-wheel-or-trackpad).

## Tasti del modellatore

Con {{ui:Impostazioni}} › {{ui:ModelCraft}} › Controlli impostato su stile Modellatore:

| Tasto | Fa |
|---|---|
| {{key:W}} oppure {{key:Space}} | {{ui:Seleziona}} |
| {{key:L}} / {{key:B}} / {{key:C}} / {{key:N}} | {{ui:Linea}} / {{ui:Rettangolo}} / {{ui:Cerchio}} / {{ui:Poligono}} |
| {{key:E}} | {{ui:Spingi/tira}} (estrusione) |
| {{key:T}} | {{ui:Metro}} di misura |
| {{key:D}} | {{ui:Quota}} |
| {{key:G}} | Sposta subito la selezione, dal puntatore |
| {{key:R}} | Ruota la selezione attorno al suo centro (asse blu) |
| {{key:S}} | Scala la selezione attorno al suo centro |
| {{key:X}} / {{key:Y}} / {{key:Z}} mentre si sposta o si ruota | Bloccano l'asse rosso / verde / blu (di nuovo per sbloccare) |
| Clic oppure {{key:Enter}} | Posa l'elemento |
| {{key:Esc}} oppure clic destro | Rimette l'elemento a posto |
| {{key:Shift+D}} | Duplica e sposta la copia |
| {{key:X}} oppure {{key:Delete}} | Elimina la selezione |
| {{key:A}} / {{key:Alt+A}} | Seleziona tutto / non seleziona nulla |
| {{key:Tab}} | Apre il gruppo o il componente selezionato; di nuovo per chiuderlo |
| {{key:Mod+G}} / {{key:Mod+Shift+G}} | Crea gruppo / crea componente |
| Tastierino numerico {{key:1}} / {{key:3}} / {{key:7}} | Vista anteriore / destra / dall'alto ({{key:Mod}} per posteriore / sinistra / dal basso) |
| Tastierino numerico {{key:5}} | Prospettiva attiva o disattiva |
| Tastierino numerico {{key:.}} | Zoom sulla selezione |
| {{key:Home}} oppure {{key:Shift+C}} | Zoom sull'estensione |
| {{key:Shift+Tab}} | Aggancio attivo o disattivo |
| Trascinamento con il pulsante centrale / con {{key:Shift}} / con {{key:Mod}} | Orbita / pan / zoom |
| Trascinamento con {{key:Alt}} / trascinamento con {{key:Alt+Shift}} | Orbita / pan (senza bisogno del pulsante centrale) |

Copia, incolla, annulla, salva e apri mantengono i tasti elencati sopra. I valori digitati, il riquadro dei valori e {{ui:Spingi/tira}} funzionano allo stesso modo in entrambi gli stili.

## Schermo tattile

| Gesto | Fa |
|---|---|
| Tocco | Un clic con lo strumento corrente |
| Doppio tocco | Un doppio clic |
| Premere, trascinare, sollevare | Come premere, trascinare, rilasciare con il mouse |
| Due dita: pizzico | Zoom |
| Due dita: spostate insieme | Pan (Impostazioni › ModelCraft › Schermo tattile può farlo diventare Orbita) |
| Tre dita: spostate insieme | Orbita (Pan quando due dita orbitano) |
| Tenere fermo un dito | Termina lo strumento, come {{key:Enter}}; senza nulla in corso, poi trascinare per orbitare |
| Un secondo dito durante un'azione con un dito | Annulla quell'azione |
| Strumento {{ui:Orbita}}, poi trascinare con un dito | Orbita |

Per digitare un valore su uno schermo tattile, toccare il riquadro dei valori in basso, digitare e premere il tasto Invio (o Vai) della tastiera.

## Dove si trova Sposta

Sposta si trova nello strumento {{ui:Sposta}}, tasto {{key:M}}: scegliere cosa spostare, fare clic su un punto base, poi su un secondo punto oppure digitare una distanza. Vedere [Spostare, copiare e creare serie](topic:move-copy).
