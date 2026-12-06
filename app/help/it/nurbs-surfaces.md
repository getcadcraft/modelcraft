---
title: Superfici a forma libera (NURBS)
summary: Curve e superfici lisce per gusci di prodotti, carrozzerie e scafi — loft, sweep, reti di curve, patch a quattro spigoli, raccordi, ritagli — con continuità G0, G1 e G2 misurata sulle superfici esatte, solidi con unione, sottrazione e intersezione, viste zebra e di curvatura, facce adattate a una scansione con l'errore misurato, e file STEP o IGES.
keywords: tween, intermedie, curve tra due curve, nurbs, scansione, reverse engineering, adatta, mesh a superficie, nuvola di punti, stl, ritaglio, ritagliato, foro, taglia, solido, solidi, booleana, unione, sottrazione, intersezione, differenza, cuci, chiuso, forma libera, superficie, superfici, b-spline, bspline, curva, spline, loft, sweep, guida, rete, coons, patch, raccordo, corrispondenza, continuità, g0, g1, g2, tangente, curvatura, zebra, punti di controllo, nodi, grado, step, iges, classe a, isocurva, isoparametrica, curva su superficie, estrai curva, u, v
from: 035f16db
---

Il pannello **Superfici** crea curve e superfici lisce del tipo usato per gusci di prodotti, carrozzerie e scafi: NURBS, la stessa matematica usata da altri modellatori di superfici. Tutto viene misurato sulle superfici esatte, mai sui triangoli che si vedono. Le dimensioni nel pannello sono in **millimetri**, qualunque sia l'unità che mostra il modello.

Aprirlo dal pannello destro: {{ui:Superfici}} › {{ui:Apri il pannello Superfici}}. Un modello che ha già superfici lo apre da solo.

## Come funziona un comando

1. Premere un comando (per esempio **Loft**). Il pannello dice cosa gli serve ancora: punti, curve, uno spigolo di superficie o un estremo di curva.
2. Sceglierli: fare clic nella vista 3D, oppure premere **Scegli** (o i pulsanti spigolo ed estremo) accanto a ciascuno nell'elenco. Per uno spigolo, fare clic vicino a quello spigolo della superficie.
3. Controllare le opzioni (grado, tolleranza, continuità, …) e premere **Crea**.

Le curve da punti prendono i punti digitati uno per riga (`x, y, z` in mm), oppure **Scegli punti nella vista**: ogni clic usa lo stesso aggancio degli strumenti di disegno; premere <kbd>Invio</kbd> o fare doppio clic per finire, <kbd>Esc</kbd> per fermarsi.

## Curve

- **Curva attraverso punti** passa per ogni punto. **Curva per punti di controllo** segue invece una gabbia di punti.
- **Inserisci nodo**, **Alza grado** e **Abbassa grado** cambiano come è descritta una curva senza spostarla (l'abbassamento viene rifiutato quando la curva si sposterebbe più della tolleranza). **Ricostruisci curva** le dà un nuovo numero di punti di controllo e dice quanto si è spostata.
- **Abbina curva** fa incontrare un estremo di una curva con quello di un'altra con G0 (si toccano), G1 (stessa direzione) oppure G2 (anche stessa curvatura). **Raccordo curva** aggiunge una nuova curva tra due estremi.
- **Unisci curve** e **Dividi curva**.
- **Curve intermedie** (0.12) crea un certo numero di curve tra due curve scelte: digitare **quante** (da 1 a 500) e come vengono abbinati i punti. **Parametro** (il predefinito) rende compatibili le due curve senza cambiarne la forma e le fonde esattamente, quindi due cerchi danno cerchi di dimensioni intermedie. **Lunghezza d'arco** abbina i punti alla stessa quota della lunghezza di ogni curva e adatta il risultato entro la tolleranza. **Riadatta** adatta di nuovo ogni nuova curva con meno punti di controllo entro la tolleranza. Se le due curve vanno in senso opposto, la seconda viene girata, quindi non c'è torsione. Le nuove curve vengono aggiunte come curve e le due curve scelte restano; la riga del risultato dice quante ne sono state create e il massimo errore di adattamento.

## Superfici

- **Loft** attraverso due o più curve, **Superficie rigata** tra due, **Estrudi curva**, **Rivoluzione curva**.
- **Sweep lungo una guida** porta un profilo lungo un percorso senza torcerlo; **Sweep lungo due guide** mantiene le estremità del profilo su entrambe le guide. Gli sweep sono adattati: la riga di stato dice quanto è rimasto vicino allo sweep vero.
- **Superficie da rete di curve** passa attraverso una griglia di curve (le prime scelte sono i profili, le altre le guide). **Patch da quattro spigoli** riempie quattro curve che si incontrano nei loro angoli.
- **Abbina superficie** fa incontrare uno spigolo di superficie con un vicino con G0, G1 o G2; **Raccordo superficie** aggiunge una superficie tra due spigoli.
- **Superficie di offset**, **Estendi superficie** (la superficie prosegue come stava andando), **Ricostruisci superficie**, e nodi e grado per le superfici.

## Controllo della qualità

La tabella **Spigoli condivisi** elenca ogni spigolo che due superfici condividono, con la distanza (mm), l'angolo tra di esse (°) e il salto di curvatura (1/mm), e se questo lo rende G0, G1 o G2. Uno spigolo peggiore di quanto richiesto compare anche in **Problemi** (il pulsante ⚠ nella barra dell'app) con una correzione **Abbina**.

