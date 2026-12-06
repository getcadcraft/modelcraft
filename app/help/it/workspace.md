---
title: Lo schermo di ModelCraft
summary: Un giro della barra degli strumenti, dei pannelli su ciascun lato, della vista 3D e della barra di stato, con i nomi che compaiono sullo schermo.
keywords: schermo, layout, barra degli strumenti, pannelli, struttura, informazioni sull'entità, stile, scene, barra di stato, casella del valore, unità, interfaccia, giro
from: a4012c9c
---

Dall'alto verso il basso: la barra dell'app, la barra degli strumenti, le tre colonne (pannelli di sinistra, vista 3D, pannelli di destra) e la barra di stato.

## La barra dell'app

La barra sottile in cima appartiene a tutte le app CadCraft. Contiene il nome dell'app e la sua versione, {{ui:Informazioni su ModelCraft}}, il pulsante della modalità schermo e l'interruttore {{ui:Carta}} / {{ui:Modello}}.

- {{ui:Carta}} è il tema chiaro e {{ui:Modello}} quello scuro. La vista 3D cambia i colori per adeguarsi; il modello non cambia.
- Il pulsante della modalità schermo (all'inizio riporta {{ui:Schermo intero}}) e {{key:Ctrl+Shift+F}} alternano tra tre modalità: normale, schermo intero e schermo intero con le barre nascoste. Con le barre nascoste, portare il puntatore sul bordo superiore dello schermo (o toccarlo) per farle tornare. {{key:Esc}} esce dallo schermo intero.

:::note
{{key:Ctrl+Shift+F}} usa il tasto Control su ogni computer, anche sul Mac. Su iPhone, dove i browser non hanno lo schermo intero, il pulsante serve solo a nascondere e mostrare le barre.
:::

## La barra degli strumenti

La barra degli strumenti è divisa in gruppi con etichetta. Passare sopra un pulsante per vederne il nome e il tasto.

{{ui:File}}, {{ui:Modifica}} e {{ui:Camera}} vengono per primi, poi l'elenco {{ui:Area di lavoro}}, poi gli strumenti dell'area di lavoro in cui ci si trova; la tabella qui sotto è quella di Modello. In un layout con righe di strumenti, una casella degli strumenti o set di strumenti, il gruppo {{ui:Area di lavoro}} ha un pulsante per ogni area di lavoro. L'elenco {{ui:Area di lavoro}} cambia ciò a cui servono la barra degli strumenti e il pannello di destra: {{ui:Modello}} (modellazione per spinta e trazione, il giro qui sotto), {{ui:Mesh}} ([modificare una mesh](topic:mesh-edit)), {{ui:Curva}} ([oggetti curva](topic:curves)), {{ui:UV}} ([disporre gli UV](topic:uv)), {{ui:Scultura}} ([scolpire](topic:sculpt)), {{ui:Shading}} ([materiali creati con i nodi](topic:shading)), {{ui:Anima}} ([animare](topic:animate)) e {{ui:Render}} ([render nella vista](topic:render#render-in-the-view)).

| Gruppo | Pulsanti |
|---|---|
| File | {{ui:Nuovo}}, {{ui:Apri}}, {{ui:Salva}}, {{ui:Importa}}, {{ui:Esporta}} (un menu di formati) |
| Disegno | {{ui:Linea}} ({{key:L}}), {{ui:Rettangolo}} ({{key:R}}), {{ui:Cerchio}} ({{key:C}}), {{ui:Poligono}} ({{key:N}}) |
| Trasforma | {{ui:Seleziona}} ({{key:Space}}), {{ui:Spingi/tira}} ({{key:P}}), {{ui:Sposta}} ({{key:M}}), {{ui:Ruota}} ({{key:Q}}), {{ui:Scala}} ({{key:S}}), {{ui:Gomma}} ({{key:E}}), {{ui:Metro}} ({{key:T}}) |
| Organizza | {{ui:Componente}} ({{key:G}}), {{ui:Gruppo}} ({{key:Shift+G}}), {{ui:Esplodi}} |
| Modifica | {{ui:Annulla}} ({{key:Mod+Z}}), {{ui:Ripristina}} ({{key:Mod+Y}}), {{ui:Copia}} ({{key:Mod+C}}), {{ui:Incolla}} ({{key:Mod+V}}), {{ui:Altro}} (un menu: taglia, copia, incolla, incolla nella stessa posizione {{key:Mod+Shift+V}}, duplica {{key:Mod+D}}, elimina, seleziona tutto, deseleziona tutto, e lo stile dei tasti) |
| Camera | {{ui:Orbita}} ({{key:O}}), {{ui:Pan}} ({{key:H}}), {{ui:Zoom}} ({{key:Z}}), {{ui:Estensione}} ({{key:Shift+Z}}), {{ui:Viste}} (un menu) |

I tasti mostrati sono quelli del push-pull; con lo stile Modellatore scelto nelle [impostazioni di ModelCraft](topic:settings), le descrizioni comandi mostrano invece quei tasti. Lo strumento in uso appare premuto. Su uno schermo stretto la barra degli strumenti scorre in orizzontale.

Il menu {{ui:Viste}} ha {{ui:Iso}}, {{ui:Sopra}}, {{ui:Anteriore}}, {{ui:Destra}}, {{ui:Posteriore}}, {{ui:Sinistra}} e {{ui:Sotto}}, ciascuno adattato al modello, e {{ui:Prospettiva}}, che passa dalla proiezione prospettica a quella parallela.

## La vista 3D

Il centro dello schermo. Le linee rossa, verde e blu sono gli assi: rosso e verde giacciono sul terreno, il blu punta in alto, e **il nord è l'asse verde**. Dove si incontrano c'è l'origine.

- All'avvio compare una scheda intitolata "Start modeling" che elenca i primi tasti. Scompare quando si sceglie uno strumento di disegno o si fa clic nella vista.
- Mentre uno strumento lavora, la vista mostra i **marcatori di inferenza**: piccole forme colorate dove il puntatore si aggancia (un cerchio verde su un estremo, uno ciano su un punto medio, un quadrato rosso su uno spigolo, un rombo blu su una faccia). Vedi [Inferenza e snap](topic:inference).
- Gli elementi selezionati diventano blu. Una faccia vista da dietro è blu-grigio.
- Quando si apre un gruppo per modificarlo, tutto ciò che è fuori sbiadisce e gli assi si spostano su quelli del gruppo.
- Quando un modello ha delle scene, compare una riga di schede delle scene in cima alla vista.
- Rilasciare un file in un punto qualsiasi della vista per aprirlo o importarlo.

## I pannelli di sinistra

**{{ui:Struttura}}** elenca i gruppi e i componenti del modello, annidati come sono annidati nel modello. Un componente usato più di una volta mostra quante volte, per esempio "Finestra (4)".

- Fare clic su un nome per selezionarlo. Fare doppio clic per aprirlo per la modifica.
- **Trova per nome** (visibile quando ci sono due o più gruppi) mantiene solo le righe il cui nome corrisponde, con i gruppi in cui si trovano. {{key:Esc}} lo cancella.
- L'**occhio** alla fine di una riga nasconde o mostra quel gruppo o componente (come fa {{ui:Modifica}} › {{ui:Altro}} › {{ui:Nascondi}}). Un'icona a tag indica che è nascosto dal suo [tag](topic:tags).
- **Rinomina sul posto:** fare clic su una riga, poi premere {{key:F2}}, digitare e premere {{key:Enter}} ({{key:Esc}} mantiene il nome precedente).
- **Trascinare una riga** sul centro della riga di un altro gruppo per spostarla dentro quel gruppo, sul bordo superiore o inferiore di una riga per metterla subito prima o dopo di essa, oppure sull'intestazione di {{ui:Struttura}} per portarla al livello più alto. Resta dove si trova nel modello, e conserva colore, tag e nome. Un gruppo non può entrare in se stesso. Ogni spostamento è un unico passo di annullamento. Vedi [Riordinare nella Struttura](topic:groups-components#rearrange-in-the-outliner).
- Mentre si modifica dentro un gruppo, una riga legge "Modifica: Modello › …" e compare un pulsante {{ui:Chiudi gruppo}}. Chiude tutti i livelli aperti in una volta.

**{{ui:Componenti}}** elenca ogni definizione di componente con quante copie sono posizionate ("3×") e un pulsante {{ui:Posiziona}} che aggiunge un'altra copia dove si fa clic.

## I pannelli di destra

**{{ui:Informazioni sull'entità}}** descrive ciò che è selezionato. La sua intestazione cambia per dire di cosa si tratta:

| Intestazione | Mostra | Pulsanti |
|---|---|---|
| Modello (niente selezionato) | Facce, spigoli, gruppi, componenti e quanti ne sono posizionati, guide, dimensione complessiva | {{ui:Elimina tutte le guide}} (quando ci sono guide) |
| Faccia | Area, numero di fori | {{ui:Inverti faccia}} |
| Spigolo | Lunghezza | nessuno |
| Gruppo o Componente | Nome (digitare per rinominare), quante volte è posizionato, se è un solido chiuso, il suo volume, la sua dimensione | {{ui:Modifica}}, {{ui:Esplodi}}, {{ui:Rendi unico}} (un componente posizionato più di una volta), {{ui:Crea componente}} (un gruppo) |
| Punto guida o linea guida | niente | {{ui:Elimina}} |
| Più elementi | Quante facce, spigoli, gruppi e guide, l'area totale delle facce | {{ui:Crea componente (G)}}, {{ui:Crea gruppo (Shift+G)}} |

**{{ui:Stile}}** imposta come viene disegnato il modello: {{ui:Facce}} ({{ui:Ombreggiato}}, {{ui:Linee nascoste}}, {{ui:Struttura a fili}}, {{ui:Raggi X}}), {{ui:Mostra gli spigoli}}, e {{ui:Ombre del sole}} con data, ora e luogo del sole. Vedi [Stili e ombre del sole](topic:styles-shadows).

**{{ui:Scene}}** salva le viste: {{ui:Aggiungi scena}}, l'elenco delle scene, e {{ui:Precedente}}, {{ui:Riproduci}} e {{ui:Successiva}}. Vedi [Salvare le viste come scene](topic:scenes).

## La barra di stato

Lungo il fondo, da sinistra a destra:

1. **Il suggerimento**: ciò che lo strumento richiede dopo, o ciò a cui il puntatore si sta agganciando ("Punto finale", "Sull'asse rosso").
2. **Messaggi**: ciò che è appena successo ("Annullato: spingi/tira.", "Importato site.dxf: 1697 spigoli sul terreno, in un gruppo.") o perché qualcosa non ha funzionato.
3. **La casella del valore**: la sua etichetta cambia con lo strumento ({{ui:Lunghezza}}, {{ui:Quote}}, {{ui:Raggio}}, {{ui:Lati}}, {{ui:Distanza}}, {{ui:Angolo}}, {{ui:Scala}}, {{ui:Offset}}). Mostra la dimensione in tempo reale mentre si lavora, e accetta ciò che si digita. Vedi [Digitare dimensioni esatte nella casella del valore](topic:value-box).
4. **Lo stile dei tasti**: {{ui:Tasti: spingi/tira}} o {{ui:Tasti: modellatore}} cambia insieme le scorciatoie da tastiera e i pulsanti del mouse (come in [impostazioni di ModelCraft](topic:settings)).
5. **{{ui:Snap}} e {{ui:Collisione}}**: agganci a punti, spigoli e assi, e solidi che si fermano quando si toccano. Barrato = disattivato. Fare clic per cambiare. Vedi [impostazioni di ModelCraft](topic:settings).
6. **Il selettore delle unità**: l'unità in cui sono mostrate le lunghezze. Vedi [Per iniziare](topic:getting-started#check-the-units-first).

## Su uno schermo stretto

Sotto circa 760 pixel di larghezza (un telefono o una finestra stretta), la vista 3D occupa lo schermo. La barra degli strumenti è su una sola riga che scorre in orizzontale, e i pannelli si aprono come fogli dalla barra in fondo allo schermo.
