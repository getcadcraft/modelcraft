---
title: Aprire, salvare, importare ed esportare
summary: Il file di ModelCraft, cosa si può far entrare e uscire, dove finiscono i file, e cosa cambia offline e tra browser diversi.
keywords: dimensione file, file grande, mappa dimensioni, cosa rende grande il file, apri, salva, importa, esporta, file, 3dm, skp, recupera, salvataggio automatico, recenti, desktop, apri in 3d, passaggio, scarica, file modelcraft, dae, collada, obj, gltf, glb, stl, step, stp, ifc, dwg, dxf, formati, offline, salva con nome
from: 942d09b3
---

ModelCraft legge e scrive file sul computer. Non si carica nulla: un file aperto viene letto nel browser, e un file salvato è un download. Vedere [Dove vanno i file](common:your-files).

## Formati in breve

| Formato | Apri | Importa | Esporta | A cosa serve |
|---|---|---|---|---|
| ModelCraft (`.modelcraft`) | sì | no | {{ui:Salva}} | Il file di lavoro. Mantiene tutto. |
| USD (`.usd`, `.usda`, `.usdc`, `.usdz`) | sì | sì | {{ui:Salva con nome}}, {{ui:Esporta}} | Programmi di rendering e di assemblaggio di scene. L'USD di ModelCraft mantiene tutto. Vedere [Salvare, aprire ed esportare USD](topic:usd). |
| SketchUp (`.skp`) | no | sì | no | Far entrare modelli da SketchUp. Mantiene gruppi, componenti, colori, texture sulle facce, tag e spigoli morbidi. Vedere [Importare un modello SKP](topic:import-sketchup-files). |
| Collada (`.dae`) | no | sì | sì | Scambio di modelli con altri modellatori 3D. Mantiene gruppi, componenti e colori. |
| OBJ (`.obj`) | no | sì | sì | Programmi di rendering e di visualizzazione. |
| glTF (`.glb`, `.gltf`) | no | sì | solo `.glb` | Visualizzatori web, motori di gioco, AR. |
| STL (`.stl`) | no | sì | sì | Stampa 3D (in millimetri). |
| PLY (`.ply`) | no | sì | sì | Mesh con colori: scansioni, stampa a colori. |
| FBX (`.fbx`) | no | sì | sì | Modelli da e per programmi di animazione e di giochi (lettura: FBX 2011 e successivi; scrittura: FBX binario 7.4). |
| Alembic (`.abc`) | no | sì | no | Cache di geometria, al loro primo campione. |
| STEP (`.step`, `.stp`) | no | sì | no | Parti da modellatori di parti e fornitori, come mesh chiuse alla loro vera dimensione. Vedere [Formati file](topic:formats). |
| SolidCraft (`.sc`, `.solidcraft`) | no | sì | no | I solidi salvati di un progetto, ogni corpo come forma propria, chiusa dove il corpo è chiuso, pronta per la fase di stampa. Dimensioni e cronologia restano nel file: aprirlo in PartCraft per modificarle. Vedere [Formati file](topic:formats). |
| `.3dm` | no | sì | no | Modelli NURBS: polisuperfici, mesh, curve, blocchi e layer, come mesh, spigoli, componenti e tag. Vedere [Importare un modello .3dm](topic:import-3dm-files). |
| 3MF (`.3mf`) | no | no | sì | Stampa 3D, con colori (in millimetri). Da {{ui:Verifica per la stampa 3D (STL o 3MF)…}}: vedere [Preparare un modello per la stampa 3D](topic:print-3d). |
| IFC (`.ifc`) | no | no | sì | Programmi BIM, e BimCraft. |
| DWG (`.dwg`) | no | sì | sì | Una planimetria o una pianta su cui modellare; invio del modello a un programma CAD. |
| DXF (`.dxf`) | no | sì | sì | Lo stesso, per qualsiasi programma CAD. |

[I formati file in dettaglio](topic:formats) elenca esattamente cosa mantiene e cosa esclude ciascun formato.

## Il file ModelCraft

{{ui:Chiudi}} nel gruppo {{ui:File}} chiude il modello aperto e lascia un modello vuoto, chiedendo prima se ci sono modifiche non salvate.

