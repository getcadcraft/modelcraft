---
title: Non ancora implementato
summary: Cosa questa versione di ModelCraft non fa ancora, e cosa fare oggi.
keywords: mancante, non ancora, limitazioni, tabella di marcia, materiali, texture, testo, layer, taglia, dividi, nuvola, desktop
from: 632c654a
---

ModelCraft è una versione iniziale. Questa pagina elenca ciò che non fa ancora, perché non ci si metta a cercarlo, e il modo più vicino per fare il lavoro oggi.

## Strumenti di disegno

| Non ancora | Invece, oggi |
|---|---|
| Disegno a mano libera | Fare clic sui punti con {{ui:Curve}} |
| Cambiare il numero di segmenti di un arco o di un cerchio dopo averlo disegnato | Cancellarlo e ridisegnarlo dopo aver digitato `24s` |
| Scegliere un carattere per il [testo 3D](topic:text3d), o modificarne le parole dopo averlo posizionato | Eliminarlo e aggiungere di nuovo il testo |
| Cambiare un angolo digitando in una quota angolare, oppure la dimensione di un cilindro dalla quota del suo cerchio | Ruotare gli spigoli con {{ui:Ruota}}; scalare il cilindro con {{ui:Scala}} |
| Quote nei file del modello esportati | Le quote appaiono in immagini, stampe e PDF della vista; i file del modello contengono solo geometria |
| Taglia, Dividi e Guscio esterno | [Unione, Sottrai e Interseca](topic:solids) gruppi chiusi, oppure [interseca facce](topic:intersect) ed elimina ciò che non serve |
| Scegliere l'asse di rotazione con i tasti freccia | Fare clic sul centro di {{ui:Ruota}} su una faccia che guarda nella direzione in cui deve puntare l'asse |
| Blocchi su più di un'inferenza alla volta | Bloccare una direzione con un tasto freccia, poi agganciarsi a un punto |
| Ridimensionare lungo una pendenza, oppure da un estremo di quota che non sta su un angolo | Posizionare la quota su due angoli, lungo uno spigolo oppure lungo rosso, verde o blu |

## Animazione

| Non ancora | Invece, oggi |
|---|---|
| Animare facce, spigoli, l'ora del sole, lo stile o ciò che è nascosto | Rendere la parte in movimento un gruppo o un componente; renderizzare un video separato per un'altra ora del giorno |
| Una telecamera che segue un percorso disegnato, oppure guarda un oggetto in movimento | Impostare più chiavi della telecamera lungo il percorso ([Animare](topic:animation)) |
| Audio nei video, e video di alta qualità (path-traced) senza WebGPU | Aggiungere l'audio in un editor video; senza WebGPU, renderizzare il video con il renderer veloce ([Renderizzare il video](topic:animation#render-the-video)) |
| Lampade animate (luminosità, diffusione, colore) in un video renderizzato, un angolo di obiettivo animato senza chiavi della telecamera in un video, animare materiali o impostazioni di render | Le lampade si animano nella vista; per un video, impostare anche la telecamera per uno zoom; renderizzare video separati per impostazioni diverse delle lampade ([Animare qualsiasi proprietà](topic:animate)) |
| Mettere in specchio pesi o ossa da un lato all'altro, inviluppi di ossa visibili, mostrare i pesi ombreggiati punto per punto (si vedono per faccia), vedere la mesh posata mentre si dipingono i pesi | Dipingere entrambi i lati, oppure fare una metà e usare un modificatore Specchio prima di aggiungere l'armatura; passare tra Dipingi pesi e Posa per verificare |
| Ossa lette da file glTF, FBX o USD come armatura, e armature scritte in quei file | I modelli con scheletro arrivano a riposo con i pesi del file; aggiungere le ossa nell'ordine di giunzione del file, poi {{ui:Usa i pesi del file}} ([Animare](topic:animate)) |
| Spostare un bersaglio o un polo IK trascinandolo nella vista, uno spazio proprio di un vincolo (locale o mondo) da scegliere, allungare catene IK, IK lungo una curva | Digitare il punto del bersaglio, oppure puntare a un oggetto e spostare quello; tenere le catene alle loro lunghezze |
| Tessuti, fluidi, corpi morbidi, giunti e cerniere tra corpi rigidi, collisione con la forma esatta di un oggetto (solo scatole e sfere intorno ad essa), una simulazione in tempo reale durante la riproduzione, una velocità o una rotazione iniziale (i corpi partono fermi) | Fare il bake dei corpi rigidi e riprodurre le chiavi; costruire una cerniera con le chiavi; dividere una forma irregolare in scatole (gruppi) |
| Esportare l'animazione in glTF o altri file di modello | Renderizzare un video; il file `.modelcraft`, e un [file USD](topic:usd) salvato da ModelCraft, la conservano per ModelCraft |
| Scrivere un commento o un titolo su un problema in VR, note vocali, spostare a mano un piano di sezione in VR | Posizionare il problema in VR, poi aggiungerne le parole in un programma BCF; impostare un piano di sezione nella vista prima di entrare: vedere [Revisionare il modello con un visore VR](topic:vr-review) |
| Vedere persone alla scrivania in VR (si mostrano solo le persone in VR), registrare una passeggiata VR | Chiedere loro di unirsi in VR, oppure fare un'[animazione](topic:animation) della passeggiata |

