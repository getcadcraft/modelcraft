---
title: Modificatori su una mesh, un gruppo o un componente
summary: Scala, specchia, serie, leviga, smussa, taglia e piega una mesh senza cambiarla, e ripeti o scala un gruppo o un componente con la stessa pila; rendila definitiva quando sei pronto.
keywords: modificatore, modificatori, pila, gruppo, componente, scala, bake, modifica sorgente, non distruttivo, specchio, serie, serie radiale, suddivisione, superficie di suddivisione, levigatura, smusso, solidifica, spessore, booleana, taglio, sposta, rumore, salda, decima, semplifica, reticolo, gabbia, deforma curva, piega, avvolgi, deforma, torci, rastrema, allunga, applica
from: 5ce97d5a
---

Un **modificatore** cambia ciò che una mesh mostra senza cambiare la mesh stessa. Specchiare una metà di una parte e modellare solo quella metà; arrotondare un box con una superficie di suddivisione e continuare a modificare il box. I modificatori stanno in una **pila** e lavorano in ordine, dall'alto in basso. Ciò che si vede, si esporta, si stampa e si renderizza è la mesh con ogni modificatore attivo.

## Aggiungere un modificatore

1. Selezionare una mesh. Nell'area di lavoro Modello la sua sezione **Modificatori** è in {{ui:Informazioni sull'entità}}; nell'area di lavoro Mesh è nel pannello a destra.
2. Sceglierne uno da {{ui:Aggiungi un modificatore…}}. Va in fondo alla pila.
3. Cambiarne le impostazioni sotto il suo nome. Le lunghezze accettano gli stessi valori del riquadro dei valori, quindi `600mm`, `2'6"` e `(6m)/4` funzionano tutti.

Ogni modifica è un solo passo di annullamento: {{key:Mod+Z}} lo riporta indietro.

## I pulsanti di ogni modificatore

- La casella attiva o disattiva il modificatore.
- Il pulsante a forma di schermo mostra o nasconde il modificatore nella vista (resta nella pila).
- Il pulsante a forma di telecamera mostra o nasconde il modificatore nelle immagini e nei video renderizzati, quindi un modificatore può servire solo ai render (o solo alla vista).
- Le frecce lo spostano su o giù nella pila. L'ordine conta: specchio e poi suddivisione dà una giuntura liscia, suddivisione e poi specchio no.
- {{ui:Applica}} rende la forma parte della mesh: i modificatori sopra di essa e questo vengono applicati alla mesh stessa e lasciano la pila. È un solo passo di annullamento.
- La croce lo rimuove.

## I modificatori

| Modificatore | Cosa fa |
| --- | --- |
| Scala | Scala attorno all'origine dell'oggetto, con un fattore per rosso, verde e blu. Anche su gruppo o componente. |
| Specchio | Aggiunge una copia specchiata attraverso rosso, verde o blu passando per l'origine della mesh, e unisce le metà dove si incontrano. |
| Serie | Copia in linea (un passo della sua dimensione per i numeri che si danno, più un passo fisso), attorno a un asse, oppure lungo una curva del modello. Un gruppo o un componente segue la linea. |
| Superficie di suddivisione | Leviga la mesh con la suddivisione Catmull-Clark. Gli spigoli netti restano piegati. I render possono usare più livelli della vista. |
| Smusso | Arrotonda ogni spigolo più netto dell'angolo che si indica. |
| Solidifica | Dà a una superficie uno spessore e chiude il bordo. |
| Booleana | Taglia via, unisce o mantiene la sovrapposizione con un altro oggetto del modello. Entrambi devono essere solidi chiusi. |
| Sposta | Sposta la superficie dentro o fuori con un rumore liscio. Lo stesso seme dà gli stessi rilievi ogni volta. |
| Salda | Unisce i vertici più vicini di una distanza. |
| Decima | Mantiene una quota dei triangoli, eliminando quelli che cambiano meno la forma. |
| Leviga | Rilassa i vertici verso i loro vicini. |
| Reticolo | Piega la mesh con una gabbia: spostare i punti della gabbia e la mesh segue. |
| Deforma curva | Piega la mesh lungo una curva del modello, lungo rosso, verde o blu. |
| Avvolgi | Sposta ogni vertice sul punto più vicino di un altro oggetto. |
| Deforma | Torce, piega, rastrema o allunga la mesh lungo rosso, verde o blu di un angolo o di un fattore che si digita. Vedere sotto. |

## Deforma: torci, piega, rastrema, allunga

Scegliere {{ui:Deforma (torci, piega, rastrema, allunga)}}, poi un **Tipo** e un **Asse**, e digitare l'angolo o il fattore. La mesh mantiene la sua forma finché non si preme {{ui:Applica}}.

