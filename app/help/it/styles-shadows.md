---
title: Stili e ombre del sole
summary: Mostra il modello ombreggiato, come linee nascoste, come struttura a fili o trasparente, e studia le ombre che proietta a qualsiasi data, ora e luogo.
keywords: vista di presentazione, vista pulita, nascondi guide, nascondi assi, stile, ombreggiato, linee nascoste, struttura a fili, raggi x, spigoli, ombre, sole, studio del sole, solare, data, ora, latitudine, longitudine, fuso orario, nord
from: b8a19d44
---

Il pannello {{ui:Stile}} a destra cambia il modo in cui il modello viene disegnato. Nulla in esso cambia il modello stesso, e non fa parte dell'annullamento. Ogni [scena](topic:scenes) ricorda il proprio stile, e il file ricorda lo stile che si aveva al salvataggio.

## Facce

Sceglierne uno nell'elenco {{ui:Facce}}:

| Stile | Aspetto |
|---|---|
| {{ui:Ombreggiato}} | Facce piene, illuminate in modo morbido. Le facce viste da dietro sono blu-grigie. I colori importati si vedono. |
| {{ui:Linee nascoste}} | Facce del colore di sfondo con spigoli in inchiostro: un disegno a linee pulito con le linee nascoste eliminate. Bianco su {{ui:Carta}}, scuro su {{ui:Modello}}. |
| {{ui:Struttura a fili}} | Solo spigoli. Le facce non vengono disegnate, ma contano ancora quando si clicca e ci si aggancia: non si può selezionare attraverso di esse. |
| {{ui:Raggi X}} | Facce trasparenti, per vedere ciò che è dietro o dentro. Come nella struttura a fili, i clic e gli agganci si fermano comunque alla faccia più vicina. |

{{ui:Mostra gli spigoli}} attiva o disattiva gli spigoli in ogni stile tranne {{ui:Struttura a fili}}. Disattivato, {{ui:Linee nascoste}} mostra quasi nulla, poiché le sue facce si confondono con lo sfondo. Gli spigoli morbidi, come i lati di un cerchio tirato, non vengono mai disegnati.

## Attivare le ombre del sole

1. Spuntare {{ui:Ombre del sole}}. Le impostazioni del sole sotto diventano attive, e il modello proietta ombre su se stesso e sul terreno.
2. Impostare il luogo:
   - {{ui:Latitudine}}: il nord è positivo, il sud negativo (New York è circa 40,7, Sydney circa -33,9).
   - {{ui:Longitudine}}: l'est è positivo, l'ovest negativo (New York è circa -74,0).
   - {{ui:Scarto UTC}}: lo scarto del sito rispetto a UTC in ore, come `-5` per New York in inverno. ModelCraft non applica l'ora legale; usare `-4` per New York in estate.
3. Impostare la {{ui:Data}} (mese e giorno) e trascinare il cursore {{ui:Ora}}. L'ora scatta a passi di 15 minuti e appare accanto al cursore, per esempio "3:00 pm".

Una riga sotto le impostazioni dice dove si trova il sole, per esempio "Sole 52° in alto, 250° dal nord. Il nord è l'asse verde." Di notte dice "Il sole è sotto l'orizzonte a quest'ora."

Un nuovo modello parte con il sole il 21 giugno alle 15:00, a latitudine 40, longitudine -105, scarto UTC -7.

## Orientare il modello a nord

Il nord di ModelCraft è sempre l'**asse verde**. Per studiare un sito reale, girare il modello in modo che il suo lato nord guardi lungo il verde: selezionare tutto ({{key:Mod+A}}), premere {{key:Q}}, fare clic su un centro sul terreno, e ruotarlo dell'angolo del sito rispetto al nord (vedere [Ruotare e scalare](topic:rotate-scale)).

## Uno studio del sole