**Mostra come** › **Strisce zebra** e **Curvatura (gaussiana)** derivano dalla superficie esatta: le strisce che proseguono senza interruzione attraverso uno spigolo indicano G1; le strisce che mantengono anche la loro larghezza indicano G2. La curvatura è blu dove la superficie è una sella, rossa dove è una cupola e bianca dove è piana. **Punti di controllo** disegna le reti di controllo.

G0–G2 vengono misurate in 33 punti per spigolo. **G3 e la qualità "classe A" non vengono misurate** e non sono dichiarate.

### Pettine di curvatura e isocurve

Due caselle si trovano accanto a **Mostra come**.

- **Pettine di curvatura** disegna un pettine su ogni curva e sui quattro spigoli di ogni superficie: in 65 punti lungo la curva, un dente che punta lontano dal centro della curva, lungo quanto la curvatura in quel punto. Una sola scala serve a tutti i pettini, scelta in modo che il dente più lungo sia un decimo della curva più lunga, così si possono confrontare le curve tra loro; una linea unisce le punte dei denti. Sotto la casella il pannello stampa la massima curvatura (1/mm) e il raggio che significa (mm). Una curva dritta non ha denti. I numeri vengono dalla curva esatta, non dalle linee disegnate.
- **Isocurve** disegna 4, 8, 16 o 32 linee in ogni direzione su ogni superficie mostrata (linee a u e v costanti, equispaziate nei parametri propri della superficie). Mostrano come è disposta la superficie e dove è densa o allungata.

Entrambe cambiano solo il modo di guardare; non vengono salvate nel file. Gli elementi nascosti non mostrano nessuna delle due.

### Inverti normale

**Inverti normale** (nel gruppo Superfici) rovescia una superficie: stessa forma, ma il lato che guardava verso di sé ora è il retro. Scegliere la superficie e premere Esegui. Un ritaglio segue la superficie. Una faccia di un solido non viene rovesciata (le facce di un solido puntano sempre fuori da esso), e il pannello lo dice. Annulla restituisce il primo lato.

### Estrarre un'isocurva

**Isocurva** (nel gruppo Superfici) conserva la curva di una superficie in un punto che si digita, come curva a sé. Usarla come guida o sezione per un altro comando, oppure per misurare lungo la superficie. Scegliere la superficie, impostare le opzioni e premere Esegui.

- **Direzione**: **Lungo u** dà una curva che corre nella direzione u, **Lungo v** una che corre nella direzione v, **Entrambe** crea i due insiemi.
- **Dove (da 0 a 1)**: la quota dell'intervallo proprio della superficie nell'altra direzione (0,5 è a metà). Viene usata quando **Quante** è 1; fuori da 0 a 1 viene rifiutata con parole e non si crea nulla.
- **Quante** (da 1 a 64): con più di una, le curve vengono distribuite in modo uniforme. **Includi gli estremi** attivato mette la prima e l'ultima sui due spigoli; disattivato lascia fuori gli spigoli.

Le curve sono esatte (non vengono adattati punti) e ciascuna è una curva libera nell'elenco: ogni comando di curva la accetta. La curva non segue la superficie se la superficie cambia in seguito. Su una superficie ritagliata la curva corre per tutta la superficie sotto il ritaglio, e il pannello lo dice. È ammessa una faccia di un solido; il solido non cambia. Annulla rimuove tutte le curve di una esecuzione.

Non ancora implementato: una curva legata alla superficie, un clic sulla superficie per indicare dove, isocurve in uno schizzo PartCraft, una curva tagliata sul ritaglio.

## Ritagliare una superficie