Un file `.modelcraft` mantiene l'intero modello: geometria, gruppi, componenti, guide, scene, le unità, e la telecamera e lo stile che si usavano al momento del salvataggio. Non mantiene la cronologia di annullamento.

### Aprire un modello

1. Fare clic su {{ui:Apri}} nel gruppo {{ui:File}}, oppure premere {{key:Mod+O}}.
2. Se il modello a schermo ha modifiche non salvate, ModelCraft chiede: "Questo modello ha modifiche non salvate. Salvare prima una copia?" Scegliere {{ui:Salva una copia}}, {{ui:Scarta le modifiche}} o {{ui:Annulla}}.
3. Scegliere il file `.modelcraft`.

Il modello si apre nelle unità in cui era stato salvato, con la telecamera con cui era stato salvato. È anche possibile trascinare un file `.modelcraft` sulla vista 3D, oppure fare clic su uno dei file recenti nella scheda iniziale (browser che possono riaprire un file, e l'app desktop).

:::desktop
Nell'app desktop, fare doppio clic su un file `.modelcraft` lo apre in ModelCraft, e lo stesso fa **Apri con** su un file Collada, OBJ, glTF, DWG o DXF (viene importato in un nuovo modello).
:::

### Salvare un modello

Fare clic su {{ui:Salva}} oppure premere {{key:Mod+S}}. Il browser scarica `<nome>.modelcraft`, dove il nome è quello del file aperto, oppure "Senza titolo" per un nuovo modello.

:::desktop
Nell'app desktop, {{ui:Salva}} scrive il file aperto nello stesso posto. Un nuovo modello chiede dove salvarlo.
:::

- {{ui:Salva con nome}} ({{key:Mod+Shift+S}}) salva una copia come file `.modelcraft` oppure come [USD](topic:usd); dove il browser lo consente, chiede il nome e il posto. Altrimenti rinominare il file scaricato: il salvataggio successivo, dopo aver aperto il file rinominato, usa il nuovo nome.
- Ogni salvataggio è un nuovo download. A seconda delle impostazioni del browser, va direttamente nella cartella dei download oppure chiede dove salvare. Se nella cartella esiste già un file con quel nome, la maggior parte dei browser aggiunge un numero, come `Senza titolo (1).modelcraft`.

:::chromium
Per scegliere la cartella ogni volta, aprire le impostazioni del browser, cercare "download" e attivare "Chiedi dove salvare ogni file prima di scaricarlo".
:::

:::firefox
Per scegliere la cartella ogni volta, aprire **Impostazioni**, poi **Generali**, e in "Download" scegliere "Chiedi sempre dove salvare i file".
:::

:::safari
Per cambiare dove vanno i download, aprire **Safari**, poi **Impostazioni**, poi **Generali**, e impostare "Posizione dei file scaricati".
:::

### Iniziare un nuovo modello

Fare clic su {{ui:Nuovo}}. Se ci sono modifiche non salvate, ModelCraft chiede prima. Un nuovo modello parte vuoto, nell'unità della propria lingua (piedi e pollici negli Stati Uniti, millimetri altrove), senza scene.

### Se il browser si chiude prima del salvataggio

ModelCraft conserva nel browser una copia del lavoro non salvato pochi secondi dopo ogni modifica. La copia viene scritta in background, quindi un modello grande non rallenta l'operazione. Se la scheda o il browser si chiudono prima del salvataggio, alla successiva apertura di ModelCraft compare la domanda "Recuperare il lavoro?". Recuperando, il modello si apre com'era, ma non ancora salvato in un file: salvarlo per conservarlo. Vedere [Recupera il lavoro](common:recover).

### Da CadCraft: Apri in ModelCraft

Nell'app di disegno CadCraft, **Vista**, poi **Altro**, poi **Apri in ModelCraft** passa il disegno aperto a ModelCraft in una nuova scheda, come DWG. Arriva come un file DWG importato: linee sul terreno, in un gruppo, pronte per modellarvi sopra. Non si carica nulla; il file passa dalla memoria propria del browser.

### Cosa rende grande il file

Un modello grande è lento da salvare, ed è utile sapere perché. **Informazioni sul modello**, poi **Dimensione**, disegna il file come riquadri: più grande è il riquadro, più spazio occupa nel file salvato. Immagini, componenti, gruppi, mesh, materiali, scene e la geometria sciolta di primo livello ricevono ciascuno un colore, e una legenda sta sotto la mappa. Un componente piazzato cinquanta volte è un solo riquadro, contrassegnato "piazzato 50 volte", perché il file lo conserva una volta sola.

- **Fare clic su un riquadro** per selezionarlo. Per un gruppo o un componente, i suoi posizionamenti vengono anche selezionati nel modello e mostrati in {{ui:Struttura}}. La finestra Dimensione non blocca il modello finché questa scheda è aperta, quindi si può continuare a lavorare accanto ad essa.
- **Fare doppio clic su un riquadro**, oppure premere {{key:Enter}}, per entrare al suo interno e vederne le parti. La riga sopra la mappa indica dove ci si trova; fare clic su un passaggio precedente, oppure premere {{key:Backspace}}, per tornare indietro.
- **I tasti freccia** spostano tra i riquadri. Ogni riquadro ha un nome parlato con la sua dimensione e la sua quota rispetto alla parte che lo contiene.
- **Le cose più grandi** elenca le venti più grandi con nome, tipo, dimensione e quota. Fare clic su un'intestazione per ordinare per dimensione, nome o tipo; fare clic su una riga per evidenziarne il riquadro nella mappa.
- **Dove usato** seleziona i posizionamenti del gruppo o del componente scelto. **Elimina non usati** rimuove gruppi e componenti non piazzati da nessuna parte; **Annulla** li riporta.

Le dimensioni sono quelle del testo che scrive Salva, che non è compresso, quindi il totale è la dimensione del file salvato (la sezione File mostra lo stesso numero). Parti molto piccole, sotto lo 0,2% del riquadro in cui si trovano, vengono raccolte in un unico riquadro **Altro**. ModelCraft non ha ancora un ridimensionamento delle immagini, quindi un'immagine grande non si può ridurre da qui; sostituirla con una più piccola.

## Importare

Importare aggiunge un file al modello aperto; non lo sostituisce.

1. Fare clic su {{ui:Importa}} nel gruppo {{ui:File}}, oppure trascinare il file sulla vista 3D.
2. Scegliere un file SketchUp, Collada, OBJ, glTF, FBX, PLY, STL, Alembic, STEP, `.3dm`, USD, DWG o DXF.

   Il file arriva come **un gruppo**, selezionato, e la vista si avvicina per mostrarlo. La barra di stato dice cosa è arrivato, ed elenca ciò che non è stato possibile importare, come "Non importato: 2 texture".

3. Per lavorare direttamente sulla sua geometria, fare doppio clic sul gruppo per modificarne il contenuto, oppure fare clic su {{ui:Esplodi}}.

Alcune cose da sapere:

- **Dimensione e direzione verso l'alto:** i file Collada dichiarano la loro unità e quale asse è verso l'alto, e ModelCraft li converte. glTF è sempre in metri. I file OBJ non portano un'unità: ModelCraft li legge come metri, con Y verso l'alto. Se un OBJ arriva 1000 volte troppo grande o troppo piccolo, usare [Scala](topic:rotate-scale) con un fattore come `0.001` oppure `1000`.
- **DWG e DXF** arrivano come linee (spigoli) sul terreno, non come facce. Se il disegno non dichiara la sua unità, una finestra intitolata "Unità del disegno" chiede quanto vale un'unità del disegno. Vedere [Modellare su una planimetria](topic:site-plan).
- **Limiti:** i file oltre 300 MB vengono rifiutati per l'importazione, e oltre 200 MB per l'apertura. I file con più di 2 milioni di vertici o facce vengono rifiutati perché troppo grandi. Un OBJ oltre 64 MB viene rifiutato prima di essere letto. I file di testo (Collada, OBJ, STL ASCII, USD testuale) vengono letti a pezzi, di circa 4 MB, quindi nessun blocco di testo contiene un intero file; un OBJ da 16 MB ha usato circa 0,5 GB di memoria durante l'apertura nel nostro test.

## Esportare

1. Fare clic su {{ui:Esporta}} nel gruppo {{ui:File}}.
2. Scegliere un formato: {{ui:glTF binario (.glb)}}, {{ui:Collada (.dae)}}, {{ui:OBJ (.obj)}}, {{ui:STL per la stampa (.stl, millimetri)}}, {{ui:PLY con colori (.ply)}}, {{ui:USD (.usda, .usdc, .usdz)…}}, {{ui:IFC per BimCraft (.ifc)}}, {{ui:DWG per CAD (.dwg, 2004)}} oppure {{ui:DXF per CAD (.dxf, R12)}}.

Il browser scarica il file, con il nome del modello. Viene esportato l'intero modello, non solo la selezione. I file glTF, Collada e OBJ vengono scritti in background, quindi ModelCraft continua a funzionare mentre un modello grande viene esportato; il download parte quando il file è pronto. Un modello vuoto non viene esportato: "Il modello è vuoto: disegnare prima qualcosa." Vedere [Esportare un modello per altri programmi](topic:export-model).

## Online e offline

Tutto in ModelCraft viene eseguito sul computer, quindi modellare, aprire, salvare, importare ed esportare funzionano senza connessione una volta caricata l'app.

Per aprire ModelCraft senza alcuna connessione, salvarlo per l'uso offline mentre si è online:

1. Fare clic su {{ui:Salva per l'uso offline}} nella barra dell'app in alto.
2. Il pulsante conta mentre salva ("Salvataggio 40 di 212"). ModelCraft salva i propri file (tra cui il lettore DWG), questa guida e la libreria 3D, quindi può richiedere un po' di tempo.
3. Quando il pulsante riporta {{ui:Pronto per l'uso offline}}, ModelCraft si apre dallo stesso indirizzo senza connessione, e anche l'importazione DWG funziona offline.

Fare clic su {{ui:Pronto per l'uso offline}} più tardi per {{ui:Salva di nuovo (scarica la versione più recente)}} oppure {{ui:Rimuovi la copia offline}}. Se il pulsante riporta {{ui:Salvataggio non riuscito}}, alcuni file non sono stati scaricati: controllare la connessione e fare clic per riprovare. {{ui:Offline non disponibile}} significa che questa finestra del browser non può conservare una copia (finestre private e alcuni computer gestiti). Vedere [Lavorare offline](common:offline).

Il salvataggio nel cloud non è ancora disponibile. Ogni modello si trova dove lo si salva.

:::offline
Si è offline. Si può continuare a modellare e a salvare. A meno che la barra dell'app mostri {{ui:Pronto per l'uso offline}}, non ricaricare questa scheda finché non si è di nuovo online.
:::

## App desktop

:::desktop
Si sta usando ModelCraft in CadCraft Studio, l'app desktop con tutte e otto le app. I file si aprono e si salvano dove si sceglie.
:::

## Punti di ripristino, Annulla modifiche e Ripeti

- {{ui:Salva un punto di ripristino...}} (menu Modifica) conserva una copia con nome dell'intero modello dentro il file aperto. {{ui:Punti di ripristino...}} li elenca con data, ora e il loro fuso orario; {{ui:Ripristina}} rimette indietro un punto come un solo passo, quindi {{ui:Annulla}} torna a dove si era. Si può rinominare o eliminare un punto. Un file contiene fino a 20 punti e circa 6 MB di essi; quando un nuovo punto non ci sta, viene segnalato e non si butta via nulla. I punti vengono salvati con il file (salvarlo per conservarli) e non fanno parte dell'annullamento né delle esportazioni.
- {{ui:Torna al file salvato}} rimette il modello com'era all'ultimo salvataggio o all'ultima apertura. È anch'esso un solo passo, quindi Annulla riporta indietro le modifiche. Un modello mai salvato non ha nulla a cui tornare. Ripristina il modello; la vista e le impostazioni restano come sono.
- {{ui:Ripeti l'ultimo comando}} (menu Modifica, Ctrl+Shift+Y) esegue di nuovo l'ultimo comando della barra degli strumenti o del menu. Annulla, Ripristina, Seleziona tutto, Annulla e i comandi di ripristino non vengono ripetuti.

:::web
ModelCraft funziona nel browser su Mac, Windows e Linux, e in CadCraft Studio, l'app desktop con tutte e otto le app in un'unica installazione, da getcadcraft.com/download.
:::
