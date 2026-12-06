---
title: Ruotare e scalare
summary: Gira le cose attorno a un punto cliccando o digitando i gradi, e ridimensionale uniformemente con un fattore.
keywords: maniglie di scala, allunga, non uniforme, per asse, ribalta, specchio, copia specchiata, ribalta lungo, ruota, gira, angolo, gradi, goniometro, scala, ridimensiona, ingrandisci, rimpicciolisci, fattore, scala uniforme, scala ciascuno, dimensione casuale, sfumatura, variare una serie
from: e9c5ccde
---

## Ruotare

{{ui:Ruota}} ({{key:Q}}) gira la selezione attorno a un punto centrale. Richiede tre clic: il centro, una direzione di partenza e la direzione finale.

1. Selezionare ciò che si vuole girare. Se non è selezionato nulla, Ruota prende la cosa su cui si fa clic per prima.
2. Premere {{key:Q}}. Un anello segue il puntatore, mostrando il piano in cui si girerà.
3. Fare clic sul centro della rotazione.
   - Sul terreno o in uno spazio vuoto, l'anello giace piatto (blu): la rotazione è attorno a un asse verticale, come girare un edificio sul suo sito.
   - Su una faccia, l'anello giace nel piano di quella faccia: la rotazione è attorno alla direzione propria della faccia. Fare clic su un muro per girare qualcosa attorno a un asse orizzontale.
4. Fare clic su un punto che stabilisce da dove inizia l'angolo, per esempio lungo uno spigolo della cosa che si gira.
5. Muovere il puntatore attorno al centro. L'angolo appare nella punta e nel riquadro dei valori ({{ui:Angolo}}). Si aggancia a passi di 15° quando ci si avvicina a uno.
6. Fare clic per finire, oppure digitare l'angolo in gradi e premere {{key:Enter}}: `90`, `45`, `-30`.

   Gli angoli positivi girano in senso antiorario, visti dal lato verso cui è rivolto l'anello.

Premere {{key:Ctrl}} (oppure {{key:Alt}}) mentre si ruota per girare una **copia** e lasciare l'originale dov'è, come con Sposta; la punta dice se la copia è attiva, e premere di nuovo il tasto la disattiva. Digitare `3x` subito dopo una copia ruotata per altre copie attorno allo stesso centro.

Come Sposta, ruotare una parte della geometria collegata torce le facce attaccate ad essa. Raggruppare prima le cose per girarle intere.

:::note
La punta dice che i tasti freccia scelgono l'asse di rotazione, ma in questa versione prima del primo clic orbitano invece la vista. Per scegliere l'asse, fare clic sul centro su una faccia che guarda nella direzione desiderata. Vedere [Non ancora implementato](topic:not-built-yet).
:::

## Scalare

{{ui:Scala}} ({{key:S}}) ridimensiona la selezione. Selezionare prima ciò che si vuole ridimensionare, poi premere {{key:S}}: compaiono piccoli quadrati (maniglie) sugli angoli, sugli spigoli e a metà dei lati della sua scatola.

### Allungare o scalare con le maniglie

- Una maniglia d'**angolo** scala uniformemente in ogni direzione, attorno all'angolo opposto.
- La maniglia a metà di un **lato** allunga solo in quella direzione, attorno al lato opposto: allunga un box senza renderlo più alto.
- La maniglia a metà di uno **spigolo della scatola** allunga nelle due direzioni che lo attraversano.
- Tenere premuto {{key:Ctrl}} quando si fa clic su una maniglia per scalare invece attorno al centro della scatola.

Fare clic su una maniglia, muovere il puntatore e fare di nuovo clic; oppure fare clic sulla maniglia e digitare un fattore (`2` raddoppia, `0.5` dimezza) e premere {{key:Enter}}. Per dare a ogni direzione il proprio fattore, digitarne tre, per rosso, verde e blu: `2,1,0.5`. All'interno di un gruppo aperto, le direzioni sono quelle del gruppo.

### Scalare attorno a un punto qualsiasi

Fare clic in un punto diverso da una maniglia per scalare uniformemente attorno a un punto proprio. Richiede tre clic:

1. Selezionare ciò che si vuole ridimensionare. Se non è selezionato nulla, Scala prende la cosa su cui si fa clic per prima.
2. Premere {{key:S}}.
3. Fare clic sul punto che resta fermo (non su una maniglia), per esempio un angolo in basso.
4. Fare clic su un punto di riferimento. La sua distanza dal primo punto vale 1×.
5. Muovere il puntatore verso o lontano dal primo punto. Il fattore appare nella punta e nel riquadro dei valori ({{ui:Scala}}).
6. Fare clic per finire, oppure digitare un fattore e premere {{key:Enter}}: `2` raddoppia la dimensione, `0.5` la dimezza.

### Scalare a una dimensione esatta

Per rendere qualcosa di una lunghezza esatta, calcolare il fattore: nuova lunghezza divisa per lunghezza attuale. Nella modalità a tre clic il riquadro dei valori fa calcoli, quindi digitare `4.2/3.6` per rendere lunga 4,2 m una parete di 3,6 m. Il riquadro dei valori di una maniglia accetta solo numeri semplici: calcolare prima il fattore (4,2 diviso 3,6 è circa 1,1667). Selezionare prima lo spigolo per leggere la sua lunghezza attuale in {{ui:Informazioni sull'entità}}.

### Correggere un'importazione della dimensione sbagliata

I file OBJ non hanno unità, quindi un modello disegnato in millimetri arriva 1000 volte più grande. Selezionare il gruppo importato, premere {{key:S}}, fare clic su una maniglia d'angolo, digitare `0.001` e premere {{key:Enter}}. Per un modello disegnato in pollici, digitare `0.0254`.

## Da sapere

- Scalare attorno a un punto con i tre clic è uniforme. Per allungare in una sola direzione, usare una maniglia di lato o di spigolo (vedere sopra).
- Scalare un gruppo o un componente cambia la copia che si è scalata; le altre copie di un componente mantengono la loro dimensione.
- Premere {{key:Esc}} prima dell'ultimo clic per annullare.

## Scala ciascuno

Quando quaranta alberi, alette o piastrelle fatti con una serie sembrano troppo uguali, selezionarli tutti e aprire {{ui:Scala ciascuno…}} (menu Strumenti, oppure cercarlo). Ogni gruppo, componente o solido chiuso selezionato viene ridimensionato attorno al proprio punto, non a un punto unico per tutta la selezione.

1. Selezionare gli oggetti. Le facce sciolte che non sono un solido chiuso vengono escluse, e la finestra dice quante.
2. Aprire {{ui:Scala ciascuno…}} e scegliere come: {{ui:Lo stesso fattore}}, {{ui:Casuale tra due fattori}} oppure {{ui:Gradiente}}. Un fattore può essere `1.2`, `120%` oppure `+20%`.
3. Per il casuale, digitare i due fattori e un seme. Lo stesso seme dà sempre le stesse dimensioni; {{ui:Nuovo seme}} ne dà altre. Per un gradiente, scegliere dove va: da un estremo della selezione all'altro, lungo rosso, verde o blu, oppure allontanandosi dal centro (più piccolo al centro).
4. Scegliere {{ui:Tutte e tre le direzioni}} oppure {{ui:Solo altezza}}, e cosa resta fermo: il centro dell'oggetto, il centro della sua base (così resta appoggiato a terra) oppure la sua origine propria.
5. Le dimensioni si mostrano mentre si cambiano i campi. {{ui:Annulla}} rimette tutto com'era; {{ui:Scala ciascuno}} lo mantiene come un solo passo di annullamento.

Un componente viene ridimensionato solo dove lo si è scalato: i suoi altri posizionamenti e il componente stesso restano com'erano. Un oggetto girato viene scalato lungo gli assi del gruppo aperto, quindi può risultare deformato.

## Ribaltare

{{ui:Modifica}} › {{ui:Altro}} › {{ui:Ribalta lungo il rosso}}, {{ui:Ribalta lungo il verde}} oppure {{ui:Ribalta lungo il blu}} specchia la selezione sul posto, attraverso il centro della sua scatola: una scala per mancini diventa una per destrorsi. Le facce restano rivolte verso l'esterno, e un gruppo o un componente viene specchiato come un tutt'uno (il suo interno non viene riscritto).

{{ui:Copia ribaltata lungo il rosso}} (e verde, blu) lascia l'originale dov'è e mette una copia specchiata accanto, oltre il lato lontano della scatola della selezione: l'altra anta di una coppia, l'altra ala di un edificio. La geometria sciolta che tocca lì si unisce all'originale, come fa sempre la geometria a contatto; per tenerle separate, rendere prima un gruppo l'originale.

All'interno di un gruppo aperto, rosso, verde e blu sono gli assi propri del gruppo.
