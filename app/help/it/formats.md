---
title: Formati file in dettaglio
summary: Esattamente cosa mantiene, converte ed esclude ciascun formato che ModelCraft apre, importa ed esporta.
keywords: formati, tipi di file, modelcraft, json, 3dm, nurbs, skp, collada, dae, obj, mtl, gltf, glb, stl, step, stp, ap214, ap242, ply, alembic, abc, cache, fbx, 3mf, ifc, dwg, dxf, unità, assi, y in alto, z in alto, millimetri, limiti
from: e2c4a69a
---

Il modello di ModelCraft è in metri con Z (blu) verso l'alto. Ogni formato qui sotto viene convertito da e verso quel sistema.

## ModelCraft (.modelcraft)

| Cosa | Dettagli |
|---|---|
| Apri | {{ui:Apri}} ({{key:Mod+O}}) oppure trascinare sulla vista. Sono accettati anche i file che terminano in `.json` |
| Salva | {{ui:Salva}} ({{key:Mod+S}}), come download |
| Mantiene | Tutto: geometria, facce e i loro colori, materiali e texture importate, lampade, spigoli morbidi, gruppi, componenti, nomi, guide, scene, le unità, e l'ultima telecamera e stile |
| Esclude | La cronologia di annullamento |
| Limite | 200 MB |

Un file salvato da una versione di ModelCraft più recente della propria viene rifiutato: "Questo modello è stato salvato da un ModelCraft più recente (versione del file …). Aggiornare ModelCraft per aprirlo." Un file che non è un modello ModelCraft dice "Questo file non è un modello ModelCraft (non è JSON)." oppure "Questo non è un file ModelCraft che possiamo aprire: …".

## USD (.usd, .usda, .usdc, .usdz)

Apri, importa, e {{ui:Salva con nome}} oppure {{ui:Esporta}} › {{ui:USD (.usda, .usdc, .usdz)…}}. Un file USD salvato da ModelCraft si riapre senza perdere nulla; i file USD di altri programmi si aprono come mesh, gruppi, componenti, lampade e telecamere. Vedere [Salvare, aprire ed esportare USD](topic:usd).

## Collada (.dae)

Importazione ed esportazione. Il formato migliore per lo scambio di modelli con altri modellatori 3D.

- **Esportazione:** Collada 1.4.1, Z in alto, metri. Una geometria per ogni definizione di gruppo o componente; i componenti vengono scritti una volta sola e posizionati per riferimento, quindi restano condivisi. Le facce con fori o con contorni concavi vengono divise in triangoli. I colori diventano materiali. Gli spigoli sciolti vengono scritti come linee. I nomi non validi per il formato vengono adattati, e il nome esatto viene conservato accanto.
- **Importazione:** triangoli, poligoni (con fori), ventagli e strisce di triangoli diventano facce; le linee diventano spigoli. Si applicano le trasformazioni dei nodi, l'asse verso l'alto del file e la sua unità. Un nodo posizionato in più punti, oppure una geometria usata da più nodi, arriva come componente; gli altri nodi arrivano come gruppi. I colori del materiale (diffuso) diventano colori delle facce.
- **Non importato:** texture, skin e morph, telecamere, luci, alcuni tipi di trasformazione (look-at e skew), e i riferimenti ad altri file. La barra di stato li conta.
- **Perso in esportazione:** quali spigoli sono morbidi. **In importazione,** le superfici triangolate restano triangoli, con le diagonali ammorbidite in modo che le aree piane si leggano ancora come un'unica superficie.

## OBJ (.obj, .mtl)

Importazione ed esportazione.