## Mesh

| Non ancora | Invece, oggi |
|---|---|
| Scultura per livelli (multirisoluzione), e Dettaglio che elimina triangoli diventati minuscoli | [Scolpire](topic:sculpt) una mesh suddivisa; {{ui:Ricostruisci mesh}} per uniformarla di nuovo |
| Una ricostruzione in facce a quattro lati che seguono la forma | {{ui:Ricostruisci mesh}} (triangoli uniformi), poi ricostruirla con [Retopologia](topic:mesh-edit#retopology) |
| Pesi dipinti sui vertici per i modificatori (Sposta, Leviga e Avvolgi lavorano sull'intera mesh) | Applicare il modificatore, poi scolpire o modificare le parti che ne hanno bisogno |
| Copia e incolla di vertici, spigoli o facce, un taglio con coltello che finisce dentro una faccia, spigoli di filo senza faccia | Duplicare la mesh in Modello; coltello da spigolo a spigolo; [Estrudere](topic:mesh-edit#change-the-shape) gli spigoli aperti in facce |

## Organizzazione e visualizzazione

| Non ancora | Invece, oggi |
|---|---|
| Layer di planimetrie DWG e DXF come tag | La planimetria arriva come un unico gruppo: esplodere e raggruppare le parti che si vogliono taggare |
| Più tagli di sezione insieme, un riquadro di sezione, oppure il contorno di una sezione esportato come disegno | Un [piano di sezione](topic:sections) alla volta taglia; esportare la vista come immagine |
| Mostrare gli spigoli morbidi tratteggiati, oppure ammorbidire mentre si trascina un cursore | [Ammorbidire per angolo](topic:soften) in Informazioni sull'entità, e annullare per provare un altro angolo |
| Una libreria online di modelli in cui cercare, oppure componenti con opzioni da scegliere (colore, stile) | La [libreria iniziale](topic:starter); importare modelli Collada, OBJ o glTF; [allungare](topic:stretch) una copia alla misura |
| Posizionare piante dalla libreria delle piante | [Distribuire](topic:live-view#scatter-plants-rocks-and-people) piante nella vista live, oppure posizionare un albero della libreria iniziale |
| Copie indipendenti di un gruppo | Renderlo un componente, poi {{ui:Rendi unico}} (vedere [Risoluzione dei problemi](topic:troubleshooting#editing-one-group-changed-another)) |

## Render

| Non ancora | Invece, oggi |
|---|---|
| Render nella vista (l'area di lavoro {{ui:Render}}), la coda di render, e le opzioni di telecamera, immagine del cielo, nebbia e miscelazione delle luci senza WebGPU | {{ui:Render di un'immagine…}} in {{ui:Alta qualità (path tracing)}} usa il path tracer WebGL lì, senza quelle opzioni ([Renderizzare un'immagine](topic:render#high-quality)) |
| Un altro programma che disegna l'immagine renderizzata senza un componente aggiuntivo di motore di render (CadCraft non esegue mai un programma con licenza GNU GPL); telecamere panoramiche o stereo e un'immagine del cielo tramite un altro programma; il plug-in di Unreal Engine (i file vengono scritti, il plug-in che li apre non è stato rilasciato) | I nostri motori Fast e Path tracer; il motore di un componente aggiuntivo ([disegnare l'immagine con un altro programma](topic:render-other-program)); un file cartella USD, glTF o Unreal dalla lista dei motori da portare in qualsiasi programma |
| Persone e rocce distribuite in {{ui:Render di un'immagine…}} | Compaiono nella [vista live](topic:live-view), nei suoi panorami, nel visualizzatore e nel video |

## Materiali e colori

| Non ancora | Invece, oggi |
|---|---|
| Ingressi diversi dal colore base, rugosità, metallicità, opacità, normale ed emissione che cambiano su una superficie nelle immagini di alta qualità (usano la loro media) | [Creare materiali con nodi](topic:shading): collegarli comunque, la vista li mostra variare |
| Spostamento sulle facce spingi/tira | Convertire l'oggetto in mesh per lo spostamento |
| Condividere i propri materiali nella Libreria dall'app, e mappe impacchettate (ARM/ORM) o EXR in una serie di texture importata | Tenerle nel file; importare le mappe separate come PNG o JPEG |
| Materiali del file nelle sessioni Live TeamWork (restano sul computer che li ha creati) | Salvare il file e condividerlo |
| Adesivi che si piegano intorno a superfici curve, adesivi nell'Annulla, o dipingere le texture di più facce insieme attraverso una cucitura | Posizionare adesivi più piccoli su ogni parte; dipingere ogni lato di una cucitura separatamente |
| Cuocere su facce spingi/tira, cuocere più oggetti in un'unica immagine, una gabbia da modellare a mano, oppure illuminazione cotta dalle lampade | Convertire in mesh e srotolarla; cuocere ogni oggetto; aumentare la distanza di ricerca; renderizzare un'immagine per la luce delle lampade |
| Dipingere rugosità, metallicità o altezza, dipingere con immagini (timbri) e dipingere texture più grandi di 512 × 512 | Dipingere qui il colore base; creare le altre mappe in un editor di immagini e importarle come serie di texture |
| Texture nelle esportazioni Collada, STL, PLY, 3MF, IFC, DWG e DXF, e i grafi di nodi dei materiali del file nei modelli esportati | Quei formati ottengono il colore di ogni materiale; glTF e OBJ portano le texture importate; esportare un materiale da solo come [MaterialX](topic:shading#materialx); [USD](topic:usd) mantiene l'intero modello per ModelCraft |
| Texture nei file Collada | Vengono contate ed escluse all'importazione; le texture in file `.skp` e `.glb` arrivano |

## File

| Non ancora | Invece, oggi |
|---|---|
| Salvare file SketchUp, e testo e quote da essi | [Importa](topic:import-sketchup-files) mantiene facce, colori e texture; esportare Collada (`.dae`) per tornare a SketchUp |
| Quote e guide nelle esportazioni DWG e DXF | Aggiungerle nel programma CAD dopo l'esportazione |
| Punti, tabelle e multiruote da DWG e DXF | Vengono contati ed esclusi; il testo arriva come lettering a tratto singolo, non nel carattere del disegno |
| Superfici, mesh, tabelle e multiruote da DWG e DXF; facce di solidi 3D su superfici a forma libera, estruse, lofted o altre | Vengono contate ed escluse anche loro (i solidi 3D stessi arrivano). Esportare quelle parti dal programma CAD come OBJ o Collada e importare quello |
| Tipi IFC, proprietà o materiali | L'esportazione IFC ha i [piani](topic:formats#ifc-ifc) e gli elementi generici; aggiungere il resto in un programma BIM |
| Inviare un modello direttamente a BimCraft | Esportare {{ui:IFC per BimCraft (.ifc)}} e aprirlo in BimCraft |
| Spigoli sciolti in glTF e STL | Usare OBJ o Collada per il lavoro di linee |
| Materiali glTF e FBX oltre il colore base (metallo, rugosità, mappe normali, vetro, strato trasparente, sheen…) | Vengono letti ed elencati; ModelCraft mantiene il colore base o la texture. Ricostruire l'aspetto nell'[area di lavoro Shading](topic:shading) |
| Ossa, animazioni e morph target glTF | I modelli con scheletro arrivano fermi come sono a riposo; animare nella [timeline](topic:animation) |
| Colori e nomi delle parti dell'assieme dai file STEP | Le parti arrivano come mesh alla loro dimensione reale; [dipingerle](topic:paint) e dar loro un nome dopo l'importazione |
| Oggetti SubD, testo, quote e luci dai file `.3dm` | Vedere [cosa viene escluso](topic:import-3dm-files#what-is-left-out-and-said); trasformare SubD in mesh nel programma che ha creato il file |
| Texture KTX2 e varianti di materiali in glTF | Esportare con texture PNG o JPEG; viene usata la variante predefinita |
| Scrivere l'istanziazione glTF (EXT_mesh_gpu_instancing) | I componenti vengono scritti una volta e posizionati molte volte, cosa che ogni visualizzatore legge |
| Animazione Alembic (ogni campione di una cache), punti e curve Alembic, scrivere Alembic | Arriva il primo campione; animare nella [timeline](topic:animation); scrivere glTF, USD o OBJ |
| Mappe di rilievo e normali nei materiali OBJ | Arriva solo l'immagine di colore (`map_Kd`) |
| Ossa e animazione FBX, texture FBX nell'esportazione, file FBX 6 | I modelli con scheletro arrivano a riposo; l'FBX esportato porta colori, non immagini: esportare glTF per conservare le texture; salvare i file vecchi come FBX 2011 o successivo |
| Skin, morph, telecamere, luci, trasformazioni look-at e skew di Collada, riferimenti esterni | Esclusi all'importazione e contati nel messaggio |
| File di backup | {{ui:Salva con nome}} ({{key:Mod+Shift+S}}) salva un'altra copia. Dopo un blocco, ModelCraft offre il lavoro non salvato ("Recuperare il lavoro?") |
| Salvataggio nel cloud e sincronizzazione tra computer | Non ancora disponibile. Salvare i file sul proprio computer e copiarli dove servono |

## Stampa 3D

| Non ancora | Invece, oggi |
|---|---|
| Supporti veri di slicer (interfacce, zattera, lo schema esatto dei supporti) | L'[anteprima dei supporti](topic:print-tools#supports-preview) mostra dove e quanto; l'anteprima del proprio slicer mostra quelli reali |
| Sbrogliare una parte che attraversa se stessa, oppure spigoli dove si incontrano tre o più facce | [Ripara](topic:print-tools#repair) li elenca con la loro posizione; usare [Interseca facce](topic:intersect) ed eliminare ciò che è dentro |
| Motivi di riempimento e un reticolo all'interno di una parte cava | [Svuota](topic:print-tools#hollow) la lascia vuota; lo slicer aggiunge il riempimento a una parte piena |
| Dettagli troppo piccoli per il proprio ugello (diversi dalle pareti) | [Spessore parete](topic:print-tools#wall-thickness) trova le pareti sottili; l'anteprima dei layer dello slicer mostra il resto |

## Prestazioni

Annulla conserva una copia del modello per ogni passo (una [mesh](topic:meshes) conserva solo ciò che è cambiato), quindi importazioni molto grandi di geometria spingi/tira rendono ogni modifica più lenta. Mantenere le importazioni leggere, e salvare e riaprire per cancellare la cronologia.

## App e piattaforme

- **Desktop:** ModelCraft funziona nel browser su Mac, Windows e Linux, e in CadCraft Studio, l'app desktop con tutte e otto le app in un'unica installazione. Su Android, CadCraft Studio si installa dal suo APK su getcadcraft.com/download. Non esiste ancora una versione per iPad o iPhone.
- **Tocco:** vedere [Orbita, pan e zoom](topic:orbit-pan-zoom) per i gesti con le dita. La pressione di una penna imposta il pennello in [Scultura](topic:sculpt); altrove pressione e inclinazione della penna non vengono usate.
- **Fogli:** ModelCraft [stampa una vista per pagina](topic:export-model#print-the-view-or-save-it-as-a-pdf); non ci sono layout di fogli con più viste o un riquadro del titolo. Esportare in DWG/DXF compatibili con CadCraft per disegni in scala.
