---
title: Supporti, spessore delle pareti, svuotamento e riparazione
summary: Vedi dove una stampa ha bisogno di supporti e quanti, trova le pareti troppo sottili da stampare, svuota una parte fino a uno spessore di parete con fori di scarico, e ripara una mesh con ogni correzione elencata.
keywords: stampa 3d, nervatura di supporto, supporto a rottura, stampa inclinata, stampa sul bordo, supporti, anteprima supporti, sporgenza, spessore parete, pareti sottili, ugello, svuota, guscio, foro di scarico, resina, ripara, correggi mesh, non varietà, facce rovesciate, fori, piccoli gusci, auto-intersezione, sovrapposizione, unisci
from: f9845e00
---

Quattro strumenti per preparare un modello per una stampante 3D. Aprire {{ui:Esporta}} › {{ui:Verifica per la stampa 3D (STL o 3MF)…}}; la riga **Strumenti di stampa** della finestra ha {{ui:Anteprima dei supporti}}, {{ui:Spessore delle pareti}}, {{ui:Svuota}} e {{ui:Ripara}}. Ognuno si apre come una scheda sopra la vista; {{ui:Chiudi}} (la croce) la chiude e ne toglie i segni. Una scheda alla volta.

Ogni strumento lavora su ciò che viene stampato: la selezione, oppure tutto ciò che è mostrato se non c'è selezione. {{ui:Svuota}} e {{ui:Ripara}} richiedono un gruppo, un componente o una mesh selezionati, perché lo modificano.

## Anteprima dei supporti

Le facce che si inclinano verso l'esterno più dell'**angolo di sporgenza** rispetto alla verticale sono ombreggiate in rosso, e dai loro bordi scendono verso il piano supporti semplici (in arancione), oppure verso la parte del modello sotto di essi.

- **Angolo di sporgenza**: 45° è ciò che la maggior parte delle stampanti gestisce senza supporto. Alzarlo per una stampante che fa bene i ponti.
- **Colonne**: una colonna dritta ogni 3 mm sotto ogni sporgenza. La stima le conta come un motivo di supporto al 15%.
- **Albero**: i punti vicini si uniscono in un unico tronco sotto il loro punto medio; nessun ramo si inclina più di 45°. Gli alberi di solito richiedono meno materiale e toccano il piano in meno punti.

La scheda dice quanta superficie ha bisogno di supporto, quanti punti di supporto ci sono e quanto materiale occupano circa. I supporti che poggiano sul modello (non sul piano) vengono contati: lasciano dei segni lì. Con un piano della stampante scelto in {{ui:Impostazioni}}, il piano viene disegnato sotto il modello.

:::note
Questa è un'anteprima, non uno slicer: il proprio slicer decide i supporti reali. Su una sporgenza molto grande i punti di supporto vengono distribuiti più ampiamente in modo che l'anteprima resti veloce; la scheda lo dice.
:::

## Nervatura di supporto

Una parte che si inclina, come un cartello piatto stampato in piedi sul suo bordo lungo e inclinato all'indietro di 30°, può essere stampata senza i supporti dello slicer se sotto di essa sta una parete sottile. La **nervatura di supporto** è quella parete: sta sul piano, si ferma a una piccola **distanza** sotto la parte, e tocca la parte solo in una fila di piccoli denti, così si stacca dopo la stampa.

Selezionare un solido e scegliere {{ui:Solidi}} › {{ui:Nervatura di supporto…}} (oppure cercare supporto, nervatura, rottura, inclinato o inclinazione). La riga nella finestra dà la lunghezza della nervatura, l'altezza massima, il volume e il numero di denti, e viene ricalcolata a ogni modifica.

- **Direzione**: lungo il lato più lungo della parte vista dall'alto, oppure lungo X o Y. Per un cartello inclinato scegliere la direzione attraverso l'inclinazione: la cima della parete allora segue la faccia.
- **Spostamento**: sposta la nervatura lateralmente dal centro. **Nervature** e **Spaziatura** ne creano più, distribuite in modo uniforme attorno allo spostamento.
- **Spessore** e **Piede**: la parete è sottile così si spezza; il piede è una striscia più larga e bassa sul piano, così la parete resta in piedi durante la stampa.
- **Distanza** e **Denti**: la parete si ferma a una distanza sotto la parte; un dente ogni tot millimetri colma quella distanza e arriva 0,05 mm dentro la parte. Se la nervatura si attacca troppo, allargare la distanza o distanziare i denti più o meno. Se si stacca, rendere la distanza più piccola o aggiungere denti.
- **Appoggia sul piano di terra**: disattivato, il piano è il punto più basso del solido; attivato, le nervature arrivano fino al piano di terra.

La nervatura viene rifiutata quando la parte già poggia sul piano lungo la linea, quando è selezionato più di un elemento, o quando la selezione non è un solido chiuso.

:::note
Le cifre sono valori di partenza: regolarle sulla propria stampante. La nervatura è un solido a sé, in un nuovo gruppo accanto alla parte; si stampa con la parte. Non segue la parte se la si sposta o ruota in seguito: rifarla. La parte stessa non viene modificata.
:::

## Spessore delle pareti

Ogni faccia viene misurata in linea retta attraverso il solido fino all'altro lato. Le pareti sotto lo **spessore minimo di parete da consentire** sono rosse, e quelle sotto una volta e mezza tanto sono arancioni: si stampano, ma potrebbero venire deboli.

