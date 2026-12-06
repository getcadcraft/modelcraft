---
title: Misurare e posizionare guide
summary: Leggere lunghezze e aree, misurare tra due punti con il metro, e tracciare linee guida e punti a cui agganciare il disegno.
keywords: misura, metro, goniometro, angolo, guida angolata, guida, linea guida, linea di costruzione, distanza, quota, lunghezza, area, offset, disposizione, punto guida
from: 0aa9ea92
---

## Leggere le dimensioni senza misurare

Selezionare qualcosa e guardare {{ui:Informazioni sull'entità}}:

- Uno spigolo mostra la sua **lunghezza**.
- Una faccia mostra la sua **area** e quanti fori ha.
- Più facce mostrano la loro **area totale**.
- Un gruppo o un componente mostra la sua **dimensione** (larghezza × profondità × altezza della scatola che lo circonda) e, se è un solido chiuso, il suo **volume**.
- Senza nulla selezionato, {{ui:Informazioni sull'entità}} mostra la dimensione dell'intero modello.

Lunghezze e aree usano l'unità scelta nel selettore in basso a destra. Un modello in millimetri mostra le aree da 0,01 m² in su in metri quadrati (una stanza di 4 × 3 m risulta "12 m²").

Mentre si disegna, il riquadro dei valori mostra la lunghezza, la dimensione, il raggio o la distanza in tempo reale, quindi raramente serve misurare dopo.

Per cambiare una dimensione dopo aver disegnato, selezionare uno spigolo o un gruppo e riscrivere la sua lunghezza o dimensione in {{ui:Informazioni sull'entità}}. Oppure posizionare una [quota](topic:dimensions) e digitarvi una nuova lunghezza.

## Misurare tra due punti

1. Premere {{key:T}} per il {{ui:Metro}}.
2. Fare clic su un punto: un angolo, un punto medio, un punto su una faccia, oppure il terreno. (Fare clic su uno spigolo fa qualcos'altro; vedere sotto.)
3. Spostarsi fino al secondo punto. La punta e il riquadro dei valori ({{ui:Lunghezza}}) mostrano la distanza. Si aggancia a punti e alle direzioni rosso, verde e blu.
4. Fare clic. La barra di stato dice "Misurato 4' 6"." e un **punto guida** viene lasciato nel secondo punto.

Per lasciare invece il punto guida a una distanza esatta, digitarla dopo il primo clic e premere {{key:Enter}}: va nella direzione verso cui si punta.

## Posizionare una linea guida

Una linea guida è una linea tratteggiata senza fine, parallela a uno spigolo, a una distanza scelta. Le guide servono a tracciare un arretramento, un'altezza di piano, o dove inizia una finestra.

1. Premere {{key:T}}.
2. Fare clic su uno **spigolo** (non sulla sua estremità). La punta dice "Sullo spigolo".
3. Allontanarsi dallo spigolo, dal lato su cui dovrebbe andare la guida. Una linea tratteggiata segue, parallela allo spigolo, e il riquadro dei valori ({{ui:Offset}}) mostra la distanza.
4. Fare clic, oppure digitare l'offset e premere {{key:Enter}}: `1.5m`, `5'`.

   La barra di stato dice "Linea guida a 1,5 m dallo spigolo."

Iniziare su una linea guida esistente ne crea un'altra parallela, così si può spostare una griglia a partire da una guida.

Se si digita un offset senza prima allontanarsi dallo spigolo, ModelCraft non può capire da quale lato si vuole andare: "Allontanarsi prima dallo spigolo per mostrare da quale lato."

## Una guida ad angolo: Goniometro

1. Fare clic su {{ui:Goniometro}} nel gruppo {{ui:Modifica}}.
2. Fare clic sul centro: il punto per cui passa la guida. Su una faccia, il goniometro giace su quella faccia; altrove giace piatto. Dopo questo clic, {{key:Right}}, {{key:Left}} o {{key:Up}} lo mettono in piedi a squadra rispetto a rosso, verde o blu (premere di nuovo per annullare).
3. Fare clic su un punto che imposta 0°, per esempio lungo uno spigolo.
4. Spostarsi all'angolo desiderato e fare clic: si aggancia a passi di 15°. Oppure digitare l'angolo in gradi, come `22.5`, e premere {{key:Enter}}; la guida va dal lato in cui si trova il puntatore.

La linea guida passa per il centro a quell'angolo. Disegnare lungo di essa con {{ui:Linea}} per una pendenza di tetto, uno smusso o una parete svasata.

## Disegnare rispetto alle guide

Gli strumenti di disegno si agganciano alle linee guida ("Su guida") e ai punti guida ("Punto guida"), e al punto in cui una linea guida incrocia una direzione d'asse. Iniziare un rettangolo dove si incrociano due guide per posizionarlo esattamente.

## Rimuovere le guide

- Una guida: farci clic con {{ui:Seleziona}} e premere {{key:Delete}}, oppure farci clic con la {{ui:Gomma}}.
- Tutte le guide: con nulla selezionato, fare clic su {{ui:Elimina tutte le guide}} in {{ui:Informazioni sull'entità}}.

Le guide vengono salvate nel file `.modelcraft`. Non vengono esportate in altri formati.

## Immagini di riferimento

Per impostare invece la telecamera 3D su una fotografia (così gli assi del modello giacciono sulla foto), usare [Abbina foto](topic:match-photo).
{{ui:Viste}} › {{ui:Immagini di riferimento...}} apre una sezione nel pannello laterale per le immagini su cui si vuole disegnare: una foto, una planimetria scansionata, uno schizzo. Scegliere prima il piano ({{ui:Terreno}}, {{ui:Parete anteriore}}, {{ui:Parete destra}}, oppure {{ui:Faccia selezionata}} dopo aver selezionato una faccia), poi {{ui:Aggiungi un'immagine...}} (PNG, JPEG o WebP; un'immagine grande viene ridotta a 2048 pixel sul lato più lungo).

- **Conservata nel file, non nel modello.** L'immagine viene salvata con il modello, ma non è mai un solido o una faccia, non si aggancia né si seleziona mai, e non compare mai in un'esportazione o in un render. Un'immagine della vista (uno screenshot salvato) mostra ciò che è sullo schermo, immagini incluse, quindi nasconderle prima se non si vogliono lì.
- **Trasparenza, nascondi, blocca.** Il cursore imposta quanto è trasparente; {{ui:Nascondi}} smette di disegnarla; {{ui:Blocca}} impedisce {{ui:Sposta}}, {{ui:Scala}}, modifiche digitate e capovolgimenti finché non la si sblocca.
- **Larghezza, rotazione, capovolgimento.** Digitare la sua larghezza (nell'unità del modello) o un angolo, oppure usare {{ui:Ruota di 90}}, {{ui:Capovolgi da sinistra a destra}} e {{ui:Capovolgi dall'alto in basso}}. {{ui:Posiziona su:}} la sposta su un altro piano.
- **Spostare.** Fare clic su un punto dell'immagine, poi fare clic dove deve andare.
- **Scalare.** Fare clic su due punti dell'immagine di cui si conosce la distanza reale, poi digitare quella distanza (per esempio `12 m`). L'immagine cresce o si restringe attorno al primo punto, in modo che i due punti siano esattamente a quella distanza.
- **Raddrizzare.** Per una foto scattata in obliquo: fare clic sui quattro angoli di qualcosa di dimensione nota nella foto (in alto a sinistra, in alto a destra, in basso a destra, in basso a sinistra), poi digitare la sua dimensione come `6 m x 4 m`. L'immagine viene ridisegnata come se fosse vista di fronte, larga 6 m, e posizionata dove si è fatto clic. Angoli che si incrociano o che stanno su una stessa linea vengono rifiutati. La foto originale non viene conservata: {{ui:Annulla modifica immagine}} la riporta.

Il pannello ha il suo Annulla e Ripristina (30 passi), separati da quelli del modello.
