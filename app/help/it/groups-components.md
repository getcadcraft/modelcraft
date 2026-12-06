---
title: Gruppi e componenti
summary: Tenere gli oggetti separati, modificare una copia per cambiarle tutte, e usare i pannelli Struttura e Componenti.
keywords: gruppo, componente, crea gruppo, crea componente, esplodi, rendi unico, struttura, istanze, copie, blocco, annidato, modifica gruppo, posiziona
from: 72a6b6ce
---

La geometria sciolta in ModelCraft resta attaccata: le linee che si toccano si dividono a vicenda, e le facce che condividono uno spigolo si muovono insieme. È ciò che rende possibile disegnare sulle facce, ma significa anche che un box disegnato contro un altro box si fonde con esso. **Gruppi** e **componenti** mantengono le cose separate.

- Un **gruppo** racchiude della geometria in modo che si comporti come un unico oggetto. Nulla dall'esterno può attaccarsi ad esso.
- Un **componente** è un gruppo che può essere posizionato molte volte. Ogni copia condivide lo stesso contenuto: se ne modifica una, cambiano tutte. Usare i componenti per tutto ciò che si ripete: finestre, colonne, scrivanie, alberi.

## Creare un gruppo o un componente

1. Selezionare la geometria. Un triplo clic su una faccia seleziona l'intero oggetto collegato; un trascinamento a finestra seleziona tutto nel riquadro.
2. Premere {{key:Shift+G}} per un gruppo, oppure {{key:G}} per un componente. È anche possibile fare clic su {{ui:Gruppo}} oppure {{ui:Componente}} nel gruppo {{ui:Organizza}} della barra degli strumenti, oppure su {{ui:Crea gruppo (Shift+G)}} o {{ui:Crea componente (G)}} in {{ui:Informazioni sull'entità}}.

   La barra di stato dice "Raggruppato come Group#1." oppure "Creato componente Component#1.", il nuovo oggetto viene selezionato e compare in {{ui:Struttura}}.

3. Per dargli un nome, digitare un nome nel campo {{ui:Nome}} di {{ui:Informazioni sull'entità}} e premere {{key:Enter}} oppure fare clic altrove.

Selezionare una faccia porta con sé i suoi spigoli. Se non è selezionato nulla, la barra di stato dice "Selezionare prima della geometria (trascinare un riquadro, oppure fare triplo clic per selezionare tutto ciò che è collegato)."

È anche possibile raggruppare gruppi: selezionare più gruppi e premere {{key:Shift+G}}. {{ui:Struttura}} mostra l'annidamento.

:::note
Le lettere dei tasti corrispondono ai valori predefiniti di SketchUp: {{key:G}} crea un componente, {{key:Shift+G}} un gruppo.
:::

## Modificare all'interno di un gruppo o componente

1. Fare doppio clic su di esso (nella vista o in {{ui:Struttura}}), oppure selezionarlo e fare clic su {{ui:Modifica}} in {{ui:Informazioni sull'entità}}.

   Il resto del modello sbiadisce, gli assi si spostano sugli assi propri del gruppo, e {{ui:Struttura}} riporta "Modifica: Modello › Group#1". La barra di stato dice "Modifica di Group#1. Esc o doppio clic fuori lo chiude."

2. Disegnare, spingere/tirare, spostare ed eliminare come al solito. Tutto ciò che si fa resta dentro il gruppo.
3. Chiuderlo: premere {{key:Esc}} (due volte se qualcosa è selezionato), fare doppio clic su uno spazio vuoto, oppure fare clic su {{ui:Chiudi gruppo}} in {{ui:Struttura}}.

Mentre un componente è aperto, ogni sua copia cambia man mano che si lavora.

## Posizionare altre copie di un componente

- Copiarlo con {{ui:Sposta}} e {{key:Ctrl}} (vedere [Spostare e copiare](topic:move-copy)). Ogni copia è un altro posizionamento dello stesso componente.
- Oppure fare clic su {{ui:Posiziona}} accanto ad esso nel pannello {{ui:Componenti}}, poi fare clic dove andrà. La sua origine, l'angolo più basso della scatola attorno a ciò che era selezionato al momento della creazione, cade nel punto del clic. Lo strumento torna poi a {{ui:Seleziona}}.

{{ui:Componenti}} mostra quante copie sono posizionate ("4×"), e {{ui:Struttura}} mostra il conteggio dopo il nome.

## Trovare ogni copia

Per vedere quante volte un componente è posizionato, e selezionare ogni copia, aprire **Informazioni sul modello**, poi **Dimensione**, scegliere il riquadro del componente e premere **Dove usato**. Le copie vengono selezionate nel modello e la riga di stato indica il conteggio.

## Riordinare in Struttura

Trascinare una riga in {{ui:Struttura}} per cambiare dove appartiene. Nulla si sposta nella vista: un gruppo mantiene il suo posto nel modello.

- **Dentro un gruppo:** rilasciarlo al centro della riga di un gruppo (la riga ottiene un contorno tratteggiato). Entra dentro, come ultimo.
- **In un ordine diverso:** rilasciarlo sul bordo superiore o inferiore di una riga (compare una linea). Va subito prima o dopo quella riga, dentro lo stesso gruppo di quella riga, quindi questo lo porta anche dentro un gruppo in un punto scelto.
- **Fuori, al primo livello:** rilasciarlo sull'intestazione di {{ui:Struttura}}. Va per ultimo.

Ogni rilascio è un passo: {{key:Mod+Z}} lo riporta indietro. {{key:Esc}} durante un trascinamento non rilascia nulla. Un gruppo non può andare dentro se stesso né dentro un gruppo che contiene. Il trascinamento è disattivato mentre {{ui:Cerca per nome}} contiene del testo.

La scelta di ordinamento sopra l'elenco può raggruppare un livello per tag, con un'intestazione per ogni tag; vedere [Tag](topic:tags).

:::touch
Tenere un dito su una riga per un momento, poi trascinarla. Uno scorrimento rapido fa scorrere l'elenco.
:::

## Rendere diversa una copia

Selezionare la copia e fare clic su {{ui:Rendi unico}} in {{ui:Informazioni sull'entità}} (visibile quando il componente è posizionato più di una volta). Quella copia riceve una propria definizione, con il nome dell'originale e un nuovo numero. Modificarla senza toccare le altre.

## Trasformare un gruppo in componente

Selezionare il gruppo e fare clic su {{ui:Crea componente}} in {{ui:Informazioni sull'entità}}. Riceve un nuovo nome, come Component#2, anche se il gruppo aveva un nome; digitare di nuovo il nome in {{ui:Nome}}.

## Esplodere

Selezionare un gruppo o un componente e fare clic su {{ui:Esplodi}} (nella barra degli strumenti o in {{ui:Informazioni sull'entità}}). Il suo contenuto diventa geometria sciolta nel punto in cui si trovava, e si attacca a ciò che tocca. I gruppi al suo interno restano gruppi.

## Solido e volume

Quando si seleziona un gruppo o un componente, {{ui:Informazioni sull'entità}} mostra **Solido: Sì** se le sue facce si chiudono senza spazi (ogni spigolo è condiviso esattamente da due facce) e non ci sono gruppi annidati al suo interno. Allora mostra anche il **volume**. Un box, un muro con una finestra tagliata attraverso, e un cilindro tirato sono solidi; un box con la parte superiore cancellata non lo è.

## Quando se ne va l'ultima copia

Cancellare l'ultima copia di un componente lo rimuove anche dal pannello {{ui:Componenti}}. {{key:Mod+Z}} lo riporta.

## Da sapere

- Le copie di un **gruppo** fatte con Sposta condividono il loro contenuto in questa versione, come fanno le copie di componenti: modificarne una cambia le altre. Per renderne una indipendente, fare clic su {{ui:Crea componente}}, poi su {{ui:Rendi unico}}. Vedere [Risoluzione dei problemi](topic:troubleshooting#editing-one-group-changed-another).
- I componenti non tagliano aperture nei muri né si incollano alle facce, e non esiste una libreria di componenti pronti. Si creano i propri, oppure si importano.
- I file importati arrivano come gruppo. I file Collada mantengono al loro interno i propri gruppi e componenti.