Le aree sottili sono elencate, prima la più sottile, con quanto sono sottili e quanto sono grandi. {{ui:Mostra}} gira la telecamera verso di esse.

Una stampante non può fare una parete più sottile di circa due larghezze del suo ugello: 0,8 mm per il comune ugello da 0,4 mm (il valore iniziale). Le stampanti a resina fanno meno; controllare la guida della propria stampante.

Su un modello molto grande solo alcune facce lanciano un raggio, e le altre prendono lo spessore dei vicini; la scheda dice quante ne sono state misurate.

## Svuota

Svuotare mantiene l'esterno com'è ed elimina l'interno, lasciando pareti spesse quanto richiesto. Le stampe in resina usano meno resina e tirano meno sul piano di stampa; le stampe a filamento usano meno plastica di quanto farebbe il riempimento.

1. Selezionare il gruppo, il componente o la mesh, poi aprire {{ui:Svuota}}.
2. Impostare la **parete** (2 mm per iniziare) e quanto sono larghi i **fori di scarico**.
3. Per una stampa in resina, fare clic su {{ui:Posiziona un foro di scarico}}, poi fare clic sull'esterno del modello dove va: in basso, vicino al piano di stampa, così la resina liquida esce. Posizionarne quanti servono; ognuno appare come un cerchio blu ed è elencato con {{ui:Rimuovi}}.
4. {{ui:Anteprima}} dice quanto materiale viene tolto dallo svuotamento.
5. {{ui:Svuotalo}} applica la modifica: un solo passo che {{key:Mod+Z}} annulla.

Il risultato è un solido chiuso che il controllo di stampa 3D accetta: ModelCraft lo verifica prima e non cambia nulla se non passerebbe. Dove il modello è più sottile di due pareti, resta pieno. Il risultato è un gruppo le cui facce piane sono facce singole, quindi si può continuare a modellarlo con {{ui:Spingi/tira}}; una parte curva svuotata sulla griglia fine di solito ha troppe facce per questo e diventa una mesh, e la riga di stato dice quale dei due.

:::tip
Per la maggior parte delle forme l'interno è l'esterno spostato verso l'interno esattamente della parete. Dove angoli o parti sottili rendono impossibile questo, ModelCraft segue l'esterno alla distanza della parete su una griglia fine; la scheda dice poi quanto è vicino (entro una frazione di millimetro).
:::

## Ripara

{{ui:Ripara}} esamina la parte selezionata nel modo in cui la vedrebbe lo slicer della stampante, sistema ciò che può sistemare in sicurezza ed elenca ogni correzione:

| Corregge | Cosa significa |
|---|---|
| Triangoli senza area | eliminati |
| Un triangolo disegnato due volte | ne viene conservata una copia; una faccia disegnata due volte, schiena contro schiena, senza spessore, viene rimossa |
| Pezzi vaganti sotto 0,5 mm | rimossi |
| Triangoli rivolti nel verso sbagliato | girati in modo da corrispondere ai vicini |
| Fori, piatti o no | chiusi con un ventaglio di nuovi triangoli dal centro di ogni foro |
| Un pezzo rovesciato | girato verso l'esterno (una cavità dentro un altro pezzo viene lasciata com'è: è pensata per essere rivolta verso l'interno) |

{{ui:Correggi quelli sicuri}} applica tutte queste correzioni in un unico passo che {{key:Mod+Z}} annulla, e la riga di stato elenca ogni correzione. La parte riparata diventa un gruppo le cui facce piane sono facce singole. Se ancora non si chiude (rimane qualcosa sotto **Lasciato a te**), oppure avrebbe troppe facce per un gruppo, diventa una mesh: le sue facce restano triangoli, e le facce piane continuano ad apparire piatte. La riga di stato dice quale dei due. {{ui:Unisci parti sovrapposte}} funziona allo stesso modo.

Ciò che non si può correggere in sicurezza è elencato sotto **Lasciato a te** e segnato in viola nella vista, con {{ui:Mostra}}:

- **Spigoli dove si incontrano tre o più facce**: decidere quale faccia appartiene e cancellare le altre.
- **Un pezzo che attraversa se stesso**: spostare o ridisegnare quella parte. Vedere [Intersecare facce](topic:intersect).
- **Fori troppo grandi o troppo intricati per chiuderli**: disegnare facce attraverso di essi.
- **Pezzi separati che si sovrappongono**: gli slicer li uniscono comunque. {{ui:Unisci parti sovrapposte}} li rende un unico corpo chiuso (ricostruisce le facce dove si incontrano, quindi è un pulsante separato, mai usato al posto dell'utente).

Per i gruppi spingi/tira si possono anche correggere uno alla volta in {{ui:Informazioni sull'entità}} › {{ui:Mostra problemi}} / {{ui:Correggi}}, che mantiene le facce disegnate. Vedere [Strumenti solidi](topic:solids).

Correlati: [Preparare un modello per la stampa 3D](topic:print-3d) · [Vaso e vasetto](topic:vase-and-pot) · [Griglia contenitore e base](topic:grid-bin-and-baseplate) · [Lo stile Principiante](topic:beginner) · [Non ancora implementato](topic:not-built-yet#3d-printing)
