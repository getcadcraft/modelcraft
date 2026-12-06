---
title: Esportare un modello per altri programmi
summary: Scegli l'esportazione giusta per il rendering, il web, la stampa 3D, BIM e BimCraft, e verifica cosa mantiene ciascuna.
keywords: stampa, 3mf, pdf, carta, immagine, png, figura, screenshot, render, salva vista, esporta, condividi, render, rendering, gltf, glb, collada, dae, obj, stl, stampa 3d, ifc, bim, bimcraft, invia, altri programmi
from: 34f0a656
---

Esportare crea una copia del modello in un altro formato. Conservare anche il file `.modelcraft`: è l'unico file che mantiene tutto, e l'unico che ModelCraft apre direttamente.

## Esportare

1. Salvare prima ({{key:Mod+S}}), così il file di lavoro è al sicuro.
2. Fare clic su {{ui:Esporta}} nel gruppo {{ui:File}}.
3. Scegliere il formato. Il browser scarica il file, con il nome del modello.

Viene esportato l'intero modello. Per esportare una sola parte, salvare, cancellare il resto, esportare, poi annullare o riaprire.

## Quale formato

| Si vuole | Scegliere | Note |
|---|---|---|
| Aprirlo in un altro modellatore 3D | {{ui:Collada (.dae)}} | Mantiene gruppi, gruppi annidati, componenti (condivisi, non copiati), nomi e colori. Z in alto, metri. |
| Usarlo in un programma di animazione o di giochi | {{ui:FBX con colori (.fbx)}} | Nomi, annidamento, componenti condivisi, normali, coordinate di texture e un colore per ogni vernice, nell'unità del modello, Y in alto. Le immagini non vengono scritte. |
| Renderizzarlo, oppure usarlo in un programma di visualizzazione | {{ui:OBJ (.obj)}} oppure {{ui:glTF binario (.glb)}} | OBJ è il formato più letto; scrive ogni posizionamento di gruppo come oggetto separato, ma non ha colori né componenti condivisi. glTF mantiene componenti e colori. |
| Pubblicarlo sul web, in un motore di gioco o in AR | {{ui:glTF binario (.glb)}} | Un solo file con tutto dentro. |
| Stamparlo in 3D | {{ui:Verifica per la stampa 3D (STL o 3MF)…}} | Verifica che il modello sia chiuso e che le facce siano orientate correttamente, poi scrive STL o 3MF in millimetri. Vedere [Preparare un modello per la stampa 3D](topic:print-3d). {{ui:STL per la stampa (.stl, millimetri)}} scrive l'intero modello senza la verifica. |
| Aprirlo in BimCraft o in un altro programma BIM | {{ui:IFC per BimCraft (.ifc)}} oppure {{ui:IFC 4.3 per BimCraft (.ifc)}} | Ogni gruppo o componente di primo livello diventa un elemento edilizio. Il primo scrive IFC4; il secondo scrive lo stesso file come IFC 4.3: viene scritto come IFC4, poi portato a 4.3 con ogni valore verificato rispetto allo schema 4.3, e la barra di stato indica quante note ha prodotto lo spostamento. |

La barra di stato conferma ogni esportazione, per esempio "Esportato House.stl (millimetri)." oppure "Esportato House.dae (Collada 1.4.1, Z in alto, metri; componenti restano condivisi)."

## Prima di esportare

- **Raggruppare gli oggetti.** Collada, glTF e IFC mantengono gruppi e componenti come oggetti separati. La geometria sciolta esce come un unico blocco; in IFC diventa un elemento chiamato "Geometria sciolta".
- **Dare loro un nome.** I nomi di gruppi e componenti entrano in Collada e IFC, quindi un muro chiamato "Muro nord" arriva come "Muro nord".
- **Controllare l'orientamento delle facce.** Le facce che appaiono blu-grigie all'esterno punteranno verso l'interno nell'esportazione. Correggerle con {{ui:Inverti faccia}} (vedere [Cancellare e pulire](topic:erase#a-face-facing-the-wrong-way)).
- **Per la stampa,** rendere le parti solidi chiusi: selezionare ogni gruppo e verificare che {{ui:Informazioni sull'entità}} dica "Solido: Sì". Poi scalare il modello alla dimensione di stampa, oppure scalarlo nel software della stampante.

## Inviare un modello a BimCraft

1. Rendere ogni parte dell'edificio un gruppo o un componente e darle un nome.
2. Scegliere {{ui:Esporta}}, poi {{ui:IFC per BimCraft (.ifc)}} (IFC4) oppure {{ui:IFC 4.3 per BimCraft (.ifc)}}.
3. Aprire il file `.ifc` scaricato in BimCraft.

Per i volumi di massa concettuali, usare invece {{ui:Esporta}} › {{ui:Volumetria verso BimCraft…}}: ogni gruppo viene inviato come opzione di volumetria con piani, superfici di piano e volume. Vedere [Inviare la volumetria a BimCraft](topic:massing-to-bimcraft).

L'esportazione IFC semplice non ha un collegamento diretto tra le due app. L'IFC ha un solo piano, e ogni elemento è un generico proxy di elemento edilizio senza tipo né proprietà: porta solo forma e nome. I gruppi chiusi diventano forme solide; quelli aperti diventano superfici.

## Linee senza facce

Gli spigoli che non fanno parte di nessuna faccia (linee simili a guide, una planimetria importata) vanno in OBJ e Collada come linee. glTF e STL non hanno un posto per loro e li escludono. Le guide e le scene non vengono esportate in nessun formato.

## Salvare la vista come immagine

{{ui:Esporta}} › {{ui:Immagine della vista (.png)}} salva esattamente ciò che mostra la vista 3D, alla sua dimensione sullo schermo. {{ui:Immagine al doppio delle dimensioni (.png)}} la salva due volte più larga e due volte più alta (per la stampa o una diapositiva nitida), con quote e segni ridisegnati a quella dimensione invece di essere stirati.

Per un'immagine che assomigli alla luce del giorno (cielo, sole, ombre morbide, vetri), usare invece {{ui:Esporta}} › {{ui:Render di un'immagine…}}: vedere [Renderizzare un'immagine](topic:render).

Per un'immagine pulita, attivare prima la [vista di presentazione](topic:styles-shadows#presentation-view) ({{key:Shift+P}}): assi, guide, contorni delle sezioni e selezione vengono esclusi. Impostare la telecamera, lo stile e le ombre come si desidera, oppure passare a una [scena](topic:scenes); per salvare un filmato delle scene, usare {{ui:Esporta animazione}} nel pannello {{ui:Scene}}.

## Stampare la vista, oppure salvarla come PDF

- {{ui:Esporta}} › {{ui:PDF della vista (.pdf)}} salva un PDF di una pagina: la vista al doppio della sua dimensione sullo schermo, con le sue quote, su una pagina A4 (Letter quando il modello è in piedi e pollici), orizzontale, con una riga sotto che riporta il nome del file, la data e l'unità.
- {{ui:Esporta}} › {{ui:Stampa la vista…}} mette la stessa pagina davanti alla finestra di stampa del browser. Scegliere una stampante, oppure "Salva come PDF".

La pagina mostra la vista così com'è: una vista prospettica non ha scala. Per un disegno in scala, disattivare {{ui:Prospettiva}} e guardare da {{ui:Sopra}} o {{ui:Anteriore}}, e aggiungere [quote](topic:dimensions) per le misure importanti. La [vista di presentazione](topic:styles-shadows#presentation-view) esclude assi, guide e selezione; le quote restano.
