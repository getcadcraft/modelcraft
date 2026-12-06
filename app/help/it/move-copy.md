---
title: Spostare, copiare e creare serie
summary: Sposta le cose cliccando o con una distanza esatta, copiale con un tasto modificatore, e crea una fila di copie equidistanti.
keywords: sposta, copia, duplica, serie, fila, spaziatura, divide, offset, allunga, colonne, ripeti, copia multipla, distribuisci, casuale, seme, girasole, spirale, distribuzione
from: 295e569e
---

{{ui:Sposta}} ({{key:M}}) sposta ciò che è selezionato da un punto a un altro. Tenendo premuto un tasto modificatore diventa una copia, e dopo una copia si può digitare quante altre se ne vogliono.

## Spostare qualcosa

1. Selezionare ciò che si vuole spostare (vedere [Selezionare elementi](topic:select)). Se non è selezionato nulla, Sposta prende ciò su cui si fa clic.
2. Premere {{key:M}}.
3. Fare clic su un punto da cui partire. Scegliere qualcosa di significativo, come un angolo: quel punto finirà esattamente dove si fa clic dopo.
4. Muovere il puntatore. La selezione segue. Si aggancia a punti, spigoli e alle direzioni rosso, verde e blu come fa una linea.
5. Fare clic dove deve andare il punto, oppure digitare una distanza e premere {{key:Enter}}.

   La punta della barra di stato torna a "Fare clic su un punto da cui spostare…" per lo spostamento successivo.