Il gruppo **Ritaglio** taglia una superficie senza cambiarne la forma: la superficie mantiene tutti i suoi punti di controllo, e viene mostrata, contata e scritta solo la parte dentro il contorno. **Ritaglia su un rettangolo** e **Ritaglia con un cerchio** lavorano su una quota (da 0 a 1) della superficie in ogni direzione, quindi non richiedono di scegliere nulla nella vista; **Ritaglia con una curva** prende una curva chiusa che giace sulla superficie (viene proiettata sulla superficie, e rifiutata con parole se è aperta o più lontana della tolleranza). Spuntare **Taglia un foro** per rimuovere l'interno del contorno; lasciarlo disattivato per mantenere solo l'interno. Una superficie può avere un contorno mantenuto e un numero qualsiasi di fori; un contorno che ne attraversa un altro viene rifiutato. **Rimuovi il ritaglio** mostra di nuovo l'intera superficie. Gli spigoli tagliati seguono esattamente il contorno; Annulla del pannello riporta indietro un ritaglio come qualsiasi altro passo.

STEP porta il ritaglio come limiti della faccia e IGES come superficie ritagliata (entità 144); entrambi lo rileggono.

## Solidi e booleane

Il gruppo **Solidi** trasforma le superfici in corpi chiusi e li combina. Un solido qui è un insieme di superfici del pannello che insieme chiudono un volume; le sue facce restano superfici NURBS esatte con i loro ritagli.

- **Solido cubo**, **Solido cilindro** e **Solido sfera** ne creano uno da dimensioni digitate (in mm): un cubo di sei facce piane, un cilindro con un lato tondo e due estremità piane ritagliate sul cerchio, una sfera di una superficie di rivoluzione.
- **Solido da superfici** raggruppa le superfici create da sé. Sceglierle, oppure non sceglierne nessuna per usare tutte le superfici mostrate che non sono ancora in un solido. Vengono cucite entro la tolleranza: se non si chiudono, nulla cambia e il pannello dice quanti spigoli restano aperti e quanto devono essere vicini.
- **Unione**, **Sottrai** (il secondo solido viene tolto dal primo) e **Interseca** (solo ciò che hanno in comune) prendono due solidi: fare clic su una faccia di ciascuno nella vista, oppure premere **Scegli** nell'elenco **Solidi**. Spuntare **Mantieni i due solidi** per lasciarli accanto al risultato.

Una booleana mantiene ogni faccia sulla sua superficie esatta e la taglia con nuovi contorni di ritaglio lungo l'intersezione. La riga del risultato dà i numeri misurati: quanto i punti del motore di solidi hanno dovuto spostarsi per stare sulle superfici esatte (mai più della tolleranza), quanto i punti di intersezione sono vicini a entrambe le superfici (di solito pochi milionesimi di millimetro), il volume, e se le nuove facce si richiudono quando vengono cucite di nuovo dalle loro superfici esatte. I volumi sono misurati su triangoli entro la tolleranza (0,05 mm se non se ne imposta un'altra), quindi il volume di una sfera o di un cilindro risulta leggermente sotto quello esatto: una tolleranza più piccola si avvicina. Una booleana che non si può fare in modo pulito (i solidi non hanno nulla in comune, un contorno si incrocerebbe da solo) viene rifiutata con parole e non cambia nulla. Una booleana è un passo dell'**Annulla** del pannello.

Nell'elenco **Solidi**, **Scomponi** mantiene le facce come semplici superfici; il cestino rimuove il solido e le sue facce.