- **Importazione:** trascinare il `.obj` insieme al suo `.mtl` e alle immagini delle texture (oppure importare il solo `.obj`: arriva senza materiali, e la barra di stato indica il `.mtl` che cercava). Letto in metri con Y in alto. Ogni oggetto (`o`, altrimenti `g`) diventa una [mesh](topic:meshes), con le sue facce mantenute così come sono (i quadrilateri restano quadrilateri). Le coordinate di texture, le normali e i colori per vertice vengono mantenuti. L'immagine di colore di un materiale (`map_Kd`, PNG, JPEG o WebP) arriva come texture, con le sue opzioni di scala e offset; altrimenti il suo colore (`Kd`). Gli spigoli dove le normali del file si interrompono sono duri; senza normali, decidono i gruppi di smussatura del file. Altre mappe (rilievo, normale), punti, linee e curve vengono contate ed escluse. OBJ non ha unità, quindi un modello realizzato in millimetri o in pollici arriva alla dimensione sbagliata: scalarlo dopo l'importazione (vedere [Ruotare e scalare](topic:rotate-scale#fix-an-import-that-came-in-the-wrong-size)).
- **Esportazione:** metri, Y in alto, coordinate del mondo. Un oggetto per ogni posizionamento di gruppo; i componenti vengono scritti per intero in ogni posizionamento. Le mesh mantengono le proprie facce, coordinate di texture e normali; le facce unite da [spigoli morbidi](topic:soften) ricevono una normale per ogni angolo. Quando il modello ha colori, viene scaricato un `.mtl` accanto all'`.obj`. Quando ha texture importate, l'`.obj`, il `.mtl` e le immagini vengono scaricati insieme in un unico `.zip`.
- **Limite:** 2 milioni di vertici o facce; 64 MB di testo.

## glTF (.glb, .gltf)

Importazione ed esportazione, glTF 2.0.

- **Importazione:** un `.glb`, oppure un `.gltf` insieme ai suoi file `.bin` e texture: trascinarli tutti insieme sulla vista (o scegliere il `.glb`). Un `.gltf` dato da solo indica il file di cui ha bisogno: "Questo file .gltf richiede "…": aprire la versione .glb, oppure trascinare il .gltf insieme ai suoi file."
  - **Mesh** arrivano come [mesh](topic:meshes), una per ogni mesh del file, con le normali, le coordinate di texture e i colori per vertice del file mantenuti. Gli spigoli dove le normali del file si interrompono sono duri; il resto è morbido. Una mesh usata in più punti resta condivisa.
  - **Nodi** diventano gruppi, con il nome del file. Le mesh istanziate (EXT_mesh_gpu_instancing) arrivano come una mesh posizionata molte volte.
  - **Materiali:** una texture del colore base (PNG, JPEG o WebP) arriva come texture, posizionata dalle coordinate di texture del file (con eventuale trasformazione della texture), e viene mantenuta al salvataggio; altrimenti il colore base. Metallo, rugosità, mappe normali, vetro, strato trasparente, sheen e le altre estensioni dei materiali vengono letti ma non ancora mantenuti: la barra di stato lo segnala.
  - **Luci** (KHR_lights_punctual): le luci puntiformi e a faro diventano [lampade](topic:lights). Le luci direzionali vengono contate: il sole illumina il modello.
  - **Telecamere** diventano [scene](topic:scenes).
  - **Personaggi con scheletro** arrivano fermi nella posa di riposo del file; le loro ossa e animazioni, e i morph target, vengono contati e non ancora mantenuti.
  - **File compressi** (Draco, meshopt) e dati quantizzati vengono letti. I decodificatori si caricano solo per un file che li richiede.
  - Punti e linee vengono contati ed esclusi (una mesh contiene facce). Le texture KTX2 vengono escluse; le facce mantengono il loro colore.
- **Esportazione** (`.glb`): glTF 2.0 binario, metri, Y in alto. Una mesh per definizione, quindi i componenti restano condivisi. Le mesh mantengono le proprie normali, coordinate di texture e colori per vertice; le facce unite da [spigoli morbidi](topic:soften) portano normali lisce. I colori e i materiali diventano materiali (un materiale come il proprio colore); le texture importate vengono scritte come texture. Le lampade accese diventano luci puntiformi e a faro (le lampade ad area non hanno equivalente in glTF e vengono escluse); le scene diventano telecamere. Gli spigoli sciolti vengono esclusi.
- **Limite:** file fino a 300 MB; circa 130 milioni di numeri di geometria.

## STL (.stl)

Importazione ed esportazione.

- **Importazione:** binario o ASCII. STL non ha unità: viene letto in **millimetri**, come scrivono le stampanti e l'esportazione dello stesso ModelCraft. Gli angoli nello stesso punto vengono uniti, quindi un pezzo chiuso arriva come una [mesh](topic:meshes) chiusa. I colori nel file (le convenzioni VisCAM / SolidView e Materialize) dipingono le facce.
- **Esportazione,** per la stampa 3D: STL binario, **millimetri**, Z in alto. Solo triangoli: gruppi e spigoli sciolti vengono esclusi. Le facce dipinte portano il loro colore nella convenzione VisCAM / SolidView, che gli altri programmi ignorano se non la leggono. Esportare solidi chiusi per una stampa pulita.

## STEP (.step, .stp)

Solo importazione. STEP è ciò che inviano i modellatori di parti e i fornitori: file AP203, AP214 e AP242.

- **Importazione:** ModelCraft legge il file da sé, nella pagina, e trasforma ogni solido in una [mesh](topic:meshes) chiusa di triangoli: le facce piane restano piane, le facce curve (cilindri, coni, sfere, tori, superfici B-spline) diventano molte piccole facce piane, con gli spigoli interni a una stessa faccia curva morbidi e quelli tra due facce duri. I file STEP dichiarano la loro unità; il modello arriva alla sua dimensione reale. Un assieme arriva con ogni parte dove il file la colloca, ciascuna parte come propria mesh in un gruppo che prende il nome dal file. Colori, nomi delle parti dell'albero dell'assieme e tolleranze (PMI) non vengono letti.
- **Messaggi:** ciò che è stato saltato o disegnato più grossolanamente viene aggiunto alla riga di stato ("Note: …"); un file senza solidi, un file danneggiato o uno oltre i limiti lo dice e non aggiunge nulla.
- **Limite:** file fino a 300 MB; 400.000 facce e 8 milioni di triangoli.

## SolidCraft (.sc, .solidcraft)

Solo importazione. Un file di progetto SolidCraft salva i solidi finiti del progetto accanto alla sua lista di funzioni.

- **Importazione:** ModelCraft legge i solidi salvati e fa di ogni corpo una propria [mesh](topic:meshes) in un gruppo che prende il nome dal progetto, con nome e colore come nel progetto, posizionata come la colloca il progetto, in **millimetri**. Le facce piane restano piane, le facce curve diventano molte piccole facce piane (entro una piccola distanza dalla faccia esatta), e un corpo chiuso nel file arriva chiuso, quindi supera {{ui:Verifica per la stampa 3D…}}. Un solo passo di annullamento.
- **Cosa resta nel file:** le quote e la cronologia delle funzioni del progetto non entrano, solo le forme. Per modificare una quota, aprire il file in PartCraft.
- **Messaggi:** la riga di stato dice quanti corpi sono arrivati e quanti sono chiusi, e nomina ciò che è stato lasciato fuori: corpi nascosti, corpi che non si potevano leggere, colori delle facce (arriva un colore per corpo). Un file senza solidi salvati, come la forma di testo semplice `.solidcraft`, lo dice e non aggiunge nulla.

## .3dm

Solo importazione. I file `.3dm` contengono modelli NURBS: polisuperfici, superfici, mesh, curve e blocchi.

- **Importazione:** ModelCraft legge il file da sé, nella pagina. Le mesh arrivano come sono; ogni faccia di una polisuperficie o di un'estrusione viene dalla mesh di rendering salvata nel file, altrimenti ModelCraft la tassella (piani, superfici NURBS, superfici di rivoluzione, curve estruse, estrusioni; ritagliate dai loro spigoli, polisuperfici chiuse come mesh chiuse). Le curve diventano spigoli, i blocchi diventano componenti (blocchi in blocchi mantenuti), i layer diventano tag (nascosti quando spenti), e il colore dell'oggetto (il suo, quello del suo layer o del suo materiale) dipinge le sue facce. Il file dichiara la sua unità; il modello arriva alla sua dimensione reale. Passo per passo: [Importare un modello .3dm](topic:import-3dm-files).
- **Messaggi:** la riga di stato dice quante facce vengono dalle mesh salvate e quante sono state tassellate, e nomina ciò che è stato escluso: punti, nuvole di punti, testo, quote, tratteggi, lampade, oggetti SubD, facce su tipi di superficie non ancora letti, blocchi collegati.
- **Limite:** file fino a 300 MB.

## PLY (.ply)

Importazione ed esportazione, per mesh con colori (scansioni, stampa 3D a colori, altri modellatori).

- **Importazione:** ASCII e binario. Le facce diventano una [mesh](topic:meshes) con le loro normali, coordinate di texture e colori per vertice mantenuti; ogni faccia viene dipinta con il più vicino di 4.096 colori, così si vedono ora i colori. PLY non ha unità né convenzione di asse: le coordinate arrivano così come sono (metri, Z in alto). Un PLY con soli punti è una nuvola di punti: aprirlo in BimCraft o CivilCraft.
- **Esportazione:** PLY binario con posizioni, normali e colori (e coordinate di texture quando il modello le ha), in metri, Z in alto.

## FBX (.fbx)

Importazione ed esportazione. I file FBX 7 (dal 2011 in poi), binari o ASCII, sono letti dal lettore proprio di ModelCraft; l'esportazione scrive FBX binario 7.4.

- Le mesh arrivano come [mesh](topic:meshes) con le loro normali, coordinate di texture (ogni set UV) e colori per vertice; una mesh usata da più oggetti resta condivisa. Gli oggetti diventano gruppi con le loro trasformazioni (perni, offset e pre-rotazioni inclusi).
- Materiali: la texture diffusa — incorporata nel file, oppure un'immagine trascinata insieme al `.fbx` — arriva come texture (le immagini TGA vengono mantenute come PNG); altrimenti il colore diffuso. Le altre impostazioni dei materiali attendono il nuovo modello di materiale.
- Si applicano l'asse verso l'alto e l'unità del file: tutto arriva con Z in alto, in metri.
- Le luci puntiformi e a faro diventano [lampade](topic:lights) (un'intensità FBX di 100 è la lampada predefinita di ModelCraft, 800 lumen: le intensità FBX non hanno unità). Le telecamere diventano [scene](topic:scenes).
- I personaggi con scheletro arrivano a riposo; ossa e animazioni vengono contate e non ancora mantenute. Le luci direzionali e ad area, e la geometria diversa dalle mesh (NURBS, curve), vengono contate ed escluse.
- I file FBX 6 e precedenti vengono rifiutati: salvarli di nuovo come FBX 2011 o successivo.
- **Esportazione:** {{ui:Esporta}} › {{ui:FBX con colori (.fbx)}} scrive un unico file FBX binario 7.4 con le mesh, le loro normali e coordinate di texture, un materiale per ogni vernice con il suo colore base, i nomi di gruppi e componenti come oggetti con nome, e l'annidamento del modello come albero del file. Un componente posizionato più volte resta una sola mesh condivisa. Il file è nell'unità propria del modello (l'unità è scritta nel file, quindi un programma che la converte nella propria ottiene la dimensione reale) e Y in alto; il file lo dichiara nelle sue impostazioni. I posizionamenti nascosti e le facce nascoste vengono esclusi. Le immagini (texture) non vengono scritte: una faccia dipinta con un'immagine porta il colore medio dell'immagine; esportare glTF per conservare le immagini. Il colore base viene scritto come valori lineari, nel modo in cui ModelCraft li rilegge; se un altro programma mostra un colore un po' diverso, verificare la prima volta un colore in quel programma.

## Alembic (.abc)

Solo importazione: cache di geometria da programmi di animazione ed effetti.

- Le mesh (poligonali e di suddivisione) arrivano come [mesh](topic:meshes), con le loro coordinate di texture e normali; le trasformazioni diventano gruppi. Alembic è Y in alto e viene girato a Z in alto; metri.
- Una cache con molti campioni (un'animazione) arriva al suo primo campione; la barra di stato dice quanti ne ha.
- Punti, curve, superfici NURBS, telecamere e luci vengono contate ed escluse. I file nel vecchio layout HDF5 vengono rifiutati: salvarli di nuovo come file Alembic Ogawa.

{{ui:Verifica per la stampa 3D (STL o 3MF)…}} verifica prima la forma e scrive la selezione, oppure tutto ciò che è visibile. Vedere [Preparare un modello per la stampa 3D](topic:print-3d).

## 3MF (.3mf)

Solo esportazione, da {{ui:Verifica per la stampa 3D (STL o 3MF)…}}. 3MF core: una mesh in **millimetri**, Z in alto, con i suoi colori come materiali. La maggior parte degli slicer lo legge, e a differenza di STL dichiara la sua unità. Le cose nascoste vengono escluse. Vedere [Preparare un modello per la stampa 3D](topic:print-3d).

## Esportazione DWG e DXF (.dwg, .dxf)

Per i programmi CAD. Il modello viene scritto nella propria unità: pollici per i modelli in piedi e pollici, altrimenti millimetri, centimetri o metri (la barra di stato lo indica).

- **Le facce** diventano facce 3D (triangoli). Le linee all'interno di una faccia e gli spigoli morbidi vengono scritti invisibili, così le facce appaiono come in ModelCraft.
- **Gli spigoli sciolti** diventano linee.
- **Gruppi e componenti** diventano blocchi: un componente viene scritto una volta sola e posizionato tante volte quante è usato, copie ruotate e specchiate incluse. Un gruppo che è stato allungato dopo essere stato ruotato (quindi è inclinato) viene scritto sul posto.
- **Colori:** il DWG mantiene esattamente il colore di ogni faccia; il DXF usa il più vicino dei 255 colori CAD standard.
- **Versioni:** il DWG viene scritto come AutoCAD 2004 (AC1018), che i programmi CAD dal 2004 in poi aprono. Il DXF è R12 (AC1009), la versione che legge ogni programma CAD; R12 non ha un campo unità, quindi indicare al programma CAD quale unità usare.
- **Non scritti:** guide, quote, scene e la telecamera.

## IFC (.ifc)

Solo esportazione, per BimCraft e altri programmi BIM. IFC4 con un progetto, un sito, un edificio e i suoi piani. Ogni gruppo o componente di primo livello diventa un proxy di elemento edilizio con il proprio nome; quelli chiusi vengono scritti come forme solide (brep sfaccettati), quelli aperti come modelli a superficie; i fori nelle facce vengono mantenuti. La geometria sciolta di primo livello diventa un unico elemento chiamato "Geometria sciolta". Nessun tipo, proprietà o materiale.

**Piani:** {{ui:Esporta}} › {{ui:Piani IFC…}} li elenca, ognuno con un nome e una quota ({{ui:Aggiungi piano}}, oppure {{ui:Ricava dal modello}}, che crea un piano per ogni altezza su cui poggiano i gruppi di primo livello). All'esportazione, ogni gruppo o componente va sul piano a o sotto il suo punto più basso, e mantiene la sua posizione. Senza piani, tutto va su un unico piano, "Livello 1", a 0. I piani vengono salvati nel file ModelCraft.

## DWG (.dwg) e DXF (.dxf)

Importati come linee sul terreno (tratteggi e facce 3D come facce); l'esportazione è descritta sopra. Vedere [Modellare su una planimetria](topic:site-plan).

- **Lettura:** linee, polilinee (con archi), polilinee 3D, cerchi, archi e riferimenti a blocchi comprese le serie, dallo spazio modello. Gli oggetti invisibili (come gli stati nascosti di un blocco dinamico) vengono esclusi. Le curve diventano 48 pezzi dritti per giro completo.
- **Letto dalla versione 0.4:** spline ed ellissi (come spigoli), testo, testo multilinea e valori di attributo (come spigoli in un tratto a linea singola), tratteggi (facce con fori), facce 3D e riempimenti solidi (facce), e quote (disegnate dai blocchi di quota del disegno).
- **Letto dalla versione 0.7:** solidi 3D, regioni e corpi (i loro dati ACIS, DWG e DXF di ogni versione), ciascuno come proprio gruppo, quelli chiusi come solidi. Le facce su superfici diverse da piani, cilindri, coni, sfere, tori e semplici superfici spline vengono escluse ed elencate.
- **Non letti:** punti, tabelle, multiruote, immagini e tutto ciò che è nello spazio carta.
- **Unità:** prese dal disegno quando le dichiara. Altrimenti ModelCraft chiede.
- **DXF** deve essere ASCII. Il DXF binario viene rifiutato.
- **DWG** dal formato AutoCAD R13 fino a quello attuale (AutoCAD 2018 e successivi; da AC1012 ad AC1032) vengono letti dal lettore DWG proprio di ModelCraft, nella pagina; è parte di ModelCraft, quindi funziona offline ogni volta che funziona ModelCraft. Le versioni più vecchie (R12 e precedenti) e i file gravemente danneggiati non si possono leggere; salvarli come DXF.
- **Limiti:** coordinate oltre 10.000 km dall'origine, oppure oltre 2 milioni di pezzi di linea, vengono rifiutate.

## File SKP

{{ui:Importa}} (oppure trascinare il file sulla vista) legge i file SketchUp con il lettore proprio di ModelCraft, nella pagina: non si carica nulla, e funziona offline ogni volta che funziona ModelCraft. Verificato con file di SketchUp 3, 6, 7, 2014, 2017, 2018, 2020, 2025 e 2026; altre versioni dovrebbero aprirsi, ma non sono ancora state provate. Il modello arriva come un unico gruppo con il nome del file. Un {{key:Mod+Z}} lo rimuove di nuovo. Passo per passo: [Importare un modello SKP](topic:import-sketchup-files).

- **Mantenuto:** facce con i loro fori, gruppi (come gruppi) e componenti (come componenti, condivisi), i loro nomi e posizionamenti, colori, tag su gruppi e componenti, spigoli che non fanno parte di una faccia, e spigoli morbidi e lisci, così le superfici curve restano lisce.
- **Colori:** il materiale proprio di una faccia ne dà il colore. Un materiale dipinto su un gruppo o componente diventa la vernice di quel posizionamento, quindi le facce interne senza colore proprio la ereditano, come in SketchUp; un componente dipinto con due colori resta un solo componente.
- **Tag** su gruppi e componenti diventano tag di ModelCraft, mostrati o nascosti come erano. I tag su facce e spigoli sciolti non vengono mantenuti (ModelCraft tagga solo gruppi e componenti); la barra di stato li conta.
- **Le cose nascoste arrivano nascoste** (facce, spigoli, gruppi, componenti, e facce e spigoli su un tag nascosto), così si vede ciò che mostrava SketchUp; {{ui:Mostra tutto}} le rende visibili.
- **Texture:** una faccia dipinta con un materiale texturizzato mantiene la sua texture, posizionata come nel file, e il file ModelCraft conserva l'immagine. Una texture su un intero gruppo o componente, una texture mancante dal file, oppure un'immagine che i browser non sanno mostrare (come un file Photoshop) mantiene solo il colore del suo materiale.
- **Esclusi, e contati nella barra di stato:** immagini collocate nel modello. Testo, quote, guide, piani di sezione, scene e stili non vengono letti.
- **Unità:** i file SketchUp sono in pollici all'interno; ModelCraft li converte, quindi le dimensioni risultano corrette in qualsiasi unità.
- **Salvare `.skp`** non è ancora implementato. Per riportare un modello in SketchUp, esportare Collada (`.dae`).

## Non supportati

ModelCraft non può aprire file 3DS o IFC, e non può salvare file 3DS, STEP, `.3dm` o SketchUp (`.skp`).
