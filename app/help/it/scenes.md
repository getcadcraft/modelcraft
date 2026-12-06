---
title: Salvare viste come scene
summary: Salva una telecamera e uno stile come scena, aggiornala e rinominala, e scorri o riproduci le scene per presentare un progetto.
keywords: scena, vista, vista salvata, telecamera, presentazione, animazione, riproduci, slideshow, pagina su, pagina giù, schede, percorso
from: d8fbfd3e
---

Una **scena** ricorda una posizione della telecamera, uno stile e ciò che è nascosto: da dove si guarda, prospettiva o parallela, lo stile delle facce, gli spigoli, le impostazioni del sole, i gruppi nascosti, i tag disattivati e il taglio di sezione. Le scene vengono salvate nel file `.modelcraft`.

## Aggiungere una scena

1. Impostare la vista: orbita, zoom, scegliere uno stile, impostare il sole.
2. Nel pannello {{ui:Scene}} a destra, fare clic su {{ui:Aggiungi scena}}.

   La scena compare nell'elenco, chiamata "Scena 1", "Scena 2" e così via, e come scheda in cima alla vista 3D. La barra di stato dice "Scena 1 salvata: questa telecamera, stile e ciò che è nascosto."

## Andare a una scena

- Fare clic sulla sua scheda sopra la vista 3D, oppure sul suo nome nell'elenco {{ui:Scene}}.
- Oppure premere {{key:PageDown}} per la scena successiva e {{key:PageUp}} per la precedente. {{ui:Successiva}} e {{ui:Precedente}} sotto l'elenco fanno lo stesso.

La telecamera scivola verso la scena in poco più di mezzo secondo. Se il computer è impostato per ridurre le animazioni, ci salta direttamente.

## Modificare, rinominare o eliminare una scena

Ogni scena nell'elenco ha tre piccoli pulsanti dopo il nome:

- **Aggiorna** (le frecce circolari): salva la telecamera, lo stile e ciò che è nascosto correnti in quella scena. "Scena 2 aggiornata."
- **Rinomina** (la matita): apre una finestra "Rinomina scena". Digitare il nuovo nome e fare clic su {{ui:Salva}}.
- **Elimina** (il cestino): rimuove la scena. "Scena 2 eliminata. Ctrl+Z la riporta."

Aggiungere, aggiornare, rinominare ed eliminare scene sono passi di annullamento, come le modifiche al modello.

Una scena creata con [Abbina foto](topic:match-photo) tiene anche una fotografia dietro il modello. Sceglierla riporta la foto; ruotare la vista la nasconde.

## Bloccare la telecamera di una scena

Quando si renderizza ripetutamente la stessa vista man mano che il progetto cambia, bloccare la telecamera di quella scena così la vista non si sposta per errore.

1. Nell'elenco {{ui:Scene}}, fare clic sul pulsante **blocco** (il lucchetto aperto) dopo il nome della scena. Si chiude, e la scheda della scena sopra la vista 3D mostra un piccolo lucchetto. La barra di stato dice "Scena 2: telecamera bloccata."
2. Andare alla scena ogni volta che si vuole renderizzare: la telecamera torna esattamente alla vista salvata, così le immagini ottenute si allineano con quelle precedenti.

Mentre la telecamera è bloccata, **Aggiorna** salva comunque nella scena lo stile e ciò che è nascosto, ma la telecamera resta dov'era, anche se si è orbitato altrove. Fare di nuovo clic sul lucchetto per sbloccarla; Aggiorna poi salva di nuovo la vista corrente. Bloccare e sbloccare sono passi di annullamento, e il blocco viene salvato nel file `.modelcraft`.

## Presentare

1. Aggiungere due o più scene.
2. Fare clic su {{ui:Riproduci}} sotto l'elenco. ModelCraft passa alla scena successiva ogni pochi secondi e torna alla prima dopo l'ultima.
3. Fare clic su {{ui:Stop}} (lo stesso pulsante) oppure premere {{key:Esc}} per fermarsi.

Per uno studio del sole, aggiungere una scena per ogni ora con solo {{ui:Ora}} cambiato, poi riprodurle. Vedere [Stili e ombre del sole](topic:styles-shadows#a-sun-study).

Per presentare senza le barre, premere {{key:Ctrl+Shift+F}} due volte: schermo intero, poi schermo intero con le barre nascoste. Le schede delle scene restano sopra la vista.

## Cosa mostra una scena

Una scena ricorda ciò che era nascosto al momento del salvataggio: gruppi e componenti che si sono [nascosti](topic:hide-isolate), [tag](topic:tags) disattivati, e quale [piano di sezione](topic:sections) taglia. Andare alla scena nasconde e mostra di nuovo queste cose. Quindi una scena può mostrare l'intera casa, la successiva la casa con il tag del tetto disattivato, la successiva una sezione attraverso di essa.

Le facce e gli spigoli sciolti nascosti non fanno parte delle scene. Andare a una scena non crea un passo di annullamento. Le scene salvate da una versione precedente di ModelCraft lasciano ciò che è nascosto com'è; fare clic su Aggiorna per salvarlo in esse.

## Esportare un'animazione

{{ui:Esporta animazione}}, sotto l'elenco, riproduce le scene dalla prima all'ultima, muovendo la telecamera dolcemente tra di esse, e salva il filmato come video **WebM** (due secondi di movimento e una breve pausa per scena). Registra la vista come la si vede, alla sua dimensione sullo schermo, in [vista di presentazione](topic:styles-shadows#presentation-view) (senza assi, guide o selezione). Premere {{key:Esc}} oppure fare di nuovo clic sul pulsante per fermarsi senza salvare. WebM si riproduce nei browser e in VLC, e gli editor video lo convertono.

Per un percorso renderizzato (cielo, sole, ombre, materiali) a una dimensione scelta, usare invece {{ui:Render di un video…}}: senza chiavi di animazione prende le scene, in ordine, come percorso della telecamera. Vedere [Animare la telecamera e gli oggetti](topic:animation).

## Da sapere

- Cambiare lo stile o muovere la telecamera dopo essere andati a una scena non cambia la scena finché non si fa clic su Aggiorna.
- Le scene non vengono esportate in Collada, OBJ, glTF, STL o IFC.