**Aggiungi al modello** (nell'elenco **Solidi**) mette una copia del solido nel modello come un unico gruppo chiuso, con le sue facce in triangoli entro 0,05 mm, in un passo dell'Annulla del modello. Poi funziona con l'**Unione**, la **Sottrazione** e l'**Intersezione** del modello stesso, lo spingi/tira e il controllo per la stampa 3D; il solido esatto resta nel pannello.

## Raccordi e ispessimento

**Raccordo tra facce** arrotonda lo spigolo dove si incontrano due facce di uno stesso solido: scegliere le due facce (nella vista, oppure con **Scegli** nell'elenco), digitare il **raggio** e, per un raggio che cambia lungo lo spigolo, il **raggio all'estremo** (0 mantiene un solo raggio). Una sfera di quel raggio viene fatta rotolare lungo lo spigolo toccando entrambe le facce; il raccordo è l'arco circolare esatto che lascia in ogni punto, unito in un'unica superficie, e le due facce vengono ritagliate dove la sfera le tocca. Uno spigolo esterno perde materiale, un angolo interno ne guadagna. La riga del risultato dà ciò che è stato misurato: quanto la superficie di raccordo è lontana dalla sfera rotolante tra i punti da cui è stata costruita (si aggiungono punti finché non è entro un quarto della tolleranza), il massimo angolo tra il raccordo e ciascuna faccia lungo le linee di contatto, e gli stessi numeri di un'Unione. Un raggio che non entra (la sfera uscirebbe da una faccia, oppure una faccia curva più stretta del raggio) viene rifiutato nominando la faccia, e non cambia nulla.

**Raccordo di più spigoli** arrotonda molti spigoli in un passo: scegliere le due facce del primo spigolo, poi le due facce del successivo, e così via (una faccia può essere in più coppie, per esempio la faccia superiore di un box in quattro di esse); tutti gli spigoli ricevono il raggio digitato. Ogni arrotondamento viene calcolato sul solido com'era, poi vengono tagliati uno dopo l'altro, quindi l'ordine non conta. Dove due spigoli arrotondati si incontrano in un angolo i cui altri spigoli restano netti, i due raccordi si intersecano lungo la loro curva di intersezione (una piega). Dove tre spigoli esterni arrotondati di tre facce piane a squadra tra loro si incontrano con un raggio, l'angolo è una **patch sferica** tangente a tutti e tre i raccordi (deselezionare **Angoli** per ottenere invece l'angolo piegato); uno spigolo deve essere lungo almeno il doppio del raggio dove entrambe le sue estremità sono tali angoli. La riga del risultato dice quanti spigoli sono stati arrotondati e come sono venuti gli angoli. Gli spigoli interni possono essere arrotondati insieme, ma un risultato che non si richiude viene solo segnalato (la riga lo dice), quindi controllarlo.

**Ispessisci in un solido** dà a una superficie uno spessore: sceglierla, digitare lo **spessore**, e spuntare **Altro lato** per farla crescere dall'altra parte. La faccia di offset viene adattata alla superficie e misurata rispetto ad essa (la riga del risultato dà la massima differenza dallo spessore); le pareti seguono ogni spigolo e ogni contorno di ritaglio. Se la superficie si curva più stretta dello spessore da quel lato, oppure un'altra parte di essa giace più vicina dello spessore, viene rifiutata nominando la superficie e il punto, e non cambia nulla.

## Annulla, il file, STEP e IGES

Il pannello ha il proprio **Annulla** e **Ripristina** (un passo per comando). Le superfici vengono salvate nel file `.modelcraft` con il modello; non fanno parte dell'annullamento del modello, come i materiali del file.

**STEP…** (AP242) e **IGES…** salvano curve e superfici esattamente come sono (curve e superfici B-spline, niente trasformato in triangoli). Ogni superficie è una propria faccia, con il suo ritaglio; un solido viene scritto come un'unica shell chiusa, con ogni spigolo condiviso dalle sue due facce come si aspettano gli altri programmi CAD (la riga di stato dice quanti solidi sono stati scritti in quel modo). In IGES lo stesso solido è un unico B-rep solido a varietà (entità 186 sopra la shell chiusa 514, facce 510, cicli 508, un elenco di spigoli 504 e un elenco di vertici 502); un solido le cui facce non si accoppiano spigolo per spigolo viene scritto come facce separate, e la riga lo dice. **Importa…** rilegge un solido del genere come solido, da STEP e da IGES. Legge curve e superfici scritte in questo modo, e set di patch `.ccnurbs`; i solidi STEP di altri programmi si aprono con File › Importa come mesh.

## Superfici da una scansione (reverse engineering)

Selezionare la mesh scansionata nel modello (se non c'è selezione, si intende tutto ciò che è mostrato), aprire **Superfici**, e nel gruppo **Scansione** scegliere **Adatta superfici alla scansione**. Lo strumento cerca **piani**, **cilindri**, **sfere** e **coni** (le superfici esatte di cui è fatta una parte lavorata; ogni riga mostra il raggio o il semiangolo trovato), trova **raccordi** (spigoli e angoli arrotondati: un piccolo cilindro o una sfera che entra tangente in due o più altre facce, mostrato con il suo raggio e le facce che unisce), **raccordi di bordo** (un toro: lo spigolo arrotondato dove una faccia piana incontra un cilindro o un cono, mostrato con il suo raggio e il raggio dell'anello), e **raccordi variabili** (uno spigolo arrotondato il cui raggio cambia lungo di esso, mostrato con il raggio a ogni estremo), adatta **una patch a forma libera** a un pezzo liscio e leggermente curvo, e ritaglia ogni faccia sul contorno della parte di scansione da cui proviene, così i fori e gli angoli restano. Opzioni: la **tolleranza** (quanto, in mm, un punto della scansione può essere lontano da un piano o un cilindro e ancora appartenervi, e il bersaglio per una patch a forma libera), il **pezzo più piccolo** (una quota dell'area della superficie) e le **facce più numerose**. La stessa scansione e le stesse opzioni danno sempre le stesse facce.

Il risultato è una tabella, una riga per faccia: il suo tipo, da quanti triangoli deriva, e l'errore **misurato dalla scansione alla faccia** (rms, il più grande, e la quota di punti entro la tolleranza). I punti misurati sono i vertici della scansione e il centro di ogni triangolo. L'errore non si misura nell'altro senso (faccia alla scansione), quindi una faccia che si estende oltre la scansione non apparirebbe. La nota sotto la tabella dice anche quanta area era troppo piccola per essere adattata. Nella vista, i punti della scansione sono colorati dalla loro **mappa di deviazione**: blu sulla faccia, verde a metà della tolleranza, rosso alla tolleranza o oltre (deselezionare **Mostra la mappa di deviazione** per nasconderla). I pezzi che si ripiegano su se stessi (un tubo chiuso adattato con patch a forma libera, per esempio) vengono elencati come non adattati, mai forzati in una sola superficie.

**Cuci le superfici in un solido** cuce in un unico solido chiuso ogni superficie mostrata che non è in un solido. Le facce della scansione si toccano solo entro l'errore proprio della scansione, quindi prova la più piccola distanza di giunzione che chiude (mai più della **distanza di cucitura** impostata) e rifiuta con parole quando le facce non si chiudono. Non copre mai un vuoto. Un box con spigoli arrotondati si cuce quando i suoi raccordi sono stati trovati come facce proprie; la distanza di giunzione che ha chiuso è nel risultato. Il solido poi funziona con Unione, Sottrai, Interseca e **Aggiungi al modello**.

Cosa non fa: un **raccordo di bordo** (un toro) viene cercato solo attorno all'asse di un cilindro o di un cono già trovato, e un **raccordo variabile** solo lungo uno spigolo abbastanza dritto (le sue sezioni sono tagliate a squadra rispetto a una direzione); altrove vengono fuori come patch a forma libera quando sono abbastanza lisci, e altrimenti lasciati fuori; sfere, coni e raccordi vengono trovati per campionamento casuale, quindi uno molto piccolo (pochi triangoli) può sfuggire; la mappa di deviazione mostra la distanza dalla scansione alle facce, non l'inverso; le scansioni molto grandi (oltre 300.000 triangoli) vengono rifiutate qui. Le facce di un cilindro a giro completo vengono ritagliate attorno ai fori, con la cucitura messa dove non c'è un foro. Verificare ogni faccia rispetto alla scansione prima di fidarsene.

## Superfici da una gabbia SubD

Selezionare un oggetto mesh fatto di quadrilateri (per esempio **Aggiungi › Griglia** nell'area di lavoro Mesh, modellata a piacere), aprire **Superfici**, e nel gruppo **Gabbia SubD** scegliere **Gabbia SubD in superfici esatte**. La mesh viene letta come gabbia di suddivisione: ogni quadrilatero i cui quattro angoli hanno ciascuno quattro spigoli, con i suoi vicini tutt'intorno, diventa una superficie B-spline bicubica che è esattamente la superficie liscia (Catmull-Clark) della gabbia in quel punto, non un'approssimazione, e le superfici vicine si incontrano in modo liscio. La riga del risultato dice quanti quadrilateri sono diventati superfici e perché gli altri no: quadrilateri sul bordo della mesh, quadrilateri che toccano un angolo con tre, cinque o più spigoli, e quadrilateri i cui vicini non si chiudono. Viene usata la mesh di base, non il risultato dei suoi modificatori. Le superfici sono superfici ordinarie del pannello: controllarle, ritagliarle, e **Esporta › STEP** o **IGES** le scrive esattamente.

## Non ancora implementato

Arrotondare spigoli che si incontrano in un angolo di facce curve o con raggi diversi (una fusione di vertici), un raccordo tra facce che non si toccano, un raccordo interno che termina su una faccia inclinata o curva, e booleane e raccordi calcolati sulle superfici senza triangoli (qui il motore di solidi lavora su triangoli entro la tolleranza, e ogni punto viene poi rimesso sulle superfici esatte).