- **Torci** ruota ogni fetta attorno all'asse di una quota dell'angolo, da nulla all'inizio fino all'angolo intero alla fine. 90 sul blu ruota la parte alta di un quarto rispetto a quella bassa; l'altezza non cambia.
- **Piega** curva l'asse in un arco circolare dell'angolo digitato, verso il primo dei due altri assi (per il blu è il rosso, per il rosso il verde, per il verde il blu), e mantiene la lunghezza lungo il centro. 180 su una barra lunga gira le estremità una verso l'altra.
- **Rastrema** scala la sezione da 1 all'inizio al **Fattore** alla fine: 0,5 rende l'estremità metà più larga e profonda, 1 non cambia nulla.
- **Allunga** rende l'asse più lungo del fattore e più sottile in senso trasversale così il volume resta uguale: 0,5 lo rende 1,5 volte più alto, 0 non cambia nulla.
- **Inizia a** e **Finisce a** (da 0 a 1 lungo l'asse) limitano dove agisce. La parte prima resta com'è; la parte dopo viene trascinata senza ulteriori cambiamenti.
- **Lascia … invariato** mantiene uno degli altri due assi al suo vecchio valore.

Torci, rastrema e allunga agiscono attorno all'asse proprio dell'oggetto che passa per la sua origine, come Scala. L'angolo va da −3600 a 3600 gradi. Una mesh senza lunghezza lungo l'asse si mostra com'è, con una nota. Deforma non è offerto su un gruppo o un componente (quelli accettano solo Scala e Serie).

Non ancora provato: animare le impostazioni, mesh molto dense, tocco. Una copia di ModelCraft precedente a questo modificatore lascia fuori il Deforma da un file che apre.

## Su un gruppo o un componente

Anche un gruppo o un componente può conservare una ricetta, così il paralume di una lampada può essere una **Scala** e una **Serie** di un solo paralume, e cambiando un numero cambia la lampada.

1. Selezionare un gruppo o un componente. In {{ui:Informazioni sull'entità}} la sua sezione **Modificatori** elenca la pila (vuota all'inizio).
2. Scegliere {{ui:Scala}} o {{ui:Serie}} da {{ui:Aggiungi un modificatore…}}. Il gruppo diventa un componente che è **l'originale, posizionato dalla pila**. L'originale viene conservato: modificarlo e ogni copia lo segue subito.
3. Scala accetta un fattore per rosso, verde e blu (`1, 1, 2` raddoppia l'altezza). Serie accetta il numero di copie, un passo come quota della dimensione del risultato finora, e un passo extra in lunghezze.

La pila va dall'alto in basso sugli assi propri dell'originale attorno alla sua origine, quindi l'ordine conta: una Serie di tre copie a 3 m di distanza, poi Scala 2 sul rosso, mette le copie a 6 m di distanza; prima Scala e poi la Serie le tiene a 3 m. La casella, le frecce e la croce funzionano come su una mesh; i pulsanti di vista e telecamera e Applica su un singolo modificatore non funzionano, perché una pila su un gruppo è una cosa sola.

- {{ui:Modifica sorgente}} apre l'originale sul posto. Le modifiche si vedono in ogni copia; chiudendolo si torna dove si era.
- {{ui:Bake dei modificatori}} rende il risultato semplici spigoli e facce e toglie la pila, in un solo passo di annullamento. Le copie che si sovrappongono restano geometria separata: Bake non è un'unione.
- Le copie del componente condividono la ricetta; {{ui:Rendi unico}} la separa (l'originale resta condiviso).
- La pila viene salvata nel file, si porta con copia e incolla e con l'annullamento, e Elimina non usati conserva l'originale. Un programma che non conosce i modificatori mostra comunque le copie.
- Fino al Bake, il risultato non può essere entrato, esploso, ridimensionato o allungato: verrebbe ricostruito al cambiamento successivo. Ognuno lo segnala.
- I limiti sono 32 modificatori e 1.000 copie. Un componente fatto per allungarsi (Allunga) e una pila non possono ancora condividere una definizione.

## Superficie di suddivisione

La suddivisione leviga una mesh con Catmull-Clark: ogni faccia diventa facce a quattro lati, e ogni livello ne fa quattro volte tante. Un box con due o tre livelli si legge già come una forma arrotondata, e si continua a modificare il box.

- **Livelli nella vista** imposta quanto è liscia.
- **Livelli nei render** imposta quanto sono lisce le immagini e i video renderizzati; i render possono usare più livelli della vista.
- **I render sulla vera superficie liscia** mettono i punti di una mesh renderizzata sulla superficie limite verso cui tendono i livelli, quindi anche due livelli renderizzano liscio come molti.
- **Pieghe** mantengono netti gli spigoli: nell'area di lavoro Mesh selezionare gli spigoli e usare {{ui:Piega}} (1 resta netto, 0,5 arrotonda un po', 0 è liscio). Vedere [Modificare una mesh](topic:mesh-edit).
- **Abbassare il livello di vista su una mesh grande:** quando i livelli richiesti darebbero più facce di quante la vista di questo computer gestisca bene, la vista mostra un livello più basso e lo dice. {{ui:Applica}} usa sempre tutti i livelli. Quante facce sono consentite dipende dalla classe della macchina nelle {{ui:Impostazioni}} › Rendering › La tua macchina.
- I bordi aperti mantengono i loro angoli e restano sulla linea dei loro spigoli.

## Piegare con una gabbia reticolare

1. Aggiungere un modificatore {{ui:Reticolo}} e premere {{ui:Aggiungi una gabbia reticolare attorno alla mesh}}. Compare una gabbia di 3 × 3 × 3 punti attorno alla mesh, disegnata come fili.
2. Aprire la gabbia nell'area di lavoro Mesh (doppio clic) e spostarne i punti. La mesh segue in modo morbido.

:::tip
Una gabbia è una mesh come le altre: nasconderla con il suo tag quando si è finito.
:::

## Mesh grandi

Le pile piccole vengono calcolate subito. Una grande viene calcolata in background su ogni core del computer: la vista mostra l'ultimo risultato finché il nuovo non è pronto. Le booleane caricano il modellatore di solidi la prima volta; la vista lo segnala per un momento.

## Cosa i modificatori non fanno ancora

- Pesi per vertice (una caduta dipinta sulla mesh) per Sposta, Leviga e Avvolgi.
- Modificatori diversi da Scala e dalla Serie lineare su geometria spingi/tira (gruppi e componenti): trasformarla prima in mesh ({{ui:Converti in mesh}}). Specchio, una Serie circolare o lungo una curva, Piega e Rastrema sui gruppi arriveranno dopo.