Una distanza digitata va nella direzione verso cui si punta. Si può anche digitare un offset esatto, `<2m,0,0>` (2 m lungo il rosso), oppure una destinazione esatta per il punto scelto, `[0,0,0]` (l'origine). Vedere [Digitare misure esatte](topic:value-box).

Per spostare lungo un solo asse, premere un tasto freccia dopo il primo clic: {{key:Right}} blocca sul rosso, {{key:Left}} sul verde, {{key:Up}} sul blu. Premere di nuovo la stessa freccia per sbloccare.

## Spostare una parte di una forma la allunga

La geometria non raggruppata è collegata. Se si seleziona una sola faccia o alcuni spigoli e li si sposta, le facce attaccate ad essi si allungano per seguire. Spostare la faccia superiore di un box di lato, e il box si inclina; spostare uno spigolo del tetto, e il tetto cambia pendenza. Le facce che non possono più restare piane si ripiegano in triangoli.

Per spostare un intero oggetto senza allungarlo, selezionarlo tutto prima (triplo clic), oppure meglio ancora renderlo un gruppo o un componente (vedere [Gruppi e componenti](topic:groups-components)).

## Copiare qualcosa

1. Selezionare ciò che si vuole copiare.
2. Premere {{key:M}}.
3. Tenere premuto {{key:Ctrl}} (oppure {{key:Alt}}) e fare clic sul punto da cui partire. Su un Mac, {{key:Mod}} oppure {{key:Alt}} fa lo stesso. La punta dice "Ctrl sposta invece", il che significa che si sta copiando.

   Si può anche premere e rilasciare {{key:Ctrl}} o {{key:Alt}} dopo il primo clic per passare tra spostare e copiare.

4. Fare clic dove andrà la copia, oppure digitare una distanza e premere {{key:Enter}}.

   L'originale resta dov'era, e la copia risulta selezionata.

## Copiare, tagliare, incollare e duplicare

- {{key:Mod+C}} copia la selezione, {{key:Mod+X}} la taglia (copia, poi cancella), {{ui:Copia}} e {{ui:Incolla}} sono anche pulsanti nel gruppo {{ui:Modifica}} della barra degli strumenti, e {{ui:Altro}} accanto ad essi ha taglia, incolla nella stessa posizione e duplica.
- {{key:Mod+V}} incolla: il contorno della copia segue il puntatore, agganciandosi come ogni strumento, e un clic la posa con il suo angolo più basso lì. {{key:Esc}} annulla.
- {{key:Mod+Shift+V}} incolla nella stessa posizione, esattamente dove la copia è stata presa — utile per spostare qualcosa in un gruppo che si è aperto.
- {{key:Mod+D}} ({{key:Shift+D}} nello stile Modellatore) duplica: una copia viene creata e si sposta subito con il puntatore; fare clic per posarla, digitare una distanza, oppure premere {{key:Esc}} per lasciarla. Subito dopo, digitare `3x` per più copie di seguito.

Un gruppo incollato diventa un nuovo gruppo. Un componente incollato è un altro posizionamento dello stesso componente, quindi modificarne uno cambia ancora tutti. Le copie si incollano anche in un'altra scheda di ModelCraft di questo browser (vi arrivano come nuove definizioni).

## Una fila di copie

Subito dopo una copia, mentre {{ui:Sposta}} è ancora lo strumento:

- Digitare `3x` (oppure `*3`) e premere {{key:Enter}} per tre copie di seguito, ognuna alla stessa spaziatura della prima copia. Si ottengono tre nuove copie oltre all'originale.
- Digitare `/3` e premere {{key:Enter}} per dividere invece: tre copie distribuite in modo uniforme dall'originale fino a dove si è messa la prima copia, con l'ultima in quel punto. Usarlo per riempire una distanza: mettere una copia all'estremità lontana, poi dividere.

Si può digitare subito un altro numero: `5x` sostituisce la fila `3x`. La punta ricorda: "Copiato. Digitare 3x per più copie di seguito, oppure /3 per dividere la distanza."

### Esempio: colonne ogni 6 metri

1. Creare una colonna e renderla un componente ({{key:G}}), così tutte le copie cambiano insieme in seguito.
2. Premere {{key:M}}, tenere premuto {{key:Ctrl}} e fare clic sull'angolo di base della colonna.
3. Spostarsi lungo l'asse rosso e digitare `6m`, poi {{key:Enter}}.
4. Digitare `4x` e {{key:Enter}}. Si hanno cinque colonne, distanti 6 m.

Una serie di copie identiche può essere resa diversa: selezionarle tutte e usare {{ui:Scala ciascuno…}} (vedere Ruotare e scalare) per ridimensionare ognuna attorno al proprio centro, a caso o come sfumatura.

## Distribuire copie

Un sassolino, un borchia o una piccola pianta, e si vogliono duecento di essi su una superficie, non in file. Rendere la cosa un gruppo o un componente, selezionare le facce su cui deve posarsi (oppure non selezionare nulla), e scegliere {{ui:Distribuisci copie…}} (menu Modifica e Oggetto). La finestra elenca i gruppi e i componenti del gruppo che si sta modificando: spuntare ciò che copiare, e dare a ognuno un peso (i pesi 3 e 1 danno circa tre copie del primo per ogni copia del secondo). Ciò che era selezionato è già spuntato. Le facce selezionate sono l'area; con nessuna selezionata, le copie stanno sul terreno, su un cerchio o un rettangolo attorno all'origine propria del gruppo.

Tre disposizioni:

- **Casuale**: posiziona le copie a caso sull'area, con più copie dove le facce sono più grandi. Indicare un numero di copie, oppure copie per metro quadrato, e una distanza minima se due non possono stare più vicine. Se l'area non ha spazio, la finestra dice quante non si sono potute posare.
- **Girasole**: il motivo della testa del girasole. La copia numero k sta a k × 137,5° e a una distanza di spaziatura × √k dal centro dell'area; le copie che cadrebbero fuori dalle facce vengono escluse, e la finestra dice quante.
- **Spirale**: copie lungo una spirale con un numero di giri, da un raggio a un altro, a un passo di distanza (la distanza in linea retta tra vicini). Con un'elevazione per giro la spirale sale in aria; con elevazione 0 le copie vengono fatte cadere sulle facce.

**Provare.** Disegnare una faccia quadrata di 2 m e un piccolo cono, e rendere il cono un gruppo. Selezionare la faccia quadrata e scegliere {{ui:Distribuisci copie…}}. Spuntare il cono, scegliere Casuale, impostare il numero a 50, la distanza minima a 100 mm, il seme a 7, e premere OK: cinquanta coni si posano sulla faccia, nessuno più vicino di 100 mm, e un {{ui:Annulla}} li rimuove tutti. Rifarlo con seme 7 per gli stessi posti, oppure seme 8 per altri. Poi scegliere Girasole con numero 200 e spaziatura 60 mm per il motivo a testa di girasole attorno al centro della faccia. Su una faccia più piccola la finestra dice quante cadranno fuori prima di premere OK.

**Seme.** I posti e le differenze vengono da un numero, il seme. Lo stesso seme e le stesse impostazioni danno lo stesso risultato, quindi si può tornare indietro; {{ui:Nuovo seme}} ne sceglie un altro. I posti e le variazioni hanno flussi separati, quindi cambiare l'intervallo di dimensioni o la rotazione non sposta nessuna copia.

**Come differisce ogni copia.** Un fattore di dimensione tra due numeri, una rotazione attorno al proprio asse verticale (fino all'angolo che si indica in entrambi i sensi), un'inclinazione fino a un angolo, e "più grande verso l'esterno" per rendere le copie più grandi (o più piccole) allontanandosi dal centro. Le copie stanno a squadra sulla faccia; spuntare Verticale per tenerle in piedi lungo la verticale anche su una faccia inclinata.

La finestra calcola il "n copie" a ogni modifica senza costruire nulla. Sopra 5000 avvisa; sopra 20000 rifiuta e dice il numero. OK costruisce un nuovo gruppo che contiene le copie, come un solo passo di annullamento, e lo seleziona. {{ui:Distribuisci di nuovo}} prende un nuovo seme e sostituisce il gruppo appena creato (di nuovo un solo passo di annullamento per volta). Un gruppo che si copia viene prima trasformato in componente, così le copie sono istanze di una sola definizione e il file resta piccolo; l'originale resta dov'è.

Questo è diverso dalla Distribuzione della vista live, che disegna soltanto piante, rocce e persone della libreria nella vista live: vedere [Distribuire piante, rocce e persone](topic:live-view#scatter-plants-rocks-and-people). Distribuisci copie crea copie reali nel modello.

Non ancora implementato: forme ramificate come alberi e coralli, ciuffi, distribuzione lungo una curva disegnata, copie che si tengono lontane da altri oggetti, un campo di rumore da un'immagine. Le facce vengono prese nel gruppo che si sta modificando; le facce di un gruppo non aperto non vengono usate.

## Da sapere

- Premere {{key:Esc}} prima del secondo clic per annullare; tutto torna dov'era.
- Sposta funziona dentro il gruppo che si sta modificando. Per spostare un intero gruppo, chiuderlo prima e selezionarlo dall'esterno.
- Con {{ui:Collisione}} attivo (in basso a destra, e nelle [impostazioni di ModelCraft](topic:settings#solids-stop-where-they-touch)), uno spostamento si ferma dove la selezione tocca un altro solido invece di attraversarlo. Fare clic su {{ui:Collisione}} per disattivarlo per uno spostamento che deve passare attraverso.
- Per mettere una copia dentro un altro gruppo: copiarla, aprire l'altro gruppo e incollare ({{key:Mod+Shift+V}} la tiene nella stessa posizione).
