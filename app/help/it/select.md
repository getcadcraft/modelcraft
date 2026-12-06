---
title: Selezionare elementi
summary: Clic, doppio clic e triplo clic, trascinare una finestra o un riquadro di intersezione, aggiungere e togliere con i tasti modificatori, filtrare ciò che può essere scelto (facce, spigoli, vertici, oggetti), ed eliminare.
keywords: seleziona, selezione, filtro di selezione, filtro, vertici, facce, spigoli, oggetti, finestra, intersezione, aggiungi alla selezione, deseleziona, seleziona tutto, triplo clic, doppio clic, elimina, cancella, simile, stessa forma, seleziona per dimensione, aspetto simile, duplicati
from: b9689534
---

{{ui:Seleziona}} ({{key:Space}}) è lo strumento con cui ModelCraft parte, e quello a cui riporta {{key:Esc}}. Gli elementi selezionati diventano blu, e {{ui:Informazioni sull'entità}} a destra dice cosa sono.

## Clic

| Fare questo | Seleziona |
|---|---|
| Fare clic su una faccia o uno spigolo | Quella faccia o quello spigolo |
| Fare clic su un gruppo o un componente | L'intero gruppo o componente |
| Doppio clic su una faccia | La faccia e i suoi spigoli |
| Doppio clic su uno spigolo | Lo spigolo e le facce ai suoi lati |
| Doppio clic su un gruppo o componente | Lo apre per la modifica (vedere [Gruppi e componenti](topic:groups-components)) |
| Triplo clic su una faccia o uno spigolo | Tutto ciò che è collegato ad essa: l'intero oggetto |
| Clic su uno spazio vuoto | Niente (cancella la selezione) |
| Doppio clic su uno spazio vuoto mentre si modifica un gruppo | Chiude il gruppo |

Gli spigoli sono più facili da colpire delle facce: quando il puntatore è a pochi pixel da uno spigolo, il clic prende lo spigolo.

## Trascinare un riquadro

- **Da sinistra a destra** disegna un riquadro pieno: una selezione a **finestra**. Vengono selezionate solo le cose interamente contenute.
- **Da destra a sinistra** disegna un riquadro tratteggiato: una selezione di **intersezione**. Viene selezionato tutto ciò che il riquadro tocca, e una faccia viene selezionata quando il riquadro sta interamente dentro di essa.

Un gruppo o un componente conta come una sola cosa: una finestra deve contenerlo tutto, un'intersezione deve solo toccarlo.

## Aggiungere e rimuovere

Tenere premuto un tasto mentre si fa clic o si trascina:

| Tasto | Effetto |
|---|---|
| {{key:Shift}} | Commuta: aggiunge ciò che non è selezionato, rimuove ciò che lo è |
| {{key:Mod}} | Aggiunge |
| {{key:Shift}} e {{key:Mod}} insieme | Rimuove |

Per selezionare tutto nel modello (o tutto nel gruppo che si sta modificando), premere {{key:Mod+A}}.

## Cancellare la selezione

Premere {{key:Esc}} (con {{ui:Seleziona}} come strumento), oppure fare clic su uno spazio vuoto.

## Eliminare ciò che è selezionato

Premere {{key:Delete}} oppure {{key:Backspace}}. Facce, spigoli, gruppi e guide nella selezione vengono rimossi in un solo passo; {{key:Mod+Z}} li riporta.

Eliminare uno spigolo rimuove le facce che ne hanno bisogno, a meno che lo spigolo separasse solo due facce nello stesso piano: allora le due facce si uniscono in una. Eliminare una faccia lascia i suoi spigoli. Vedere [Cancellare e pulire](topic:erase).

## Filtrare ciò che il puntatore può scegliere

Il pulsante **Seleziona: Tutto** in alto a sinistra della vista limita lo strumento {{ui:Seleziona}} ai tipi scelti: **Facce**, **Spigoli**, **Vertici** e **Oggetti** (gruppi e componenti). Farci clic per un menu con una casella per ogni tipo, oppure premere {{key:Shift+F}} per scorrerli uno alla volta e tornare a Tutto. {{key:Shift+Alt+F}} torna direttamente a Tutto.

Mentre il filtro è attivo, il pulsante diventa pieno e dice **Seleziona: Solo spigoli**, un contorno corre intorno alla vista, e la riga dei messaggi dice cosa si può scegliere. Il passaggio del mouse e il clic seguono il filtro: ciò che si illumina sotto il puntatore è ciò che prende un clic, e un trascinamento a riquadro prende solo quei tipi.

| Tipo | Cosa fa |
|---|---|
| Facce | Solo facce. Uno spigolo vicino al puntatore viene scavalcato in favore della faccia dietro di esso |
| Spigoli | Solo spigoli. Uno spigolo nascosto dietro una faccia non viene offerto |
| Vertici | Le estremità degli spigoli, entro pochi pixel dal puntatore, disegnate come un punto (un anello mentre si passa soltanto). Un vertice selezionato non ha dimensione da spostare o copiare; segna un punto. Una finestra prende ogni vertice al suo interno |
| Oggetti | Solo gruppi e componenti: un clic su una qualsiasi faccia o spigolo di uno prende l'intero gruppo |

## Scegliere ciò che sta nascosto dietro qualcosa

Premere {{key:Shift+L}} con il puntatore sul punto, oppure premere il pulsante sinistro e tenerlo fermo per mezzo secondo, per aprire un elenco di tutto ciò che sta sotto il puntatore, il più vicino per primo: **Faccia**, **Spigolo**, **Angolo** (un vertice) e **Oggetto**. È il cugino 3D di {{ui:Elenco al puntatore}} in CadCraft. Funziona con lo strumento {{ui:Seleziona}}, nel gruppo aperto.

- La riga su cui si è è evidenziata nella vista. {{key:Down}} e {{key:Up}} (oppure {{key:Tab}} e {{key:Shift+Tab}}) si muovono nell'elenco, e così fa puntare una riga.
- Su una riga che ha qualcosa davanti, il modello viene disegnato trasparente (lo stile raggi X), così si vede la faccia, lo spigolo o l'angolo su cui si è. Lo stile torna normale quando l'elenco si chiude.
- {{key:Enter}} oppure un clic su una riga la seleziona. {{key:Esc}} oppure un clic altrove chiude l'elenco e non seleziona nulla.
- Segue il filtro di selezione sopra: con un filtro attivo, vengono elencati solo quei tipi; con esso disattivato, vengono elencati tutti. Anche spigoli e angoli nascosti da una faccia vengono elencati. Un gruppo non aperto è un solo oggetto.

Facce, spigoli e vertici vengono presi dal contesto aperto: un gruppo non aperto conta come un oggetto. Il filtro funziona nello strumento {{ui:Seleziona}}; gli strumenti di disegno e modifica scelgono ciò che gli serve. Nulla viene ricordato: una nuova sessione inizia con il filtro disattivato.

## Selezionare dentro un gruppo

Fare clic su un gruppo seleziona l'intero gruppo. Per selezionare una faccia al suo interno, fare doppio clic sul gruppo per aprirlo, poi fare clic. Mentre un gruppo è aperto, i clic raggiungono solo ciò che è al suo interno; tutto il resto sbiadisce. Premere {{key:Esc}} con nulla selezionato, oppure fare doppio clic su uno spazio vuoto, per chiuderlo.

La {{ui:Struttura}} a sinistra seleziona gruppi e componenti per nome, il che aiuta quando sono nascosti dietro altre cose.

## Selezionare per aspetto e per spigolosità

Due comandi nel menu {{ui:Modifica}} selezionano molte cose insieme senza cambiarle.

- {{ui:Seleziona facce con lo stesso aspetto}}: selezionare prima una faccia. Ogni faccia nel gruppo aperto (o nel modello) che ha lo stesso colore o lo stesso materiale viene poi selezionata. Le facce senza colore contano come un solo aspetto, quindi selezionando una faccia semplice si trovano tutte le facce semplici. Le facce nascoste vengono escluse. Non si dipinge nulla; si seleziona soltanto, così si possono spostare, nascondere o eliminare, oppure aprire {{ui:Informazioni sull'entità}}.
- {{ui:Seleziona spigoli vivi...}} chiede un angolo e seleziona ogni spigolo dove le sue due facce si girano l'una dall'altra di più di quei gradi. 0 è piatto e 90 è un angolo retto, quindi 30 trova gli angoli e lascia in pace le curve dolci. L'angolo digitato viene riproposto la volta successiva. Gli spigoli di una faccia singola, gli spigoli morbidi, gli spigoli nascosti e gli spigoli in cui si incontrano tre o più facce non hanno un unico angolo e non vengono contati. Un oggetto realizzato come mesh lo dice e indica l'area di lavoro Mesh.

## Selezionare solidi simili

{{ui:Seleziona solidi simili…}} (menu Modifica e Seleziona; cercare simile, stessa forma o seleziona per dimensione) sceglie solidi nel gruppo aperto in base a ciò che sono, non a come appaiono. Selezionarne prima uno o più, poi scegliere Per.

- **Stessa forma** seleziona ogni solido il cui volume, area superficiale e tre dimensioni principali concordano con un solido selezionato entro la Tolleranza (una percentuale della cifra più grande; 1 è un buon punto di partenza). Una copia, un solido ridisegnato e un solido girato in qualsiasi modo sono simili. Un solido scalato di 2 non lo è, e nemmeno un box alto 12 accanto a uno alto 10 finché la tolleranza non è abbastanza ampia. Un'immagine speculare conta come simile: i numeri non sanno distinguerla.
- **Dimensione** seleziona per Volume oppure per Lato più lungo, Più piccolo di, Più grande di o Tra. I valori partono dal primo solido selezionato, nelle unità del modello (il volume in cubi dell'unità mostrata). Il lato più lungo è il lato più lungo della scatola attorno al solido così com'è, quindi girare un solido può cambiarlo; il volume non cambia.

La finestra dice quanti solidi vengono trovati mentre la si modifica. {{ui:Seleziona}} imposta la selezione (i solidi con cui si è partiti restano in essa per Stessa forma); nulla nel modello cambia e non c'è nulla da annullare. Gli elementi selezionati che non sono solidi chiusi vengono esclusi e la finestra dice quanti. Vengono guardati solo i solidi posizionati nel gruppo aperto, non i gruppi all'interno dei gruppi, e i solidi nascosti vengono esclusi.