1. Impostare il luogo e la data.
2. Aggiungere una scena ({{ui:Aggiungi scena}} in {{ui:Scene}}).
3. Muovere il cursore dell'ora, poi aggiungere un'altra scena. Ripetere per ogni ora che si vuole.
4. Fare clic su {{ui:Riproduci}} per scorrerle. Vedere [Salvare viste come scene](topic:scenes).

## Da sapere

- Le ombre possono apparire frastagliate su un modello molto grande, poiché una sola mappa delle ombre copre l'intero modello.
- Le ombre non vengono disegnate in {{ui:Struttura a fili}}.
- La posizione del sole segue il calcolo solare NOAA ed è accurata a una frazione di grado, più che sufficiente per gli studi di massa. La rifrazione atmosferica viene ignorata, quindi con sole molto basso vicino all'alba e al tramonto può esserci un leggero scarto.

## Vista di presentazione

{{ui:Viste}} › {{ui:Vista di presentazione}} (oppure {{key:Shift+P}}) mostra solo il modello: gli assi, le linee guida e i punti guida, i contorni dei piani di sezione (il taglio resta), i segni delle lampade, il riquadro di un gruppo aperto, i segni e i suggerimenti dell'aggancio, e l'evidenziazione della selezione scompaiono. Usarla per guardare il modello con chiarezza, oppure prima di uno screenshot. Gli strumenti funzionano ancora, e si agganciano ancora; solo non si vedono i segni. Premere di nuovo {{key:Shift+P}} per riportarli. Le quote restano, essendo parte del disegno. Mentre si modifica dentro un gruppo, il resto del modello non sbiadisce più: si mostra com'è, texture incluse.

## Vista 3D rosso e ciano

Solo in laboratorio: {{ui:Viste}} › {{ui:3D rosso e ciano}} mostra il modello con profondità per qualcuno che indossa occhiali di carta con una **lente rossa davanti all'occhio sinistro e una lente ciano davanti al destro**. Orbitare, fare pan e zoomare come al solito: il modello risalta dallo schermo mentre ci si muove. Senza occhiali si vedono frange rosse e ciano lungo i bordi.

Due cursori e una scelta compaiono sotto la voce mentre è attiva:

- {{ui:Distanza degli occhi}}: quanto sono distanti i due occhi, come quota del solito (100% è un trentesimo della profondità). Alzarlo per più profondità, fino a 0% per un'immagine piatta senza frange.
- {{ui:Profondità}}: la distanza alla quale un oggetto non ha alcuna frangia, come quota della distanza dal punto attorno a cui si orbita. Le cose più vicine di così escono dallo schermo; quelle più lontane vanno dietro di esso. Spostarlo finché la parte che si mostra sta sullo schermo.
- {{ui:Colori}}: {{ui:Grigio}} disegna ogni occhio in grigio, il che mantiene l'immagine pulita attraverso gli occhiali. {{ui:Colore}} conserva un po' dei colori del modello.

Da sapere:

- Serve la vista **prospettica** ({{ui:Viste}} › {{ui:Prospettiva}}). Passare a una vista parallela la disattiva e lo dice; non può essere attivata mentre la vista è parallela.
- Funziona con gli stili delle {{ui:Facce}} ombreggiato, linee nascoste, struttura a fili e raggi X, e con le ombre. Il modello viene disegnato due volte per ogni immagine, quindi un modello molto grande si disegna più lentamente con questa opzione attiva; disattivata, non cambia nulla.
- È il modo in cui si guarda il modello ora: resta per questa sessione, non viene salvata nel file, e non è memorizzata nelle scene. Il clic, l'aggancio e i segni sul disegno lavorano sulla vista centrale, quindi cadono dove si trova il puntatore.
- {{ui:Immagine della vista (.png)}} salva ciò che è mostrato, frange incluse. Disattivare la vista e l'immagine torna quella normale.
- Non inclusi: stereo affiancato o con visore, altri colori per occhiali, e la finestra a quattro viste (le altre viste vengono disegnate piatte).
